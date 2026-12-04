const request = require('supertest');
const createApp = require('../app');
const models = require('../models');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');

describe('Phase 3 P1 Security — Inventory Transfers, Reservations, Concurrency, MT-04, IoT & Health', () => {
  const app = createApp();

  beforeAll(async () => {
    await resetAndSeedTestDatabase();
  });

  afterAll(async () => {
    await models.sequelize.close();
  });

  test('INV-01 & INV-02: stock reservations constrain exits/transfers and atomic warehouse transfers keep total stock invariant', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'manager@stockpilot.com', password: 'Manager123!' });
    expect(loginRes.statusCode).toBe(200);
    const token = loginRes.body.data.token;

    // Create two distinct warehouse locations and a fresh product
    const locARes = await request(app)
      .post('/api/v1/locations')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'TRF-A1', name: 'Bodega Origen', locationType: 'warehouse' });
    expect(locARes.statusCode).toBe(201);
    const locAId = locARes.body.data.id;

    const locBRes = await request(app)
      .post('/api/v1/locations')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'TRF-B1', name: 'Bodega Destino', locationType: 'warehouse' });
    expect(locBRes.statusCode).toBe(201);
    const locBId = locBRes.body.data.id;

    const catsRes = await request(app)
      .get('/api/v1/categories')
      .set('Authorization', `Bearer ${token}`);
    const catId = catsRes.body.data[0].id;

    const prodRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sku: 'TRF-PROD-001',
        name: 'Motor Transferible Industrial',
        categoryId: catId,
        minimumStock: 2,
        cost: 100,
        price: 150
      });
    expect(prodRes.statusCode).toBe(201);
    const productId = prodRes.body.data.id;

    // Seed 10 units at Origin
    const entryRes = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${token}`)
      .send({
        productId,
        locationId: locAId,
        type: 'ENTRY',
        quantity: 10,
        reason: 'Carga inicial origen'
      });
    expect(entryRes.statusCode).toBe(201);

    // Reserve 7 units (available = 3)
    const reserveRes = await request(app)
      .post('/api/v1/balances/reservations')
      .set('Authorization', `Bearer ${token}`)
      .send({
        productId,
        locationId: locAId,
        quantity: 7,
        referenceType: 'sales_order',
        referenceCode: 'SO-9001'
      });
    expect(reserveRes.statusCode).toBe(201);
    expect(reserveRes.body.data.availableAfter).toBe(3);
    const reservationId = reserveRes.body.data.id;

    // Same location transfer must fail with 400
    const sameLocRes = await request(app)
      .post('/api/v1/movements/transfer')
      .set('Authorization', `Bearer ${token}`)
      .send({
        productId,
        originLocationId: locAId,
        destinationLocationId: locAId,
        quantity: 1
      });
    expect(sameLocRes.statusCode).toBe(400);

    // Exit or transfer > available (4 > 3) must fail with 409 INSUFFICIENT_AVAILABLE_STOCK
    const blockedExit = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${token}`)
      .send({
        productId,
        locationId: locAId,
        type: 'EXIT',
        quantity: 4,
        reason: 'Intento sobre stock reservado'
      });
    expect(blockedExit.statusCode).toBe(409);

    const blockedTransfer = await request(app)
      .post('/api/v1/movements/transfer')
      .set('Authorization', `Bearer ${token}`)
      .send({
        productId,
        originLocationId: locAId,
        destinationLocationId: locBId,
        quantity: 4
      });
    expect(blockedTransfer.statusCode).toBe(409);

    // Release 7 reserved units -> all 10 available again
    const releaseRes = await request(app)
      .post(`/api/v1/balances/reservations/${reservationId}/release`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(releaseRes.statusCode).toBe(200);

    // Concurrent transfers of 6 units each against 10 available -> exactly 1 succeeds, 1 gets 409
    const [trf1, trf2] = await Promise.all([
      request(app)
        .post('/api/v1/movements/transfer')
        .set('Authorization', `Bearer ${token}`)
        .send({ productId, originLocationId: locAId, destinationLocationId: locBId, quantity: 6 }),
      request(app)
        .post('/api/v1/movements/transfer')
        .set('Authorization', `Bearer ${token}`)
        .send({ productId, originLocationId: locAId, destinationLocationId: locBId, quantity: 6 })
    ]);
    const trfStatuses = [trf1.statusCode, trf2.statusCode].sort();
    expect(trfStatuses).toEqual([201, 409]);

    const winner = trf1.statusCode === 201 ? trf1.body.data.transfer : trf2.body.data.transfer;
    expect(winner.transferNumber).toMatch(/^TRF-\d{4}-\d{6}$/);

    // Verify balances sum back to 10 total (4 at A, 6 at B)
    const balRes = await request(app)
      .get('/api/v1/balances')
      .set('Authorization', `Bearer ${token}`)
      .query({ productId });
    const balA = balRes.body.data.find((b) => b.locationId === locAId);
    const balB = balRes.body.data.find((b) => b.locationId === locBId);
    expect(Number(balA.quantity)).toBe(4);
    expect(Number(balB.quantity)).toBe(6);

    const listTrfRes = await request(app)
      .get('/api/v1/movements/transfers')
      .set('Authorization', `Bearer ${token}`)
      .query({ productId });
    expect(listTrfRes.statusCode).toBe(200);
    expect(listTrfRes.body.data).toHaveLength(1);
  });

  test('MT-04: idempotency_key and IoT event_key uniqueness are tenant-scoped (do not collide across companies)', async () => {
    const admin1Login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@stockpilot.com', password: 'Admin123!' });
    const token1 = admin1Login.body.data.token;

    const reg2 = await request(app)
      .post('/api/v1/auth/register')
      .send({
        fullName: 'MT04 Second Admin',
        email: 'admin.mt04@empresa2.cr',
        password: 'Password123!',
        businessName: 'MT04 Isolation S.A.',
        acceptTerms: true
      });
    expect(reg2.statusCode).toBe(201);
    const token2 = reg2.body.data.token;

    const prods1 = await request(app).get('/api/v1/products').set('Authorization', `Bearer ${token1}`);
    const prod1Id = prods1.body.data[0].id;

    const cat2 = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${token2}`)
      .send({ name: 'Cat Empresa 2', description: 'Local' });
    const prod2 = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${token2}`)
      .send({ sku: 'MT04-001', name: 'Prod Empresa 2', categoryId: cat2.body.data.id, minimumStock: 1 });
    expect(prod2.statusCode).toBe(201);

    const sharedKey = 'shared-key-across-tenants-001';
    const mov1 = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${token1}`)
      .send({ productId: prod1Id, type: 'ENTRY', quantity: 2, idempotencyKey: sharedKey });
    const mov2 = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${token2}`)
      .send({ productId: prod2.body.data.id, type: 'ENTRY', quantity: 5, idempotencyKey: sharedKey });

    expect(mov1.statusCode).toBe(201);
    expect(mov2.statusCode).toBe(201);
    expect(mov1.body.data.idempotentReplay).toBe(false);
    expect(mov2.body.data.idempotentReplay).toBe(false);
    expect(mov1.body.data.movement.id).not.toBe(mov2.body.data.movement.id);
  });

  test('IOT-01 & IOT-02: server overrides hardware eventOrigin and prevents concurrent double approval of IoT events', async () => {
    const mgrLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'manager@stockpilot.com', password: 'Manager123!' });
    const token = mgrLogin.body.data.token;

    const locs = await request(app).get('/api/v1/locations').set('Authorization', `Bearer ${token}`);
    const locId = locs.body.data[0].id;
    const prods = await request(app).get('/api/v1/products').set('Authorization', `Bearer ${token}`);
    const prod = prods.body.data[0];

    // Seed baseline stock so approval works smoothly
    await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${token}`)
      .send({ productId: prod.id, locationId: locId, type: 'ENTRY', quantity: 10, reason: 'Base IoT race test' });

    const devRes = await request(app)
      .post('/api/v1/iot/devices')
      .set('Authorization', `Bearer ${token}`)
      .send({
        locationId: locId,
        productId: prod.id,
        deviceCode: 'ESP32-RACE-01',
        sensorCapacityKg: 10
      });
    expect(devRes.statusCode).toBe(201);
    const deviceKey = devRes.body.data.deviceApiKey;

    // Device tries spoofing origin='simulation' — server MUST override to 'device_http'
    const spoofAttempt = await request(app)
      .post('/api/v1/iot/events')
      .set('X-Device-Key', deviceKey)
      .send({
        deviceCode: 'ESP32-RACE-01',
        eventKey: 'race-event-001',
        origin: 'simulation',
        weightBeforeKg: 1.0,
        weightValueKg: 1.5,
        qrDetected: prod.qrCode
      });
    expect(spoofAttempt.statusCode).toBe(201);
    expect(spoofAttempt.body.data.origin).toBe('device_http');
    expect(spoofAttempt.body.data.event.origin).toBe('device_http');
    const eventId = spoofAttempt.body.data.event.id;

    // Concurrent approvals -> only 1 succeeds (200), second returns 409 EVENT_ALREADY_REVIEWED
    const [rev1, rev2] = await Promise.all([
      request(app)
        .post(`/api/v1/iot/events/${eventId}/review`)
        .set('Authorization', `Bearer ${token}`)
        .send({ action: 'approve', quantity: 2, movementType: 'ENTRY' }),
      request(app)
        .post(`/api/v1/iot/events/${eventId}/review`)
        .set('Authorization', `Bearer ${token}`)
        .send({ action: 'approve', quantity: 2, movementType: 'ENTRY' })
    ]);
    const revStatuses = [rev1.statusCode, rev2.statusCode].sort();
    expect(revStatuses).toEqual([200, 409]);
  });

  test('Concurrent receivePurchaseOrder allows only one reception (409 on double receive)', async () => {
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@stockpilot.com', password: 'Admin123!' });
    const token = login.body.data.token;

    const sups = await request(app).get('/api/v1/suppliers').set('Authorization', `Bearer ${token}`);
    const prods = await request(app).get('/api/v1/products').set('Authorization', `Bearer ${token}`);
    const locs = await request(app).get('/api/v1/locations').set('Authorization', `Bearer ${token}`);

    const orderRes = await request(app)
      .post('/api/v1/replenishment-orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        supplierId: sups.body.data[0].id,
        items: [{ productId: prods.body.data[0].id, quantity: 3 }]
      });
    expect(orderRes.statusCode).toBe(201);
    const orderId = orderRes.body.data.id;

    const appRes = await request(app)
      .post(`/api/v1/replenishment-orders/${orderId}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(appRes.statusCode).toBe(200);

    const [rec1, rec2] = await Promise.all([
      request(app)
        .post(`/api/v1/replenishment-orders/${orderId}/receive`)
        .set('Authorization', `Bearer ${token}`)
        .send({ locationId: locs.body.data[0].id }),
      request(app)
        .post(`/api/v1/replenishment-orders/${orderId}/receive`)
        .set('Authorization', `Bearer ${token}`)
        .send({ locationId: locs.body.data[0].id })
    ]);
    expect([rec1.statusCode, rec2.statusCode].sort()).toEqual([200, 409]);
  });

  test('OPS-01 & INT-01: health/live, health/ready and honest integration status endpoints work', async () => {
    const liveRes = await request(app).get('/api/v1/health/live');
    expect(liveRes.statusCode).toBe(200);
    expect(liveRes.body.status).toBe('alive');
    expect(liveRes.body.version).toBe('1.2.0');

    const readyRes = await request(app).get('/api/v1/health/ready');
    expect(readyRes.statusCode).toBe(200);
    expect(readyRes.body.status).toBe('ready');
    expect(readyRes.body.database.connected).toBe(true);

    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@stockpilot.com', password: 'Admin123!' });
    const intStatus = await request(app)
      .get('/api/v1/integrations/status')
      .set('Authorization', `Bearer ${login.body.data.token}`);
    expect(intStatus.statusCode).toBe(200);
    const n8nEntry = intStatus.body.data.integrations.find((i) => i.code === 'N8N');
    expect(n8nEntry).toBeDefined();
    expect(n8nEntry.configured).toBe(false);
    expect(n8nEntry.status).toBe('disabled_missing_secret');
  });
});
