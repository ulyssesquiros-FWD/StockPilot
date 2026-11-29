process.env.NODE_ENV = 'test';
process.env.DB_DIALECT = 'sqlite';
process.env.DB_STORAGE = ':memory:';

const request = require('supertest');
const createApp = require('../app');
const models = require('../models');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');

describe('T-03, T-04, T-05, T-06 Inventory, Transactional Movements & Scanner', () => {
  const app = createApp();
  let managerToken;
  let operatorToken;
  let testProductId;
  let testLocationId;

  beforeAll(async () => {
    await resetAndSeedTestDatabase();
    const mgrLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'manager@stockpilot.com', password: 'Manager123!' });
    managerToken = mgrLogin.body.data.token;

    const opLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'operator@stockpilot.com', password: 'Operator123!' });
    operatorToken = opLogin.body.data.token;

    const productsRes = await request(app)
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${managerToken}`);
    const prod = productsRes.body.data.find(p => p.sku === 'STK-00128');
    testProductId = prod.id;
    testLocationId = prod.balances[0].locationId;
  });

  afterAll(async () => {
    await models.sequelize.close();
  });

  test('T-03 rejects EXIT greater than available stock and keeps balance/history unchanged', async () => {
    const beforeProd = await request(app)
      .get(`/api/v1/products/${testProductId}`)
      .set('Authorization', `Bearer ${managerToken}`);
    const beforeStock = beforeProd.body.data.stock;

    const failExit = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        productId: testProductId,
        locationId: testLocationId,
        type: 'EXIT',
        quantity: beforeStock + 50,
        idempotencyKey: 't03-negative-test'
      });
    expect(failExit.statusCode).toBe(409);
    expect(failExit.body.code).toBe('INSUFFICIENT_STOCK');

    const afterProd = await request(app)
      .get(`/api/v1/products/${testProductId}`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(afterProd.body.data.stock).toBe(beforeStock);
  });

  test('T-04 idempotency_key prevents duplicate movement on retry', async () => {
    const beforeProd = await request(app)
      .get(`/api/v1/products/${testProductId}`)
      .set('Authorization', `Bearer ${managerToken}`);
    const beforeStock = beforeProd.body.data.stock;

    const payload = {
      productId: testProductId,
      locationId: testLocationId,
      type: 'ENTRY',
      quantity: 5,
      reason: 'Compra idempotente',
      idempotencyKey: 't04-idem-key-001'
    };

    const first = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send(payload);
    expect(first.statusCode).toBe(201);

    const retry = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send(payload);
    expect(retry.statusCode).toBe(200);
    expect(retry.body.data.idempotentReplay).toBe(true);

    const afterProd = await request(app)
      .get(`/api/v1/products/${testProductId}`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(afterProd.body.data.stock).toBe(beforeStock + 5);
  });

  test('T-05 concurrent EXIT requests never produce negative stock', async () => {
    const prodRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        name: 'Producto Concurrencia',
        sku: 'CONC-001',
        initialStock: 10,
        locationId: testLocationId,
        minimumStock: 2
      });
    expect(prodRes.statusCode).toBe(201);
    const concId = prodRes.body.data.id;

    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/v1/movements')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({ productId: concId, locationId: testLocationId, type: 'EXIT', quantity: 7, idempotencyKey: 'conc-1' }),
      request(app)
        .post('/api/v1/movements')
        .set('Authorization', `Bearer ${operatorToken}`)
        .send({ productId: concId, locationId: testLocationId, type: 'EXIT', quantity: 7, idempotencyKey: 'conc-2' })
    ]);

    const statuses = [r1.statusCode, r2.statusCode].sort();
    expect(statuses).toEqual([201, 409]);

    const finalProd = await request(app)
      .get(`/api/v1/products/${concId}`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(finalProd.body.data.stock).toBe(3);
  });

  test('T-06 scanner resolves known QR/barcode without changing stock and returns found:false for unknown', async () => {
    const unknownRes = await request(app)
      .post('/api/v1/scan/resolve')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ code: '9999999999999' });
    expect(unknownRes.statusCode).toBe(200);
    expect(unknownRes.body.data.found).toBe(false);
    expect(unknownRes.body.data.stockModified).toBe(false);

    const knownRes = await request(app)
      .post('/api/v1/scan/resolve')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ code: 'SP-PROD-00128' });
    expect(knownRes.statusCode).toBe(200);
    expect(knownRes.body.data.found).toBe(true);
    expect(knownRes.body.data.product.sku).toBe('STK-00128');
    expect(knownRes.body.data.stockModified).toBe(false);

    // Operator cannot execute ADJUSTMENT directly
    const opAdj = await request(app)
      .post('/api/v1/movements')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ productId: testProductId, locationId: testLocationId, type: 'ADJUSTMENT', quantity: 1 });
    expect(opAdj.statusCode).toBe(403);
  });
});
