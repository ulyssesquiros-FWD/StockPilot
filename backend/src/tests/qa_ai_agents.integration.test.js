const request = require('supertest');
const createApp = require('../app');
const models = require('../models');
const { invokeModel } = require('../services/agents/aiProviderAdapter');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');

describe('QA v1.1 — 8 AI Agents Validation Under AI_ENABLED=false (No DeepSeek Key)', () => {
  const app = createApp();
  let adminToken;
  let operatorToken;
  let purchasingToken;
  let auditorToken;

  const login = async (email, password) => {
    const res = await request(app).post('/api/v1/auth/login').send({ email, password });
    expect(res.statusCode).toBe(200);
    return res.body.data.token;
  };

  beforeAll(async () => {
    process.env.AI_ENABLED = 'false';
    await resetAndSeedTestDatabase();
    adminToken = await login('admin@stockpilot.com', 'Admin123!');
    operatorToken = await login('operator@stockpilot.com', 'Operator123!');
    purchasingToken = await login('compras@stockpilot.com', 'Compras123!');
    auditorToken = await login('auditor@stockpilot.com', 'Auditor123!');
  });

  afterAll(async () => {
    await models.sequelize.close();
  });

  test('lists all 8 agents with explicit executionMode=rules_engine and generativeConfigured=false', async () => {
    const res = await request(app).get('/api/v1/agents').set('Authorization', `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data).toHaveLength(8);
    expect(res.body.data.map(a => a.code)).toEqual([
      'AG-01', 'AG-02', 'AG-03', 'AG-04', 'AG-05', 'AG-06', 'AG-07', 'AG-08'
    ]);
    for (const ag of res.body.data) {
      expect(ag.aiEnabled).toBe(false);
      expect(ag.generativeConfigured).toBe(false);
      expect(ag.executionMode).toBe('rules_engine');
      expect(ag.objective).toBe(ag.summary);
    }
  });

  test('executes all 8 agents individually without calling external LLM fetch and persists ai_agent_runs', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch');
    const ordersBefore = await models.ReplenishmentOrder.count();

    const prompts = {
      'AG-01': 'Resume existencias, contacto prueba@empresa.cr y tel +506 8888-1234',
      'AG-02': 'Analiza rotación y valoración de inventario',
      'AG-03': 'Sugiere reposición priorizada',
      'AG-04': 'Clasifica Cable USB-C Blindado 2m',
      'AG-05': 'Compara proveedores activos por lead time',
      'AG-06': 'Detecta anomalías recientes en Kardex',
      'AG-07': 'Analiza eventos IoT pendientes',
      'AG-08': 'Explica política de privacidad y eliminación de cuenta'
    };

    for (const [code, prompt] of Object.entries(prompts)) {
      const res = await request(app)
        .post(`/api/v1/agents/${code}/run`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ prompt });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.agentCode).toBe(code);
      expect(res.body.data.origin).toBe('rules_engine');
      expect(res.body.data.aiEnabled).toBe(false);
      expect(res.body.data.generativeConfigured).toBe(false);
      expect(res.body.data.usedExternalLlm).toBe(false);
      expect(res.body.data.response).toBeTruthy();
      expect(res.body.data.output.summary).toBe(res.body.data.response);
      expect(res.body.data.limitation).toMatch(/AI_ENABLED=false/i);
    }

    // Zero outbound calls made to DeepSeek or any LLM provider
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();

    // AG-03 must NEVER create replenishment orders automatically
    const ordersAfter = await models.ReplenishmentOrder.count();
    expect(ordersAfter).toBe(ordersBefore);

    // Verify all 8 runs persisted and PII was redacted in AG-01 input
    const runsRes = await request(app).get('/api/v1/agents/runs').set('Authorization', `Bearer ${auditorToken}`);
    expect(runsRes.statusCode).toBe(200);
    expect(runsRes.body.data.length).toBeGreaterThanOrEqual(8);
    const ag01Run = runsRes.body.data.find(r => r.agentCode === 'AG-01');
    expect(ag01Run.inputSummary).toContain('[EMAIL_REDACTED]');
    expect(ag01Run.inputSummary).toContain('[PHONE_REDACTED]');
    expect(ag01Run.inputSummary).not.toContain('prueba@empresa.cr');
    expect(ag01Run.origin).toBe('rules_engine');
  });

  test('enforces per-agent RBAC restrictions across roles', async () => {
    expect(
      (await request(app).post('/api/v1/agents/AG-05/run').set('Authorization', `Bearer ${operatorToken}`).send({ prompt: 'Test' })).statusCode
    ).toBe(403);
    expect(
      (await request(app).post('/api/v1/agents/AG-07/run').set('Authorization', `Bearer ${operatorToken}`).send({ prompt: 'Test' })).statusCode
    ).toBe(403);
    expect(
      (await request(app).post('/api/v1/agents/AG-06/run').set('Authorization', `Bearer ${purchasingToken}`).send({ prompt: 'Test' })).statusCode
    ).toBe(403);
    // AG-08 is accessible to all 5 roles
    expect(
      (await request(app).post('/api/v1/agents/AG-08/run').set('Authorization', `Bearer ${auditorToken}`).send({ prompt: 'Políticas' })).statusCode
    ).toBe(200);
  });

  test('AI_ENABLED=false blocks external HTTP calls even if temporary key/model exist in env', async () => {
    const prevKey = process.env.AI_API_KEY;
    const prevModel = process.env.AI_MODEL;
    const prevEnabled = process.env.AI_ENABLED;
    const fetchSpy = jest.spyOn(global, 'fetch');

    try {
      process.env.AI_ENABLED = 'false';
      process.env.AI_API_KEY = 'dummy-unused-key';
      process.env.AI_MODEL = 'deepseek-chat';

      const result = await invokeModel({
        businessId: 1,
        systemPrompt: 'sys',
        userPrompt: 'usr',
        fallbackText: 'Deterministic output'
      });

      expect(fetchSpy).not.toHaveBeenCalled();
      expect(result.origin).toBe('rules_engine');
      expect(result.status).toBe('demo_rules_disabled');
      expect(result.content).toBe('Deterministic output');
    } finally {
      fetchSpy.mockRestore();
      if (prevKey === undefined) delete process.env.AI_API_KEY; else process.env.AI_API_KEY = prevKey;
      if (prevModel === undefined) delete process.env.AI_MODEL; else process.env.AI_MODEL = prevModel;
      if (prevEnabled === undefined) delete process.env.AI_ENABLED; else process.env.AI_ENABLED = prevEnabled;
    }
  });
});
