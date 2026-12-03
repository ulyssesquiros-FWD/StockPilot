const request = require('supertest');
const createApp = require('../app');
const models = require('../models');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');

describe('QA v1.1 — Smart Warehouse IoT Simulation Layer (origin: simulation)', () => {
  const app = createApp();
  let managerToken;
  let productId;

  beforeAll(async () => {
    await resetAndSeedTestDatabase();
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'manager@stockpilot.com', password: 'Manager123!' });
    expect(res.statusCode).toBe(200);
    managerToken = res.body.data.token;

    const prodRes = await request(app).get('/api/v1/products').set('Authorization', `Bearer ${managerToken}`);
    productId = prodRes.body.data.find(p => p.sku === 'STK-00128').id;
  });

  afterAll(async () => {
    await models.sequelize.close();
  });

  test('covers all 6 simulation scenarios tagged explicitly as origin=simulation without auto-modifying stock', async () => {
    const stockBefore = (
      await request(app).get(`/api/v1/products/${productId}`).set('Authorization', `Bearer ${managerToken}`)
    ).body.data.stock;

    // 1. Stable exit
    const stableExit = await request(app)
      .post('/api/v1/iot/events')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        deviceCode: 'ESP32-BODEGA-01',
        origin: 'simulation',
        simulationScenario: 'stable_exit',
        weightBeforeKg: 2.4,
        weightValueKg: 2.1,
        qrDetected: 'SP-PROD-00128'
      });
    expect(stableExit.statusCode).toBe(201);
    expect(stableExit.body.data.origin).toBe('simulation');
    expect(stableExit.body.data.stockModified).toBe(false);
    expect(stableExit.body.data.event.origin).toBe('simulation');
    expect(stableExit.body.data.event.simulationScenario).toBe('stable_exit');
    expect(stableExit.body.data.event.estimatedUnits).toBe(2);
    expect(stableExit.body.data.event.confidence).toBeGreaterThanOrEqual(0.9);

    // 2. Stable entry
    const stableEntry = await request(app)
      .post('/api/v1/iot/events')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        deviceCode: 'ESP32-BODEGA-01',
        origin: 'simulation',
        simulationScenario: 'stable_entry',
        weightBeforeKg: 2.1,
        weightValueKg: 2.55,
        qrDetected: 'SP-PROD-00128'
      });
    expect(stableEntry.statusCode).toBe(201);
    expect(stableEntry.body.data.event.origin).toBe('simulation');
    expect(stableEntry.body.data.event.weightDeltaKg).toBe(0.45);
    expect(stableEntry.body.data.event.estimatedUnits).toBe(3);

    // 3. Unstable reading (high spread)
    const unstable = await request(app)
      .post('/api/v1/iot/events')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        deviceCode: 'ESP32-BODEGA-01',
        origin: 'simulation',
        simulationScenario: 'unstable_reading',
        weightBeforeKg: 2.55,
        weightValueKg: 2.25,
        readings: [2.15, 2.25, 2.38],
        qrDetected: 'SP-PROD-00128'
      });
    expect(unstable.statusCode).toBe(201);
    expect(unstable.body.data.stable).toBe(false);
    expect(unstable.body.data.event.confidence).toBeLessThanOrEqual(0.45);
    expect(unstable.body.data.event.origin).toBe('simulation');

    // 4. Unknown QR code
    const unknown = await request(app)
      .post('/api/v1/iot/events')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        deviceCode: 'ESP32-BODEGA-01',
        origin: 'simulation',
        simulationScenario: 'unknown_code',
        weightBeforeKg: 2.25,
        weightValueKg: 2.1,
        qrDetected: 'QR-DESCONOCIDO-999'
      });
    expect(unknown.statusCode).toBe(201);
    expect(unknown.body.data.unknownCode).toBe(true);
    expect(unknown.body.data.event.productId).toBeNull();
    expect(unknown.body.data.event.confidence).toBeLessThanOrEqual(0.25);

    // Approving an unknown-product event must fail cleanly with 400
    const badApprove = await request(app)
      .post(`/api/v1/iot/events/${unknown.body.data.event.id}/review`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ action: 'approve' });
    expect(badApprove.statusCode).toBe(400);

    // 5. Reading conflict (different product QR vs shelf device product)
    const conflict = await request(app)
      .post('/api/v1/iot/events')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        deviceCode: 'ESP32-BODEGA-01',
        origin: 'simulation',
        simulationScenario: 'reading_conflict',
        weightBeforeKg: 2.25,
        weightValueKg: 1.95,
        qrDetected: 'SP-PROD-00126'
      });
    expect(conflict.statusCode).toBe(201);
    expect(conflict.body.data.conflictDetected).toBe(true);
    expect(conflict.body.data.event.confidence).toBeLessThanOrEqual(0.4);

    // 6. Device disconnected / offline
    const offline = await request(app)
      .post('/api/v1/iot/events')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        deviceCode: 'ESP32-BODEGA-01',
        origin: 'simulation',
        simulationScenario: 'device_disconnected',
        weightValueKg: 0
      });
    expect(offline.statusCode).toBe(201);
    expect(offline.body.data.event.origin).toBe('simulation');
    expect(offline.body.data.event.confidence).toBe(0);

    // Confirm ZERO stock alteration before human review
    const stockMid = (
      await request(app).get(`/api/v1/products/${productId}`).set('Authorization', `Bearer ${managerToken}`)
    ).body.data.stock;
    expect(stockMid).toBe(stockBefore);

    // Human approval of stableExit creates real MySQL Kardex movement & resolves ONLY that alert
    const approveRes = await request(app)
      .post(`/api/v1/iot/events/${stableExit.body.data.event.id}/review`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ action: 'approve', movementType: 'EXIT', quantity: 2, notes: 'Verificado QA' });
    expect(approveRes.statusCode).toBe(200);
    expect(approveRes.body.data.stockModified).toBe(true);
    expect(approveRes.body.data.movement.type).toBe('EXIT');
    expect(approveRes.body.data.movement.quantity).toBe(2);

    const stockAfterApprove = (
      await request(app).get(`/api/v1/products/${productId}`).set('Authorization', `Bearer ${managerToken}`)
    ).body.data.stock;
    expect(stockAfterApprove).toBe(stockBefore - 2);

    // Human rejection of unstable reading leaves stock unchanged
    const rejectRes = await request(app)
      .post(`/api/v1/iot/events/${unstable.body.data.event.id}/review`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ action: 'reject', notes: 'Vibración descartada' });
    expect(rejectRes.statusCode).toBe(200);
    expect(rejectRes.body.data.stockModified).toBe(false);

    // Other pending IoT alerts must still remain active (selective resolution verified!)
    const activeAlerts = await request(app)
      .get('/api/v1/alerts?status=active')
      .set('Authorization', `Bearer ${managerToken}`);
    const remainingIotAlerts = activeAlerts.body.data.items.filter(a => a.type === 'iot_review');
    expect(remainingIotAlerts.length).toBeGreaterThanOrEqual(2);

    // AG-07 reads and tags simulated events clearly
    const ag07 = await request(app)
      .post('/api/v1/agents/AG-07/run')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ prompt: 'Revisa los eventos IoT pendientes' });
    expect(ag07.statusCode).toBe(200);
    expect(ag07.body.data.response).toMatch(/\[simulation\]/);
  });
});
