const request = require('supertest');
const bcrypt = require('bcryptjs');
const createApp = require('../app');
const models = require('../models');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');
const { invokeModel } = require('../services/agents/aiProviderAdapter');

const app = createApp();

async function loginAs(email, password) {
  const res = await request(app).post('/api/v1/auth/login').send({ email, password });
  expect(res.statusCode).toBe(200);
  return res.body.data;
}

describe('STOCKPILOT — AI Usage & Token Cost Intelligence (20 requisitos de verificación)', () => {
  let adminToken;
  let managerToken;
  let operatorToken;
  let secondTenantToken;
  let adminBusinessId;
  let adminUserId;
  let secondBusinessId;
  const originalFetch = global.fetch;
  const originalAiEnv = {
    AI_ENABLED: process.env.AI_ENABLED,
    AI_PROVIDER: process.env.AI_PROVIDER,
    AI_MODEL: process.env.AI_MODEL,
    AI_API_KEY: process.env.AI_API_KEY,
    AI_BASE_URL: process.env.AI_BASE_URL
  };

  beforeAll(async () => {
    process.env.AI_ENABLED = 'false';
    await resetAndSeedTestDatabase();

    // Seed stored exchange rate in DB for deterministic CRC equivalence verification
    const adminLogin = await loginAs('admin@stockpilot.com', 'Admin123!');
    adminToken = adminLogin.token;
    adminBusinessId = adminLogin.user.businessId;
    adminUserId = adminLogin.user.id;

    await models.ExchangeRate.create({
      business_id: adminBusinessId,
      rate_date: new Date().toISOString().slice(0, 10),
      buy_rate: 505.0,
      sell_rate: 512.0,
      source: 'BCCR Referencia Test',
      fetched_at: new Date(),
      status: 'success',
      raw_metadata: {}
    });

    const opLogin = await loginAs('operator@stockpilot.com', 'Operator123!');
    operatorToken = opLogin.token;

    // Create explicit manager user in Tenant 1
    const roleManager = await models.Role.findOne({ where: { code: 'manager' } });
    const managerUser = await models.User.create({
      full_name: 'Ana Gerencia Inventario',
      email: 'manager-usage-test@stockpilot.com',
      password_hash: bcrypt.hashSync('Manager123!', 10),
      status: 'active'
    });
    await models.BusinessUserRole.create({
      business_id: adminBusinessId,
      user_id: managerUser.id,
      role_id: roleManager.id,
      status: 'active'
    });
    const managerLogin = await loginAs('manager-usage-test@stockpilot.com', 'Manager123!');
    managerToken = managerLogin.token;

    // Create isolated Tenant 2 + Admin user
    const biz2 = await models.Business.create({
      name: 'Ferretería Costa Norte S.A.',
      slug: `ferreteria-usage-${Date.now()}`,
      status: 'active'
    });
    secondBusinessId = biz2.id;
    const roleAdmin = await models.Role.findOne({ where: { code: 'admin' } });
    const user2 = await models.User.create({
      full_name: 'Carlos Tenant Dos',
      email: 'tenant2-usage@example.com',
      password_hash: bcrypt.hashSync('Tenant2Pass123!', 10),
      status: 'active'
    });
    await models.BusinessUserRole.create({
      business_id: secondBusinessId,
      user_id: user2.id,
      role_id: roleAdmin.id,
      status: 'active'
    });
    const tenant2Login = await loginAs('tenant2-usage@example.com', 'Tenant2Pass123!');
    secondTenantToken = tenant2Login.token;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    process.env.AI_ENABLED = 'false';
  });

  afterAll(() => {
    global.fetch = originalFetch;
    for (const [k, v] of Object.entries(originalAiEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  function enableMockProvider(model = 'deepseek-flash') {
    process.env.AI_ENABLED = 'true';
    process.env.AI_PROVIDER = 'deepseek';
    process.env.AI_MODEL = model;
    process.env.AI_API_KEY = 'sk-test-valid-key-000000000000';
    process.env.AI_BASE_URL = 'https://api.deepseek.com';
  }

  test('1 y 2. Llamada válida al proveedor registra tokens reales (incluyendo caché) y calcula costo exacto con tarifa vigente + CRC', async () => {
    enableMockProvider('deepseek-flash');
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        model: 'deepseek-flash',
        choices: [{ message: { content: 'Tienes 8 productos activos con 1 alerta.' }, finish_reason: 'stop' }],
        usage: {
          prompt_tokens: 2000,
          completion_tokens: 500,
          prompt_cache_hit_tokens: 400,
          total_tokens: 2500
        }
      })
    });

    const chatRes = await request(app)
      .post('/api/v1/ai/chat')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ message: 'Resume cuántos productos activos tengo hoy.' });

    expect(chatRes.statusCode).toBe(200);
    expect(chatRes.body.data.origin).toBe('provider');
    expect(chatRes.body.data.tokensUsed).toBe(2500);

    const log = await models.AiUsageLog.findByPk(chatRes.body.data.usageLogId);
    expect(log).not.toBeNull();
    expect(log.usage_source).toBe('provider_reported');
    expect(log.pricing_status).toBe('configured');
    expect(log.input_tokens).toBe(2000);
    expect(log.output_tokens).toBe(500);
    expect(log.cached_input_tokens).toBe(400);
    expect(log.total_tokens).toBe(2500);

    // Non-cached input: (1600 / 1M) * 0.30 = 0.00048000
    // Cached input:     (400 / 1M) * 0.006 = 0.00000240
    // Output:           (500 / 1M) * 1.20  = 0.00060000
    // Total = 0.00108240 USD
    expect(Number(log.input_cost)).toBeCloseTo(0.00048, 7);
    expect(Number(log.cache_cost)).toBeCloseTo(0.0000024, 7);
    expect(Number(log.output_cost)).toBeCloseTo(0.0006, 7);
    expect(Number(log.total_cost)).toBeCloseTo(0.0010824, 7);

    // Detail endpoint includes formula breakdown + CRC equivalence
    const detailRes = await request(app)
      .get(`/api/v1/ai/usage/${log.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(detailRes.statusCode).toBe(200);
    expect(detailRes.body.data.costExplanation.pricingVersion).toBe('deepseek-flash-v2026-12-peak');
    expect(detailRes.body.data.costExplanation.components.length).toBeGreaterThanOrEqual(3);
    expect(detailRes.body.data.exchangeRate.available).toBe(true);
    expect(detailRes.body.data.record.totalCostCrc).toBeCloseTo(0.0010824 * 512.0, 2);

    // Conversation session usage matches
    const sessionRes = await request(app)
      .get(`/api/v1/ai/usage/session/${chatRes.body.data.conversationId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(sessionRes.statusCode).toBe(200);
    expect(sessionRes.body.data.totalTokens).toBe(2500);
    expect(sessionRes.body.data.calls).toBe(1);
    expect(sessionRes.body.data.cachedInputTokens).toBe(400);
  });

  test('3. Llamada sin objeto usage devuelto por el proveedor marca usage_unavailable y NO inventa tokens', async () => {
    enableMockProvider('deepseek-flash');
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        model: 'deepseek-flash',
        choices: [{ message: { content: 'Respuesta válida sin metadata de uso.' }, finish_reason: 'stop' }]
      })
    });

    const result = await invokeModel({
      businessId: adminBusinessId,
      systemPrompt: 'Sys',
      userPrompt: 'Consulta sin usage',
      fallbackText: 'FB',
      usageContext: {
        userId: adminUserId,
        agentId: 'AG-02',
        feature: 'assistant_chat',
        executionType: 'orchestrated'
      }
    });

    expect(result.usageSource).toBe('usage_unavailable');
    const row = await models.AiUsageLog.findByPk(result.usageLogId);
    expect(row.status).toBe('usage_unavailable');
    expect(row.usage_source).toBe('usage_unavailable');
    expect(row.total_tokens).toBeNull();
    expect(row.total_cost).toBeNull();
  });

  test('4. Modelo sin tarifa configurada registra tokens reales pero muestra "Tarifa no configurada" (nunca costo $0)', async () => {
    enableMockProvider('custom-unpriced-model');
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        model: 'custom-unpriced-model',
        choices: [{ message: { content: 'Análisis de modelo sin tarifa.' }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 1000, completion_tokens: 200, total_tokens: 1200 }
      })
    });

    const result = await invokeModel({
      businessId: adminBusinessId,
      systemPrompt: 'Sys',
      userPrompt: 'Prueba tarifa no configurada',
      fallbackText: 'FB',
      usageContext: {
        userId: adminUserId,
        agentId: 'AG-04',
        feature: 'specialist_agent',
        executionType: 'direct_agent'
      }
    });

    const row = await models.AiUsageLog.findByPk(result.usageLogId);
    expect(row.total_tokens).toBe(1200);
    expect(row.pricing_status).toBe('unconfigured');
    expect(row.total_cost).toBeNull();

    const detailRes = await request(app)
      .get(`/api/v1/ai/usage/${row.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(detailRes.statusCode).toBe(200);
    expect(detailRes.body.data.costExplanation.label).toBe('Tarifa no configurada');
    expect(detailRes.body.data.record.totalCostUsd).toBeNull();
  });

  test('5. Un cambio de tarifa no altera consumos históricos registrados previamente', async () => {
    const beforeLogs = await models.AiUsageLog.findAll({
      where: { business_id: adminBusinessId, model: 'deepseek-flash', pricing_status: 'configured' },
      order: [['id', 'ASC']]
    });
    expect(beforeLogs.length).toBeGreaterThanOrEqual(1);
    const historicalLog = beforeLogs[0];
    const originalTotalCost = Number(historicalLog.total_cost);
    const originalPricingVersion = historicalLog.pricing_version;

    // Admin creates a higher rate for deepseek-flash
    const createPriceRes = await request(app)
      .post('/api/v1/ai/pricing')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        provider: 'deepseek',
        model: 'deepseek-flash',
        pricingVersion: 'deepseek-flash-v2026-12-updated',
        inputPricePerMillion: 5.0,
        outputPricePerMillion: 10.0,
        source: 'Actualización tarifaria contractual test'
      });
    expect(createPriceRes.statusCode).toBe(201);

    const reloaded = await models.AiUsageLog.findByPk(historicalLog.id);
    expect(Number(reloaded.total_cost)).toBeCloseTo(originalTotalCost, 7);
    expect(reloaded.pricing_version).toBe(originalPricingVersion);
  });

  test('6, 7 y 8. Múltiples llamadas relacionadas por parent_request_id, reintentos sin duplicar y errores sin costos ficticios', async () => {
    enableMockProvider('deepseek-v4-pro');
    const sharedParentId = 'op-multi-parent-001';

    // Simulate HTTP 503 followed by retry 200 OK on call 1, plus a 2nd linked call on same operation
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        json: async () => ({ error: { message: 'Service temporarily overloaded' } })
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          model: 'deepseek-v4-pro',
          choices: [{ message: { content: 'Paso 1 completado tras reintento.' }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 1000, completion_tokens: 100, total_tokens: 1100 }
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          model: 'deepseek-v4-pro',
          choices: [{ message: { content: 'Paso 2 completado.' }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 500, completion_tokens: 100, total_tokens: 600 }
        })
      });

    const call1 = await invokeModel({
      businessId: adminBusinessId,
      systemPrompt: 'Sys 1',
      userPrompt: 'Op 1',
      fallbackText: 'FB1',
      usageContext: {
        userId: adminUserId,
        parentRequestId: sharedParentId,
        agentId: 'AG-03',
        feature: 'orchestrator',
        executionType: 'orchestrated'
      }
    });

    const call2 = await invokeModel({
      businessId: adminBusinessId,
      systemPrompt: 'Sys 2',
      userPrompt: 'Op 2',
      fallbackText: 'FB2',
      usageContext: {
        userId: adminUserId,
        parentRequestId: sharedParentId,
        agentId: 'AG-01',
        feature: 'orchestrator',
        executionType: 'orchestrated'
      }
    });

    expect(call1.attempts).toBe(2);
    expect(call2.attempts).toBe(1);

    const linkedRows = await models.AiUsageLog.findAll({
      where: { business_id: adminBusinessId, parent_request_id: sharedParentId },
      order: [['id', 'ASC']]
    });

    // Attempt 1 failed (503, 0 tokens/cost), Attempt 2 retry succeeded (1100), Call 2 succeeded (600) => 3 records, zero double-count
    expect(linkedRows).toHaveLength(3);
    expect(linkedRows[0].status).toBe('failed');
    expect(linkedRows[0].total_cost).toBeNull();
    expect(linkedRows[0].is_retry).toBe(false);
    expect(linkedRows[1].status).toBe('completed');
    expect(linkedRows[1].is_retry).toBe(true);
    expect(linkedRows[1].total_tokens).toBe(1100);
    expect(linkedRows[2].status).toBe('completed');
    expect(linkedRows[2].total_tokens).toBe(600);

    const sessionRes = await request(app)
      .get(`/api/v1/ai/usage/session/${sharedParentId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(sessionRes.statusCode).toBe(200);
    expect(sessionRes.body.data.totalTokens).toBe(1700);
    expect(sessionRes.body.data.calls).toBe(3);
    expect(sessionRes.body.data.failedCalls).toBe(1);
    expect(sessionRes.body.data.callsDetail).toHaveLength(3);
  });

  test('9 y 10. Resúmenes diarios/mensuales coinciden con registros individuales y filtros por fecha, agente, modelo y funcionalidad funcionan', async () => {
    const summaryRes = await request(app)
      .get('/api/v1/ai/usage/summary?preset=today&bypassCache=true')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(summaryRes.statusCode).toBe(200);

    const dbLogs = await models.AiUsageLog.findAll({ where: { business_id: adminBusinessId } });
    const dbTokensSum = dbLogs.reduce((acc, r) => acc + Number(r.total_tokens || 0), 0);
    expect(summaryRes.body.data.today.totalTokens).toBe(dbTokensSum);
    expect(summaryRes.body.data.month.totalTokens).toBe(dbTokensSum);

    const filteredAgentRes = await request(app)
      .get('/api/v1/ai/usage/history?agentId=AG-04&model=custom-unpriced-model')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(filteredAgentRes.statusCode).toBe(200);
    expect(filteredAgentRes.body.data.items).toHaveLength(1);
    expect(filteredAgentRes.body.data.items[0].agentId).toBe('AG-04');

    const byAgentRes = await request(app)
      .get('/api/v1/ai/usage/by-agent?preset=30d')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(byAgentRes.statusCode).toBe(200);
    const ag03 = byAgentRes.body.data.items.find(a => a.agentId === 'AG-03');
    expect(ag03.orchestratedExecutions).toBeGreaterThanOrEqual(2);
    expect(ag03.directExecutions).toBe(0);

    const timelineRes = await request(app)
      .get('/api/v1/ai/usage/timeline?preset=30d')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(timelineRes.statusCode).toBe(200);
    expect(timelineRes.body.data.daily.length).toBeGreaterThanOrEqual(1);
    expect(timelineRes.body.data.monthly.length).toBeGreaterThanOrEqual(1);
  });

  test('11, 12 y 13. Aislamiento multiempresa, RBAC de operador sin detalle financiero y bloqueo no-admin en tarifas', async () => {
    const anyLog = await models.AiUsageLog.findOne({ where: { business_id: adminBusinessId } });

    // Cross-tenant isolation (Tenant 2 cannot see Tenant 1 usage or detail)
    const crossDetail = await request(app)
      .get(`/api/v1/ai/usage/${anyLog.id}`)
      .set('Authorization', `Bearer ${secondTenantToken}`);
    expect(crossDetail.statusCode).toBe(404);

    const crossSummary = await request(app)
      .get('/api/v1/ai/usage/summary?bypassCache=true')
      .set('Authorization', `Bearer ${secondTenantToken}`);
    expect(crossSummary.statusCode).toBe(200);
    expect(crossSummary.body.data.today.calls).toBe(0);
    expect(crossSummary.body.data.today.totalTokens).toBe(0);

    // Operator lacks ai_usage:detail -> 403 on detailed history & export
    const opHistory = await request(app)
      .get('/api/v1/ai/usage/history')
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(opHistory.statusCode).toBe(403);

    const opExport = await request(app)
      .get('/api/v1/ai/usage/export?format=csv')
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(opExport.statusCode).toBe(403);

    // Operator can still view own scoped summary (zero other-users leakage)
    const opSummary = await request(app)
      .get('/api/v1/ai/usage/summary?bypassCache=true')
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(opSummary.statusCode).toBe(200);
    expect(opSummary.body.data.scope).toBe('user');
    expect(opSummary.body.data.today.totalTokens).toBe(0);

    // Manager has ai_usage:detail, NOT ai_pricing:manage -> can inspect history, cannot modify tariffs
    const mgrHistory = await request(app)
      .get('/api/v1/ai/usage/history')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(mgrHistory.statusCode).toBe(200);

    const mgrCreatePricing = await request(app)
      .post('/api/v1/ai/pricing')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        provider: 'deepseek',
        model: 'deepseek-flash',
        inputPricePerMillion: 0.01,
        outputPricePerMillion: 0.01,
        source: 'Intento no autorizado'
      });
    expect(mgrCreatePricing.statusCode).toBe(403);
  });

  test('14 y 15. Exportaciones CSV/XLSX coinciden con consulta autorizada y fallback determinista (AI_ENABLED=false) crea 0 registros de tokens', async () => {
    const beforeCount = await models.AiUsageLog.count({ where: { business_id: adminBusinessId } });

    // Deterministic rules-engine chat does NOT call external provider -> 0 AiUsageLog rows created
    process.env.AI_ENABLED = 'false';
    const detRes = await request(app)
      .post('/api/v1/ai/chat')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ message: 'Cuántos productos existen hoy' });
    expect(detRes.statusCode).toBe(200);
    expect(detRes.body.data.origin).toBe('rules_engine');

    const afterCount = await models.AiUsageLog.count({ where: { business_id: adminBusinessId } });
    expect(afterCount).toBe(beforeCount);

    // CSV export
    const csvRes = await request(app)
      .get('/api/v1/ai/usage/export?format=csv&agentId=AG-04')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(csvRes.statusCode).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('custom-unpriced-model');
    expect(csvRes.text).toContain('Tarifa no configurada');

    // XLSX export returns valid ZIP/OOXML signature PK
    const xlsxRes = await request(app)
      .get('/api/v1/ai/usage/export?format=xlsx&agentId=AG-04')
      .set('Authorization', `Bearer ${adminToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', c => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(xlsxRes.statusCode).toBe(200);
    expect(xlsxRes.body[0]).toBe(0x50); // P
    expect(xlsxRes.body[1]).toBe(0x4b); // K
  });
});
