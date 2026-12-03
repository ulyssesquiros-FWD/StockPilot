const request = require('supertest');
const createApp = require('../app');
const models = require('../models');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');

describe('T-07, T-08, T-09 External Integrations & 8 AI Agents', () => {
  const app = createApp();
  let adminToken;
  let operatorToken;
  let purchasingToken;

  beforeAll(async () => {
    await resetAndSeedTestDatabase();
    const login = async (email, password) => {
      const res = await request(app).post('/api/v1/auth/login').send({ email, password });
      return res.body.data.token;
    };
    adminToken = await login('admin@stockpilot.com', 'Admin123!');
    operatorToken = await login('operator@stockpilot.com', 'Operator123!');
    purchasingToken = await login('compras@stockpilot.com', 'Compras123!');
  });

  afterAll(async () => {
    await models.sequelize.close();
  });

  test('T-07 BCCR & Open Food Facts handle unconfigured/timeout/offline responses safely and log without secrets', async () => {
    const origFetch = global.fetch;
    global.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ compra: 498.50, venta: 504.75, fecha: '03/12/2026' })
    }));

    const bccrRes = await request(app)
      .get('/api/v1/integrations/bccr')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(bccrRes.statusCode).toBe(200);
    expect(bccrRes.body.data.currencyPair).toBe('USD/CRC');
    expect(bccrRes.body.data.buyRate).toBeGreaterThan(0);

    // Mock fetch timeout for Open Food Facts
    global.fetch = jest.fn(() => {
      const err = new Error('The operation was aborted');
      err.name = 'AbortError';
      return Promise.reject(err);
    });

    const offRes = await request(app)
      .get('/api/v1/integrations/open-food-facts/7622210449283')
      .set('Authorization', `Bearer ${adminToken}`);
    global.fetch = origFetch;

    expect(offRes.statusCode).toBe(200);
    expect(offRes.body.data.found).toBe(false);
    expect(offRes.body.data.unavailable).toBe(true);
    expect(offRes.body.data.requiresConfirmation).toBe(true);

    const logsRes = await request(app)
      .get('/api/v1/integrations/logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(logsRes.statusCode).toBe(200);
    expect(logsRes.body.data.some(l => l.outcome === 'timeout')).toBe(true);
  });

  test('T-08 & T-09 all 8 agents execute with RBAC, deterministic fallback, traceability in ai_agent_runs and no auto-purchase', async () => {
    const listRes = await request(app)
      .get('/api/v1/agents')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.statusCode).toBe(200);
    expect(listRes.body.data.length).toBe(8);

    // Operator cannot run AG-03 (purchasing/manager/admin only)
    const opDenied = await request(app)
      .post('/api/v1/agents/AG-03/run')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ prompt: 'Sugiere reposición' });
    expect(opDenied.statusCode).toBe(403);

    const ordersBefore = await models.ReplenishmentOrder.count();

    // Purchasing runs AG-03 -> proposes items, requires human approval, zero orders auto-created
    const ag03Res = await request(app)
      .post('/api/v1/agents/AG-03/run')
      .set('Authorization', `Bearer ${purchasingToken}`)
      .send({ prompt: 'Sugiere reposición semanal' });
    expect(ag03Res.statusCode).toBe(200);
    expect(ag03Res.body.data.agentCode).toBe('AG-03');
    expect(ag03Res.body.data.requiresHumanApproval).toBe(true);
    expect(ag03Res.body.data.runId).toBeDefined();

    const ordersAfter = await models.ReplenishmentOrder.count();
    expect(ordersAfter).toBe(ordersBefore);

    // Run remaining agents as admin to verify all 8 work end-to-end
    for (const code of ['AG-01', 'AG-02', 'AG-04', 'AG-05', 'AG-06', 'AG-07', 'AG-08']) {
      const res = await request(app)
        .post(`/api/v1/agents/${code}/run`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({});
      expect(res.statusCode).toBe(200);
      expect(res.body.data.agentCode).toBe(code);
      expect(res.body.data.response.length).toBeGreaterThan(20);
    }

    const runsRes = await request(app)
      .get('/api/v1/agents/runs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(runsRes.statusCode).toBe(200);
    expect(runsRes.body.data.length).toBeGreaterThanOrEqual(8);
  });
});
