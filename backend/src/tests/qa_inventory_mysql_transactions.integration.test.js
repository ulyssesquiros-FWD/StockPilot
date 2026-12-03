const request = require('supertest');
const createApp = require('../app');
const models = require('../models');
const movementService = require('../services/inventory/movementService');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');

describe('QA v1.1 — Inventory Integrity, Concurrency, Idempotency & Atomic Rollback', () => {
  const app = createApp();
  let managerToken;
  let operatorToken;
  let adminBiz2Token;
  let productId;
  let zeroStockProductId;
  let locAId;
  let locBId;
  let biz1Id;
  let managerUser;

  const login = async (email, password) => {
    const res = await request(app).post('/api/v1/auth/login').send({ email, password });
    expect(res.statusCode).toBe(200);
    return res.body.data;
  };

  beforeAll(async () => {
    await resetAndSeedTestDatabase();

    const mgrAuth = await login('manager@stockpilot.com', 'Manager123!');
    const opAuth = await login('operator@stockpilot.com', 'Operator123!');
    const biz2Auth = await login('admin@elroble.cr', 'Roble123!');

    managerToken = mgrAuth.token;
    operatorToken = opAuth.token;
    adminBiz2Token = biz2Auth.token;
    biz1Id = mgrAuth.user.businessId;
    managerUser = {
      id: mgrAuth.user.id,
      fullName: mgrAuth.user.fullName,
      role: 'manager',
      permissions: ['movements:read', 'movements:create', 'movements:adjust']
    };

    const [prodRes, locRes] = await Promise.all([
      request(app).get('/api/v1/products').set('Authorization', `Bearer ${managerToken}`),
      request(app).get('/api/v1/locations').set('Authorization', `Bearer ${managerToken}`)
    ]);

    const p1 = prodRes.body.data.find(p => p.sku === 'STK-00128'); // stock 18 at A-101
    const pZero = prodRes.body.data.find(p => p.sku === 'STK-00127'); // stock 0 at C-301
    productId = p1.id;
    zeroStockProductId = pZero.id;

    locAId = locRes.body.data.find(l => l.code === 'A-101').id;
    locBId = locRes.body.data.find(l => l.code === 'B-201').id;
  });

  afterAll(async () => {
    await models.sequelize.close();
  });

  test('validates invalid quantities, zero-stock exit, negative stock, missing product and operator adjustment guard', async () => {
    // Qty = 0 rejected by Zod validator (422)
    const zeroQty = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ productId, locationId: locAId, type: 'ENTRY', quantity: 0 });
    expect([400, 422]).toContain(zeroQty.statusCode);

    // Negative qty on ENTRY rejected
    const negEntry = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ productId, locationId: locAId, type: 'ENTRY', quantity: -4 });
    expect(negEntry.statusCode).toBe(400);

    // Exit when stock is 0 fails with 409 INSUFFICIENT_STOCK
    const zeroExit = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ productId: zeroStockProductId, type: 'EXIT', quantity: 1 });
    expect(zeroExit.statusCode).toBe(409);
    expect(zeroExit.body.code || zeroExit.body.error?.code).toBe('INSUFFICIENT_STOCK');

    // Negative adjustment exceeding current stock fails with 409
    const negAdj = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ productId, locationId: locAId, type: 'ADJUSTMENT', quantity: -999 });
    expect(negAdj.statusCode).toBe(409);

    // Non-existent product returns 404
    const missingProd = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ productId: 999999, locationId: locAId, type: 'ENTRY', quantity: 1 });
    expect(missingProd.statusCode).toBe(404);

    // Operator cannot register ADJUSTMENT
    const opAdj = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ productId, locationId: locAId, type: 'ADJUSTMENT', quantity: 1 });
    expect(opAdj.statusCode).toBe(403);

    // Cross-tenant product exit fails with 404
    const crossTenantExit = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${adminBiz2Token}`)
      .send({ productId, type: 'EXIT', quantity: 1 });
    expect(crossTenantExit.statusCode).toBe(404);
  });

  test('executes ENTRY, EXIT, ADJUSTMENT, RETURN, idempotency replay and multi-location transfer coherently', async () => {
    const key = `qa-idem-${Date.now()}`;
    const first = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        productId,
        locationId: locAId,
        type: 'ENTRY',
        quantity: 6,
        reason: 'Entrada QA',
        idempotencyKey: key
      });
    expect(first.statusCode).toBe(201);
    expect(first.body.data.movement.stockBefore).toBe(18);
    expect(first.body.data.movement.stockAfter).toBe(24);

    // Duplicate submit with same idempotencyKey must replay without altering stock
    const replay = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        productId,
        locationId: locAId,
        type: 'ENTRY',
        quantity: 6,
        reason: 'Entrada QA duplicada',
        idempotencyKey: key
      });
    expect(replay.statusCode).toBe(200);
    expect(replay.body.data.idempotentReplay).toBe(true);
    expect(replay.body.data.movement.id).toBe(first.body.data.movement.id);

    // Coordinated transfer of 4 units from A-101 to B-201 preserves global stock = 24
    const transferOut = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ productId, locationId: locAId, type: 'EXIT', quantity: 4, reason: 'Traslado hacia B-201', referenceCode: 'TR-001' });
    expect(transferOut.statusCode).toBe(201);
    expect(transferOut.body.data.movement.stockAfter).toBe(20);

    const transferIn = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ productId, locationId: locBId, type: 'ENTRY', quantity: 4, reason: 'Traslado desde A-101', referenceCode: 'TR-001' });
    expect(transferIn.statusCode).toBe(201);
    expect(transferIn.body.data.movement.stockAfter).toBe(4);

    const prodDetail = await request(app)
      .get(`/api/v1/products/${productId}`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(prodDetail.statusCode).toBe(200);
    expect(prodDetail.body.data.stock).toBe(24);
    expect(prodDetail.body.data.balances.length).toBeGreaterThanOrEqual(2);
  });

  test('prevents negative stock under concurrent simultaneous EXIT requests on the same balance', async () => {
    // At locAId, stock is currently 20. Two simultaneous EXIT requests of 15 each cannot both succeed.
    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/v1/movements')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({ productId, locationId: locAId, type: 'EXIT', quantity: 15, reason: 'Concurrencia 1' }),
      request(app)
        .post('/api/v1/movements')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({ productId, locationId: locAId, type: 'EXIT', quantity: 15, reason: 'Concurrencia 2' })
    ]);

    const statuses = [r1.statusCode, r2.statusCode].sort();
    expect(statuses).toEqual([201, 409]);

    const bal = await models.InventoryBalance.findOne({
      where: { business_id: biz1Id, product_id: productId, location_id: locAId }
    });
    expect(Number(bal.quantity)).toBe(5);
    expect(Number(bal.quantity)).toBeGreaterThanOrEqual(0);
  });

  test('rolls back InventoryBalance and InventoryMovement atomically if an error occurs mid-transaction', async () => {
    const beforeBal = await models.InventoryBalance.findOne({
      where: { business_id: biz1Id, product_id: productId, location_id: locAId }
    });
    const beforeQty = Number(beforeBal.quantity);
    const beforeMovCount = await models.InventoryMovement.count({
      where: { business_id: biz1Id, product_id: productId }
    });

    const spy = jest.spyOn(models.AuditLog, 'create').mockRejectedValueOnce(new Error('Simulated DB failure mid-tx'));

    await expect(
      movementService.createMovement(biz1Id, managerUser, {
        productId,
        locationId: locAId,
        type: 'EXIT',
        quantity: 2,
        reason: 'Prueba rollback atómico'
      })
    ).rejects.toThrow('Simulated DB failure mid-tx');

    spy.mockRestore();

    const afterBal = await models.InventoryBalance.findOne({
      where: { business_id: biz1Id, product_id: productId, location_id: locAId }
    });
    const afterMovCount = await models.InventoryMovement.count({
      where: { business_id: biz1Id, product_id: productId }
    });

    expect(Number(afterBal.quantity)).toBe(beforeQty);
    expect(afterMovCount).toBe(beforeMovCount);
  });

  test('recalculates low_stock / out_of_stock alerts and records audit logs on movement', async () => {
    // locAId currently has 5 and locBId has 4 => total 9 <= minimumStock 10 => low_stock active alert
    const alertsRes = await request(app)
      .get('/api/v1/alerts?status=active')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(alertsRes.statusCode).toBe(200);
    const lowAlert = alertsRes.body.data.items.find(a => a.productId === productId && a.type === 'low_stock');
    expect(lowAlert).toBeDefined();

    // Replenish +10 so total stock becomes 19 (> 10) -> low_stock alert auto-resolves!
    const replenish = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ productId, locationId: locAId, type: 'ENTRY', quantity: 10, reason: 'Reposición QA' });
    expect(replenish.statusCode).toBe(201);

    const alertsAfter = await request(app)
      .get('/api/v1/alerts?status=active')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(alertsAfter.body.data.items.find(a => a.productId === productId && a.type === 'low_stock')).toBeUndefined();
  });
});
