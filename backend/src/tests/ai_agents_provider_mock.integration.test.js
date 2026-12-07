const mockInvokeModel = jest.fn();

jest.mock('../services/agents/aiProviderAdapter', () => {
  const actual = jest.requireActual('../services/agents/aiProviderAdapter');
  return {
    ...actual,
    invokeModel: (...args) => mockInvokeModel(...args)
  };
});

const models = require('../models');
const agentService = require('../services/agents/agentService');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');

const ALL_AGENT_CODES = ['AG-01', 'AG-02', 'AG-03', 'AG-04', 'AG-05', 'AG-06', 'AG-07', 'AG-08'];

const EXPECTED_FALLBACK_PATTERNS = {
  'AG-01': /Resumen operativo/i,
  'AG-02': /rotaci[oó]n y cobertura/i,
  'AG-03': /reposici[oó]n inteligente/i,
  'AG-04': /Clasificador de Productos/i,
  'AG-05': /Comparativa de proveedores/i,
  'AG-06': /Detector de anomal[ií]as/i,
  'AG-07': /Analista de Bodega Inteligente/i,
  'AG-08': /Gobernanza y Protecci[oó]n de Datos/i
};

describe('Agentes de IA (AG-01..AG-08) — mock de proveedor invokeModel y respaldo determinista', () => {

  test('la columna ai_agent_runs.status admite el estado de respaldo más largo', () => {
    const FALLBACK_STATUSES = [
      'fallback_auth_error',
      'fallback_concurrency_limit',
      'fallback_invalid_request',
      'fallback_provider_unavailable',
      'fallback_quota_exceeded',
      'fallback_rate_limited',
      'fallback_unconfigured',
      'demo_rules_disabled'
    ];
    const maxLength = models.AiAgentRun.rawAttributes.status.type.options.length;
    for (const status of FALLBACK_STATUSES) {
      expect(status.length).toBeLessThanOrEqual(maxLength);
    }
  });

  let businessId;
  let adminUser;

  beforeAll(async () => {
    await resetAndSeedTestDatabase();
    const adminDb = await models.User.findOne({ where: { email: 'admin@stockpilot.com' } });
    const membership = await models.BusinessUserRole.findOne({
      where: { user_id: adminDb.id, status: 'active' }
    });
    businessId = membership.business_id;
    adminUser = {
      id: adminDb.id,
      email: adminDb.email,
      fullName: adminDb.full_name,
      role: 'admin',
      businessId
    };
  });

  beforeEach(() => {
    mockInvokeModel.mockReset();
  });

  afterAll(async () => {
    await models.sequelize.close();
  });

  test.each(ALL_AGENT_CODES)(
    '%s invoca invokeModel, entrega respuesta del proveedor simulado y registra en AiAgentRun',
    async (code) => {
      mockInvokeModel.mockImplementationOnce(async ({ systemPrompt, userPrompt, fallbackText }) => {
        expect(systemPrompt).toContain(code);
        expect(userPrompt).toContain('<untrusted_user_query>');
        expect(userPrompt).toContain('<untrusted_tenant_data>');
        expect(typeof fallbackText).toBe('string');
        expect(fallbackText.length).toBeGreaterThan(20);

        return {
          origin: 'provider',
          aiEnabled: true,
          generativeConfigured: true,
          provider: 'deepseek',
          model: 'deepseek-flash',
          resolvedModel: 'deepseek-flash',
          content: `- Diagnóstico simulado de proveedor para ${code} sobre datos del tenant.`,
          usedExternalLlm: true,
          tokensUsed: 128,
          promptTokens: 84,
          completionTokens: 44,
          latencyMs: 145,
          attempts: 1,
          status: 'completed',
          providerErrorCode: null,
          limitation: 'Respuesta generada por deepseek (deepseek-flash); sujeta a verificación humana.'
        };
      });

      const result = await agentService.runAgent(
        businessId,
        adminUser,
        code,
        `Consulta de prueba controlada para ${code}`
      );

      expect(mockInvokeModel).toHaveBeenCalledTimes(1);
      expect(result.agentCode).toBe(code);
      expect(result.origin).toBe('provider');
      expect(result.usedExternalLlm).toBe(true);
      expect(result.status).toBe('completed');
      expect(result.tokensUsed).toBe(128);
      expect(result.response).toContain(`Diagnóstico simulado de proveedor para ${code}`);

      const runRow = await models.AiAgentRun.findByPk(result.runId);
      expect(runRow).not.toBeNull();
      expect(runRow.business_id).toBe(businessId);
      expect(runRow.user_id).toBe(adminUser.id);
      expect(runRow.agent_code).toBe(code);
      expect(runRow.provider).toBe('deepseek');
      expect(runRow.model).toBe('deepseek-flash');
      expect(runRow.status).toBe('completed');
      expect(runRow.tokens_used).toBe(128);
    }
  );

  test.each(ALL_AGENT_CODES)(
    '%s aplica regla determinista de respaldo y registra en AiAgentRun cuando el proveedor falla',
    async (code) => {
      mockInvokeModel.mockImplementationOnce(async ({ fallbackText }) => ({
        origin: 'rules_engine',
        aiEnabled: true,
        generativeConfigured: true,
        provider: 'deepseek_fallback',
        model: 'deepseek-flash',
        resolvedModel: null,
        content: fallbackText,
        usedExternalLlm: false,
        tokensUsed: null,
        promptTokens: null,
        completionTokens: null,
        latencyMs: 310,
        attempts: 2,
        status: 'fallback_provider_unavailable',
        providerErrorCode: 'PROVIDER_SERVER_ERROR',
        limitation: 'El proveedor IA no está disponible temporalmente (HTTP 503). Se muestra análisis determinista verificable.'
      }));

      const result = await agentService.runAgent(
        businessId,
        adminUser,
        code,
        `Prueba de respaldo determinista para ${code}`
      );

      expect(mockInvokeModel).toHaveBeenCalledTimes(1);
      expect(result.agentCode).toBe(code);
      expect(result.origin).toBe('rules_engine');
      expect(result.usedExternalLlm).toBe(false);
      expect(result.status).toBe('fallback_provider_unavailable');
      expect(result.provider).toBe('deepseek_fallback');
      expect(result.providerErrorCode).toBe('PROVIDER_SERVER_ERROR');
      expect(result.response).toMatch(EXPECTED_FALLBACK_PATTERNS[code]);

      const runRow = await models.AiAgentRun.findByPk(result.runId);
      expect(runRow).not.toBeNull();
      expect(runRow.agent_code).toBe(code);
      expect(runRow.provider).toBe('deepseek_fallback');
      expect(runRow.status).toBe('fallback_provider_unavailable');
      expect(runRow.tokens_used).toBeNull();
    }
  );

  test('AG-01 incluye categorías, productos, ubicaciones, proveedores, alertas y movimientos en el contexto enviado al LLM', async () => {
    mockInvokeModel.mockResolvedValueOnce({
      origin: 'provider',
      aiEnabled: true,
      generativeConfigured: true,
      provider: 'deepseek',
      model: 'deepseek-flash',
      resolvedModel: 'deepseek-flash',
      content: 'Respuesta con desglose por categoría verificado.',
      usedExternalLlm: true,
      tokensUsed: 90,
      promptTokens: 60,
      completionTokens: 30,
      latencyMs: 120,
      attempts: 1,
      status: 'completed',
      providerErrorCode: null,
      limitation: null
    });

    const result = await agentService.runAgent(
      businessId,
      adminUser,
      'AG-01',
      '¿Cuántos productos hay por categoría y en qué bodegas están?'
    );

    expect(Array.isArray(result.output.metrics.categories)).toBe(true);
    expect(result.output.metrics.categories.length).toBeGreaterThan(0);
    expect(Array.isArray(result.output.metrics.products)).toBe(true);
    expect(result.output.metrics.products.length).toBeGreaterThan(0);
    expect(result.output.metrics.products[0]).toHaveProperty('category');
    expect(Array.isArray(result.output.metrics.locations)).toBe(true);
    expect(Array.isArray(result.output.metrics.suppliers)).toBe(true);
    expect(Array.isArray(result.output.metrics.activeAlertsList)).toBe(true);
    expect(Array.isArray(result.output.metrics.recentMovements)).toBe(true);

    const llmCall = mockInvokeModel.mock.calls[0][0];
    expect(llmCall.userPrompt).toContain('"categories"');
    expect(llmCall.userPrompt).toContain('"products"');
    expect(llmCall.userPrompt).toContain('"locations"');
  });
});
