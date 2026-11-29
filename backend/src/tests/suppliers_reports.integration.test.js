process.env.NODE_ENV = 'test';
process.env.DB_DIALECT = 'sqlite';
process.env.DB_STORAGE = ':memory:';

const request = require('supertest');
const createApp = require('../app');
const models = require('../models');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');

describe('Suppliers, Replenishment Approval Workflow, Alerts, Dashboard & Reports', () => {
  const app = createApp();
  let purchasingToken;
  let managerToken;
  let operatorToken;

  beforeAll(async () => {
    await resetAndSeedTestDatabase();
    const login = async (email, password) => {
      const res = await request(app).post('/api/v1/auth/login').send({ email, password });
      return res.body.data.token;
    };
    purchasingToken = await login('compras@stockpilot.com', 'Compras123!');
    managerToken = await login('manager@stockpilot.com', 'Manager123!');
    operatorToken = await login('operator@stockpilot.com', 'Operator123!');
  });

  afterAll(async () => {
    await models.sequelize.close();
  });

  test('replenishment order requires human approval before receiving stock', async () => {
    const sups = await request(app)
      .get('/api/v1/suppliers')
      .set('Authorization', `Bearer ${purchasingToken}`);
    expect(sups.statusCode).toBe(200);
    const supId = sups.body.data[0].id;

    const prods = await request(app)
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${purchasingToken}`);
    const prod = prods.body.data.find(p => p.sku === 'STK-00126');
    const stockBefore = prod.stock;

    const createOrd = await request(app)
      .post('/api/v1/replenishment-orders')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        supplierId: supId,
        source: 'ai_suggestion',
        notes: 'Propuesta manual de prueba',
        items: [{ productId: prod.id, quantity: 6 }]
      });
    expect(createOrd.statusCode).toBe(201);
    const orderId = createOrd.body.data.id;
    expect(createOrd.body.data.status).toBe('pending_approval');

    // Manager cannot approve replenishment order (requires purchasing/admin)
    const mgrApprove = await request(app)
      .post(`/api/v1/replenishment-orders/${orderId}/approve`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(mgrApprove.statusCode).toBe(403);

    // Purchasing approves and receives order -> updates stock atomically
    const approveRes = await request(app)
      .post(`/api/v1/replenishment-orders/${orderId}/approve`)
      .set('Authorization', `Bearer ${purchasingToken}`);
    expect(approveRes.statusCode).toBe(200);
    expect(approveRes.body.data.status).toBe('approved');

    const receiveRes = await request(app)
      .post(`/api/v1/replenishment-orders/${orderId}/receive`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({});
    expect(receiveRes.statusCode).toBe(200);
    expect(receiveRes.body.data.status).toBe('received');

    const prodAfter = await request(app)
      .get(`/api/v1/products/${prod.id}`)
      .set('Authorization', `Bearer ${managerToken}`);
    expect(prodAfter.body.data.stock).toBe(stockBefore + 6);
  });

  test('dashboard summary, alerts & reports return real SQL aggregates and enforce RBAC', async () => {
    const dashRes = await request(app)
      .get('/api/v1/dashboard/summary')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(dashRes.statusCode).toBe(200);
    expect(dashRes.body.data.kpis.totalProducts).toBeGreaterThanOrEqual(8);

    const alertsRes = await request(app)
      .get('/api/v1/alerts')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(alertsRes.statusCode).toBe(200);
    expect(alertsRes.body.data.summary.activeTotal).toBeGreaterThanOrEqual(1);

    const opReports = await request(app)
      .get('/api/v1/reports')
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(opReports.statusCode).toBe(403);

    const mgrReports = await request(app)
      .get('/api/v1/reports')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(mgrReports.statusCode).toBe(200);
    expect(mgrReports.body.data.summary.totalProducts).toBeGreaterThanOrEqual(8);
  });
});
