const request = require('supertest');
const bcrypt = require('bcryptjs');
const createApp = require('../app');
const models = require('../models');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');
const { invokeModel } = require('../services/agents/aiProviderAdapter');
const aiBudgetService = require('../services/agents/aiBudgetService');
const { subscribeTenantUsage } = require('../services/agents/aiUsageEvents');

const app = createApp();

async function loginAs(email, password) {
  const res = await request(app).post('/api/v1/auth/login').send({ email, password });
  expect(res.statusCode).toBe(200);
  return res.body.data;
}

describe('STOCKPILOT — AI Usage Budgets, Token Limits & Smart Alerts (24 escenarios)', () => {
  let adminToken;
  let operatorToken;
  let purchasingToken;
  let managerToken;
  let tenant2Token;

  let adminBusinessId;
  let adminUserId;
  let operatorUserId;
  let purchasingUserId;
  let tenant2BusinessId;

  const originalFetch = global.fetch;
  const originalAiEnv = {
    AI_ENABLED: process.env.AI_ENABLED,
    AI_PROVIDER: process.env.AI_PROVIDER,
    AI_MODEL: process.env.AI_MODEL,
    AI_API_KEY: process.env.AI_API_KEY,
    AI_BASE_URL: process.env.AI_BASE_URL,
    AI_MAX_CONCURRENT: process.env.AI_MAX_CONCURRENT
  };

  beforeAll(async () => {
    process.env.AI_ENABLED = 'false';
    await resetAndSeedTestDatabase();

    const adminLogin = await loginAs('admin@stockpilot.com', 'Admin123!');
    adminToken = adminLogin.token;
    adminBusinessId = adminLogin.user.businessId;
    adminUserId = adminLogin.user.id;

    const opLogin = await loginAs('operator@stockpilot.com', 'Operator123!');
    operatorToken = opLogin.token;
    operatorUserId = opLogin.user.id;

    const rolePurchasing = await models.Role.findOne({ where: { code: 'purchasing' } });
    const purchasingUser = await models.User.create({
      full_name: 'Luis Compras',
      email: 'purchasing-budget@stockpilot.com',
      password_hash: bcrypt.hashSync('Compras123!', 10),
      status: 'active'
    });
    await models.BusinessUserRole.create({
      business_id: adminBusinessId,
      user_id: purchasingUser.id,
      role_id: rolePurchasing.id,
      status: 'active'
    });
    purchasingUserId = purchasingUser.id;
    purchasingToken = (await loginAs('purchasing-budget@stockpilot.com', 'Compras123!')).token;

    const roleManager = await models.Role.findOne({ where: { code: 'manager' } });
    const managerUser = await models.User.create({
      full_name: 'Sofía Gerencia',
      email: 'manager-budget@stockpilot.com',
      password_hash: bcrypt.hashSync('Manager123!', 10),
      status: 'active'
    });
    await models.BusinessUserRole.create({
      business_id: adminBusinessId,
      user_id: managerUser.id,
      role_id: roleManager.id,
      status: 'active'
    });
    managerToken = (await loginAs('manager-budget@stockpilot.com', 'Manager123!')).token;

    // Isolated Tenant 2
    const biz2 = await models.Business.create({
      name: 'Distribuidora Sur S.A.',
      slug: `dist-sur-${Date.now()}`,
      status: 'active'
    });
    tenant2BusinessId = biz2.id;
    const roleAdmin = await models.Role.findOne({ where: { code: 'admin' } });
    const u2 = await models.User.create({
      full_name: 'Elena Tenant Dos',
      email: 'elena-tenant2@example.com',
      password_hash: bcrypt.hashSync('Tenant2Pass!', 10),
      status: 'active'
    });
    await models.BusinessUserRole.create({
      business_id: tenant2BusinessId,
      user_id: u2.id,
      role_id: roleAdmin.id,
      status: 'active'
    });
    tenant2Token = (await loginAs('elena-tenant2@example.com', 'Tenant2Pass!')).token;
  });

  afterEach(async () => {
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

  function enableProvider(model = 'deepseek-flash') {
    process.env.AI_ENABLED = 'true';
    process.env.AI_PROVIDER = 'deepseek';
    process.env.AI_MODEL = model;
    process.env.AI_API_KEY = 'sk-test-budget-key-0000000000';
    process.env.AI_BASE_URL = 'https://api.deepseek.com';
    process.env.AI_MAX_CONCURRENT = '8';
  }

  function mockProviderUsage({ promptTokens = 300, completionTokens = 200, status = 200, body = null } = {}) {
    return async () => ({
      ok: status >= 200 && status < 300,
      status,
      json: async () => body || ({
        model: 'deepseek-flash',
        choices: [{ message: { content: 'Análisis de inventario procesado.' }, finish_reason: 'stop' }],
        usage: {
          prompt_tokens: promptTokens,
          completion_tokens: completionTokens,
          total_tokens: promptTokens + completionTokens
        }
      })
    });
  }

  test('24. Usuario sin presupuestos configurados conserva el comportamiento anterior sin restricciones ni bloqueos', async () => {
    enableProvider();
    global.fetch = jest.fn(mockProviderUsage({ promptTokens: 400, completionTokens: 100 }));

    const res = await request(app)
      .post('/api/v1/ai/chat')
      .set('Authorization', `Bearer ${purchasingToken}`)
      .send({ message: 'Resume el stock disponible sin límites previos.' });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.origin).toBe('provider');
    expect(res.body.data.tokensUsed).toBe(500);
  });

  test('1, 2, 3 y 4. Presupuesto empresa, rol y usuario respetan precedencia más restrictiva y excepciones nunca superan tope empresa', async () => {
    // Clean budgets before scenario
    await models.AiUsageBudget.destroy({ where: { business_id: adminBusinessId } });
    await models.AiUsageLog.destroy({ where: { business_id: adminBusinessId } });

    // Company cap: 3000 monthly tokens (strict block)
    const compRes = await request(app)
      .post('/api/v1/ai/budgets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        scopeType: 'company',
        monthlyTokenLimit: 3000,
        enforcementMode: 'block',
        warningThresholds: [50, 75, 90, 100],
        reason: 'Tope mensual empresarial'
      });
    expect(compRes.statusCode).toBe(201);

    // Role default: operator = 2000 tokens
    const roleOpRes = await request(app)
      .post('/api/v1/ai/budgets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        scopeType: 'role',
        scopeId: 'operator',
        monthlyTokenLimit: 2000,
        enforcementMode: 'block'
      });
    expect(roleOpRes.statusCode).toBe(201);

    // Purchasing gets higher role budget (5000), STILL bounded by company (3000)!
    await request(app)
      .post('/api/v1/ai/budgets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        scopeType: 'role',
        scopeId: 'purchasing',
        monthlyTokenLimit: 5000,
        enforcementMode: 'block'
      });

    // Documented exception on operator: 4000 tokens overrides role (2000), but effective cap MUST stay <= 3000 (company cap)!
    await request(app)
      .post('/api/v1/ai/budgets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        scopeType: 'user',
        scopeId: String(operatorUserId),
        monthlyTokenLimit: 4000,
        isException: true,
        exceptionNote: 'Excepción inventario anual',
        enforcementMode: 'block'
      });

    const myOp = await request(app)
      .get('/api/v1/ai/budgets/me')
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(myOp.statusCode).toBe(200);
    // Strictest between company (3000) and exception user (4000) = 3000 (role 2000 overridden by documented exception)
    expect(myOp.body.data.limits.monthlyTokenLimit).toBe(3000);

    // Remove exception -> role (2000) < company (3000), so effective limit drops to 2000!
    await models.AiUsageBudget.update(
      { is_exception: false, monthly_token_limit: 2500 },
      { where: { business_id: adminBusinessId, scope_type: 'user', scope_id: String(operatorUserId) } }
    );
    const myOpStrict = await request(app)
      .get('/api/v1/ai/budgets/me')
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(myOpStrict.body.data.limits.monthlyTokenLimit).toBe(2000);
  });

  test('5, 6, 8, 21 y 22. Umbrales configurables (50/75/90/100), cero alertas duplicadas, modo monitor_only nunca bloquea, SSE y lectura', async () => {
    await models.AiUsageBudget.destroy({ where: { business_id: adminBusinessId } });
    await models.AiUsageLog.destroy({ where: { business_id: adminBusinessId } });
    await models.AiUsageAlert.destroy({ where: { business_id: adminBusinessId } });
    await models.AiUsageReservation.destroy({ where: { business_id: adminBusinessId } });

    const sseEvents = [];
    const unsubscribe = subscribeTenantUsage(adminBusinessId, (ev) => sseEvents.push(ev));

    // User daily budget: 1000 tokens in monitor_only mode
    await request(app)
      .post('/api/v1/ai/budgets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        scopeType: 'user',
        scopeId: String(operatorUserId),
        dailyTokenLimit: 1000,
        monthlyTokenLimit: 1000,
        warningThresholds: [50, 75, 90, 100],
        enforcementMode: 'monitor_only'
      });

    enableProvider();
    // Call 1: 600 tokens (60%) -> crosses 50%
    global.fetch = jest.fn(mockProviderUsage({ promptTokens: 400, completionTokens: 200 }));
    await invokeModel({
      businessId: adminBusinessId,
      systemPrompt: 'Sys',
      userPrompt: 'Consulta 1',
      fallbackText: 'FB',
      maxTokensOverride: 200,
      usageContext: { userId: operatorUserId, roleCode: 'operator', feature: 'assistant_chat' }
    });

    // Call 2: +200 tokens (total 800 = 80%) -> crosses 75% (MUST NOT duplicate 50%!)
    global.fetch = jest.fn(mockProviderUsage({ promptTokens: 150, completionTokens: 50 }));
    await invokeModel({
      businessId: adminBusinessId,
      systemPrompt: 'Sys',
      userPrompt: 'Consulta 2',
      fallbackText: 'FB',
      maxTokensOverride: 100,
      usageContext: { userId: operatorUserId, roleCode: 'operator', feature: 'assistant_chat' }
    });

    // Call 3: +300 tokens (total 1100 = 110%) -> crosses 90% and 100%, ALLOWED because monitor_only NEVER blocks!
    global.fetch = jest.fn(mockProviderUsage({ promptTokens: 200, completionTokens: 100 }));
    const r3 = await invokeModel({
      businessId: adminBusinessId,
      systemPrompt: 'Sys',
      userPrompt: 'Consulta 3 monitor',
      fallbackText: 'FB',
      maxTokensOverride: 100,
      usageContext: { userId: operatorUserId, roleCode: 'operator', feature: 'assistant_chat' }
    });
    unsubscribe();

    expect(r3.origin).toBe('provider');

    const opAlerts = await request(app)
      .get('/api/v1/ai/alerts')
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(opAlerts.statusCode).toBe(200);
    // Notice daily AND monthly thresholds could fire per threshold -> each (periodType, threshold) fires ONCE (no duplicates on repeat calls)
    const dailyThresholds = opAlerts.body.data.filter(a => a.periodType === 'daily').map(a => a.threshold).sort((a, b) => a - b);
    expect(dailyThresholds).toEqual([50, 75, 90, 100]);

    // SSE received budget_alert and budget_updated events
    expect(sseEvents.some(e => e.eventType === 'budget_alert')).toBe(true);
    expect(sseEvents.some(e => e.eventType === 'budget_updated')).toBe(true);

    // Mark alert as read
    const firstAlertId = opAlerts.body.data[0].id;
    const readRes = await request(app)
      .patch(`/api/v1/ai/alerts/${firstAlertId}/read`)
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(readRes.statusCode).toBe(200);
    expect(readRes.body.data.readAt).not.toBeNull();
  });

  test('7, 9, 10, 11, 12 y 20. Bloqueo al 100%, inventario sigue operativo, flujo de solicitud/aprobación/rechazo y vencimiento temporal', async () => {
    await models.AiUsageBudget.destroy({ where: { business_id: adminBusinessId } });
    await models.AiUsageLog.destroy({ where: { business_id: adminBusinessId } });
    await models.AiUsageAlert.destroy({ where: { business_id: adminBusinessId } });
    await models.AiUsageReservation.destroy({ where: { business_id: adminBusinessId } });
    await models.AiBudgetRequest.destroy({ where: { business_id: adminBusinessId } });

    // Strict block_with_approval limit of 4000 tokens for operator
    await request(app)
      .post('/api/v1/ai/budgets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        scopeType: 'user',
        scopeId: String(operatorUserId),
        dailyTokenLimit: 4000,
        monthlyTokenLimit: 4000,
        enforcementMode: 'block_with_approval'
      });

    enableProvider();
    // 1 call consuming 3200 real tokens (conservative pre-check ~2800 <= 4000 allowed, reconciles to 3200)
    global.fetch = jest.fn(mockProviderUsage({ promptTokens: 2800, completionTokens: 400 }));
    const okCall1 = await request(app)
      .post('/api/v1/ai/chat')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ message: 'Consulta inicial dentro del presupuesto.' });
    expect(okCall1.statusCode).toBe(200);

    // 2nd call MUST be blocked with 429 and natural Spanish explanation!
    global.fetch = jest.fn(mockProviderUsage({ promptTokens: 200, completionTokens: 50 }));
    const blockedRes = await request(app)
      .post('/api/v1/ai/chat')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ message: 'Consulta bloqueada.' });
    expect(blockedRes.statusCode).toBe(429);
    expect(blockedRes.body.code).toBe('AI_BUDGET_APPROVAL_REQUIRED');
    expect(blockedRes.body.message).toMatch(/autorización administrativa|límite/i);

    // Normal inventory operations MUST still work 100% while AI is blocked!
    const prodRes = await request(app)
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(prodRes.statusCode).toBe(200);

    // User submits extension request
    const reqCreate = await request(app)
      .post('/api/v1/ai/budget-requests')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        requestType: 'temporary_extension',
        requestedTokens: 3000,
        reason: 'Necesito completar revisión de existencias críticas.'
      });
    expect(reqCreate.statusCode).toBe(201);
    const reqId = reqCreate.body.data.id;

    // Non-admin CANNOT approve
    const mgrApprove = await request(app)
      .post(`/api/v1/ai/budget-requests/${reqId}/approve`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ grantedTokens: 3000 });
    expect(mgrApprove.statusCode).toBe(403);

    // Admin approves temporary extension (+3000 tokens valid until tomorrow -> total cap 7000)
    const futureExpiry = new Date(Date.now() + 86400000).toISOString();
    const approveRes = await request(app)
      .post(`/api/v1/ai/budget-requests/${reqId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        requestType: 'temporary_extension',
        grantedTokens: 3000,
        expiresAt: futureExpiry,
        reviewNotes: 'Aprobado para cierre de turno'
      });
    expect(approveRes.statusCode).toBe(200);

    // Access is restored WITHOUT deleting historical AiUsageLog!
    const histLogsCount = await models.AiUsageLog.count({ where: { business_id: adminBusinessId, user_id: operatorUserId } });
    expect(histLogsCount).toBe(1);

    global.fetch = jest.fn(mockProviderUsage({ promptTokens: 250, completionTokens: 50 }));
    const unlockedRes = await request(app)
      .post('/api/v1/ai/chat')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ message: 'Consulta tras aprobación administrativa.' });
    expect(unlockedRes.statusCode).toBe(200);

    // Simulate expiration of temporary extension -> user is blocked again!
    await models.AiBudgetRequest.update(
      { expires_at: new Date(Date.now() - 60000) },
      { where: { id: reqId } }
    );
    const expiredBlockRes = await request(app)
      .post('/api/v1/ai/chat')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ message: 'Consulta tras vencimiento.' });
    expect(expiredBlockRes.statusCode).toBe(429);

    // Rejection flow
    const req2 = await request(app)
      .post('/api/v1/ai/budget-requests')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ requestType: 'temporary_extension', requestedTokens: 10000, reason: 'Segunda solicitud para rechazo' });
    expect(req2.statusCode).toBe(201);
    const rejectRes = await request(app)
      .post(`/api/v1/ai/budget-requests/${req2.body.data.id}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reviewNotes: 'Presupuesto agotado por este mes' });
    expect(rejectRes.statusCode).toBe(200);
    expect(rejectRes.body.data.status).toBe('rejected');
  });

  test('13, 14, 15, 16 y 23. Concurrencia simultánea, liberación en fallos, conciliación exacta, reintentos sin duplicar y balances exactos', async () => {
    await models.AiUsageBudget.destroy({ where: { business_id: adminBusinessId } });
    await models.AiUsageLog.destroy({ where: { business_id: adminBusinessId } });
    await models.AiUsageReservation.destroy({ where: { business_id: adminBusinessId } });

    // Tight limit: 2000 tokens daily, conservative pre-call estimate ~860 per request -> at most 2 concurrent calls allowed!
    await request(app)
      .post('/api/v1/ai/budgets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        scopeType: 'user',
        scopeId: String(purchasingUserId),
        dailyTokenLimit: 2000,
        enforcementMode: 'block'
      });

    enableProvider();
    global.fetch = jest.fn(mockProviderUsage({ promptTokens: 450, completionTokens: 150 }));

    // Launch 4 simultaneous calls competing for 2000-token budget
    const concurrentCalls = [1, 2, 3, 4].map((idx) =>
      invokeModel({
        businessId: adminBusinessId,
        systemPrompt: 'Sys',
        userPrompt: `Concurrente ${idx}`,
        fallbackText: 'FB',
        maxTokensOverride: 800,
        usageContext: { userId: purchasingUserId, roleCode: 'purchasing', feature: 'assistant_chat' }
      }).then(
        res => ({ ok: true, res }),
        err => ({ ok: false, code: err.code })
      )
    );

    const outcomes = await Promise.all(concurrentCalls);
    const succeeded = outcomes.filter(o => o.ok);
    const blocked = outcomes.filter(o => !o.ok);

    expect(succeeded.length).toBeLessThanOrEqual(2);
    expect(blocked.length).toBeGreaterThanOrEqual(2);
    for (const b of blocked) {
      expect(b.code).toBe('AI_BUDGET_EXCEEDED');
    }

    const logs = await models.AiUsageLog.findAll({ where: { business_id: adminBusinessId, user_id: purchasingUserId } });
    const confirmedSum = logs.reduce((s, r) => s + Number(r.total_tokens || 0), 0);
    expect(confirmedSum).toBeLessThanOrEqual(2000);
    expect(confirmedSum).toBe(succeeded.length * 600);

    // Reconciliation replaced reserved ~860 with exact 600
    const reservations = await models.AiUsageReservation.findAll({ where: { business_id: adminBusinessId, user_id: purchasingUserId } });
    for (const r of reservations) {
      expect(r.reservation_status).toBe('reconciled');
      expect(r.actual_tokens).toBe(600);
    }

    // Failed call releases reservation; retry on 503 reconciles cleanly without duplicating tokens
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503, json: async () => ({ error: { message: 'Busy' } }) })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          model: 'deepseek-flash',
          choices: [{ message: { content: 'Recuperado' }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 180, completion_tokens: 70, total_tokens: 250 }
        })
      });

    const retryOut = await invokeModel({
      businessId: adminBusinessId,
      systemPrompt: 'Sys',
      userPrompt: 'Prueba retry 503',
      fallbackText: 'FB',
      maxTokensOverride: 200,
      usageContext: { userId: purchasingUserId, roleCode: 'purchasing', feature: 'assistant_chat' }
    });
    expect(retryOut.origin).toBe('provider');
    expect(retryOut.tokensUsed).toBe(250);

    const allResAfterRetry = await models.AiUsageReservation.findAll({
      where: { business_id: adminBusinessId, user_id: purchasingUserId },
      order: [['id', 'ASC']]
    });
    const lastTwo = allResAfterRetry.slice(-2);
    expect(lastTwo[0].reservation_status).toBe('released');
    expect(lastTwo[0].actual_tokens).toBe(0);
    expect(lastTwo[1].reservation_status).toBe('reconciled');
    expect(lastTwo[1].actual_tokens).toBe(250);
  });

  test('17, 18 y 19. Renovación por cambio de período conserva historial, aislamiento multiempresa y protección RBAC estricta', async () => {
    // Rollover test: simulate previous day's log and verify today's usage starts at 0 while preserving old log & change logs
    await models.AiUsageBudget.destroy({ where: { business_id: adminBusinessId } });
    await models.AiUsageLog.destroy({ where: { business_id: adminBusinessId } });

    const budgetRes = await request(app)
      .post('/api/v1/ai/budgets')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        scopeType: 'user',
        scopeId: String(operatorUserId),
        dailyTokenLimit: 1000,
        enforcementMode: 'block',
        reason: 'Prueba renovación de período'
      });
    const budgetId = budgetRes.body.data.id;

    // Insert confirmed usage from 2 days ago (bypass Sequelize auto-createdAt via raw SQL update)
    const twoDaysAgo = new Date(Date.now() - 2 * 86400000);
    const oldLog = await models.AiUsageLog.create({
      business_id: adminBusinessId,
      user_id: operatorUserId,
      request_id: `hist-rollover-${Date.now()}`,
      parent_request_id: 'hist-parent',
      feature: 'assistant_chat',
      execution_type: 'orchestrated',
      provider: 'deepseek',
      model: 'deepseek-flash',
      input_tokens: 900,
      output_tokens: 100,
      total_tokens: 1000,
      pricing_status: 'configured',
      usage_source: 'provider_reported',
      status: 'completed',
      started_at: twoDaysAgo,
      completed_at: twoDaysAgo
    });
    await models.sequelize.query(
      'UPDATE ai_usage_logs SET created_at = ? WHERE id = ?',
      { replacements: [twoDaysAgo.toISOString().slice(0, 19).replace('T', ' '), oldLog.id] }
    );

    const myToday = await request(app)
      .get('/api/v1/ai/budgets/me')
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(myToday.statusCode).toBe(200);
    // Today starts fresh at 0 even though 2-days-ago usage was 1000 (history intact!)
    expect(myToday.body.data.consumption.todayTokens).toBe(0);
    expect(myToday.body.data.limits.remainingDailyTokens).toBe(1000);
    const totalLogsPreserved = await models.AiUsageLog.count({ where: { business_id: adminBusinessId, user_id: operatorUserId } });
    expect(totalLogsPreserved).toBe(1);

    // Tenant 2 isolation
    const crossPatch = await request(app)
      .patch(`/api/v1/ai/budgets/${budgetId}`)
      .set('Authorization', `Bearer ${tenant2Token}`)
      .send({ dailyTokenLimit: 999999 });
    expect(crossPatch.statusCode).toBe(404);

    const crossHistory = await request(app)
      .get(`/api/v1/ai/budgets/${budgetId}/history`)
      .set('Authorization', `Bearer ${tenant2Token}`);
    expect(crossHistory.statusCode).toBe(404);

    // RBAC: operator cannot self-elevate budget or view other users' budgets
    const opSelfElevate = await request(app)
      .post('/api/v1/ai/budgets')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ scopeType: 'user', scopeId: String(operatorUserId), dailyTokenLimit: 999999 });
    expect(opSelfElevate.statusCode).toBe(403);

    const opPatchOwn = await request(app)
      .patch(`/api/v1/ai/budgets/${budgetId}`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ dailyTokenLimit: 999999 });
    expect(opPatchOwn.statusCode).toBe(403);

    const opUsersList = await request(app)
      .get('/api/v1/ai/budgets/users')
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(opUsersList.statusCode).toBe(403);

    // Budget audit change history recorded admin actor & reason
    const histRes = await request(app)
      .get(`/api/v1/ai/budgets/${budgetId}/history`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(histRes.statusCode).toBe(200);
    expect(histRes.body.data.length).toBeGreaterThanOrEqual(1);
    expect(histRes.body.data[0].reason).toBe('Prueba renovación de período');

    // Also test usage_unavailable under strict block policy creates conservative hold
    enableProvider();
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        model: 'deepseek-flash',
        choices: [{ message: { content: 'Sin usage.' }, finish_reason: 'stop' }]
      })
    });
    const unavailRes = await invokeModel({
      businessId: adminBusinessId,
      systemPrompt: 'Sys',
      userPrompt: 'Sin usage estricto',
      fallbackText: 'FB',
      maxTokensOverride: 200,
      usageContext: { userId: operatorUserId, roleCode: 'operator', feature: 'assistant_chat' }
    });
    const consRow = await models.AiUsageReservation.findOne({ where: { request_id: unavailRes.requestId } });
    expect(consRow.reservation_status).toBe('reconciled_conservative');
    expect(consRow.conservative_tokens).toBeGreaterThan(0);

    // Suppress unused helper warning cleanly
    expect(typeof aiBudgetService.cleanupExpiredReservations).toBe('function');
    expect(adminUserId).toBeGreaterThan(0);
  });
});
