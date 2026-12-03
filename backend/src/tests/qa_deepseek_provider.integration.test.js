const request = require('supertest');
const createApp = require('../app');
const models = require('../models');
const { invokeModel, redactPII, buildChatCompletionsUrl } = require('../services/agents/aiProviderAdapter');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');

describe('QA v1.2 — DeepSeek Provider Adapter: Protocol, Errors (401/402/429/5xx), Dedup & Concurrency', () => {
  const app = createApp();
  let adminToken;

  const withDeepSeekEnv = async (overrides, fn) => {
    const keys = ['AI_ENABLED', 'AI_PROVIDER', 'AI_MODEL', 'AI_API_KEY', 'AI_BASE_URL', 'AI_TIMEOUT_MS', 'AI_MAX_TOKENS', 'AI_MAX_CONCURRENT'];
    const backup = {};
    for (const k of keys) backup[k] = process.env[k];
    try {
      Object.assign(process.env, overrides);
      return await fn();
    } finally {
      for (const k of keys) {
        if (backup[k] === undefined) delete process.env[k];
        else process.env[k] = backup[k];
      }
    }
  };

  beforeAll(async () => {
    await resetAndSeedTestDatabase();
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@stockpilot.com', password: 'Admin123!' });
    expect(res.statusCode).toBe(200);
    adminToken = res.body.data.token;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await models.sequelize.close();
  });

  test('exposes non-secret /api/v1/agents/status without leaking AI_API_KEY and builds official endpoint URL', async () => {
    expect(buildChatCompletionsUrl('https://api.deepseek.com')).toBe('https://api.deepseek.com/chat/completions');
    expect(buildChatCompletionsUrl('https://api.deepseek.com/v1/')).toBe('https://api.deepseek.com/v1/chat/completions');

    await withDeepSeekEnv(
      {
        AI_ENABLED: 'true',
        AI_PROVIDER: 'deepseek',
        AI_MODEL: 'deepseek-flash',
        AI_API_KEY: 'sk-test-never-expose-this-secret-value',
        AI_BASE_URL: 'https://api.deepseek.com'
      },
      async () => {
        const res = await request(app)
          .get('/api/v1/agents/status')
          .set('Authorization', `Bearer ${adminToken}`);
        expect(res.statusCode).toBe(200);
        expect(res.body.data.aiEnabled).toBe(true);
        expect(res.body.data.generativeConfigured).toBe(true);
        expect(res.body.data.provider).toBe('deepseek');
        expect(res.body.data.model).toBe('deepseek-flash');
        expect(res.body.data.executionMode).toBe('provider');
        expect(JSON.stringify(res.body)).not.toContain('sk-test-never-expose');
      }
    );
  });

  test('handles successful DeepSeek chat completion with origin=provider, token usage and DB persistence', async () => {
    await withDeepSeekEnv(
      {
        AI_ENABLED: 'true',
        AI_PROVIDER: 'deepseek',
        AI_MODEL: 'deepseek-flash',
        AI_API_KEY: 'sk-test-valid-mock-key-123456',
        AI_BASE_URL: 'https://api.deepseek.com',
        AI_MAX_TOKENS: '500'
      },
      async () => {
        const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({
            model: 'deepseek-flash',
            choices: [{ message: { content: 'Resumen verificado de inventario con 8 referencias activas.' } }],
            usage: { prompt_tokens: 140, completion_tokens: 35, total_tokens: 175 }
          })
        });

        const res = await request(app)
          .post('/api/v1/agents/AG-01/run')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ prompt: 'Resume existencias del inventario' });

        expect(res.statusCode).toBe(200);
        expect(fetchSpy).toHaveBeenCalledTimes(1);
        const [url, init] = fetchSpy.mock.calls[0];
        expect(url).toBe('https://api.deepseek.com/chat/completions');
        expect(init.headers.Authorization).toBe('Bearer sk-test-valid-mock-key-123456');

        expect(res.body.data.origin).toBe('provider');
        expect(res.body.data.usedExternalLlm).toBe(true);
        expect(res.body.data.provider).toBe('deepseek');
        expect(res.body.data.model).toBe('deepseek-flash');
        expect(res.body.data.tokensUsed).toBe(175);
        expect(res.body.data.promptTokens).toBe(140);
        expect(res.body.data.completionTokens).toBe(35);
        expect(res.body.data.status).toBe('completed');

        const runsRes = await request(app)
          .get('/api/v1/agents/runs?agentCode=AG-01')
          .set('Authorization', `Bearer ${adminToken}`);
        expect(runsRes.body.data[0].origin).toBe('provider');
        expect(runsRes.body.data[0].tokensUsed).toBe(175);
      }
    );
  });

  test('classifies 401/402 without retrying and retries 429/503/timeout at most once before safe fallback', async () => {
    await withDeepSeekEnv(
      {
        AI_ENABLED: 'true',
        AI_PROVIDER: 'deepseek',
        AI_MODEL: 'deepseek-flash',
        AI_API_KEY: 'sk-test-mock-key-987654',
        AI_BASE_URL: 'https://api.deepseek.com'
      },
      async () => {
        // 401 Auth error -> NO retry (1 attempt)
        const spy401 = jest.spyOn(global, 'fetch').mockResolvedValue({
          ok: false,
          status: 401,
          json: async () => ({ error: { message: 'Authentication Fails' } })
        });
        const r401 = await invokeModel({ businessId: 1, systemPrompt: 's', userPrompt: 'u401', fallbackText: 'FB' });
        expect(spy401).toHaveBeenCalledTimes(1);
        expect(r401.origin).toBe('rules_engine');
        expect(r401.status).toBe('fallback_auth_error');
        expect(r401.providerErrorCode).toBe('PROVIDER_AUTH_ERROR');
        spy401.mockRestore();

        // 402 Quota exceeded -> NO retry (1 attempt)
        const spy402 = jest.spyOn(global, 'fetch').mockResolvedValue({
          ok: false,
          status: 402,
          json: async () => ({ error: { message: 'Insufficient Balance' } })
        });
        const r402 = await invokeModel({ businessId: 1, systemPrompt: 's', userPrompt: 'u402', fallbackText: 'FB' });
        expect(spy402).toHaveBeenCalledTimes(1);
        expect(r402.origin).toBe('rules_engine');
        expect(r402.status).toBe('fallback_quota_exceeded');
        expect(r402.providerErrorCode).toBe('PROVIDER_QUOTA_EXCEEDED');
        spy402.mockRestore();

        // 429 Rate limited -> bounded 1 retry (2 attempts total)
        const spy429 = jest.spyOn(global, 'fetch').mockResolvedValue({
          ok: false,
          status: 429,
          json: async () => ({ error: { message: 'Rate limit reached' } })
        });
        const r429 = await invokeModel({ businessId: 1, systemPrompt: 's', userPrompt: 'u429', fallbackText: 'FB' });
        expect(spy429).toHaveBeenCalledTimes(2);
        expect(r429.origin).toBe('rules_engine');
        expect(r429.status).toBe('fallback_rate_limited');
        spy429.mockRestore();

        // 503 Server error -> bounded 1 retry (2 attempts total)
        const spy503 = jest.spyOn(global, 'fetch').mockResolvedValue({
          ok: false,
          status: 503,
          json: async () => ({ error: { message: 'Service overloaded' } })
        });
        const r503 = await invokeModel({ businessId: 1, systemPrompt: 's', userPrompt: 'u503', fallbackText: 'FB' });
        expect(spy503).toHaveBeenCalledTimes(2);
        expect(r503.origin).toBe('rules_engine');
        expect(r503.status).toBe('fallback_provider_unavailable');
        spy503.mockRestore();

        // Timeout AbortError -> bounded 1 retry (2 attempts total)
        const abortErr = new Error('The operation was aborted');
        abortErr.name = 'AbortError';
        const spyTimeout = jest.spyOn(global, 'fetch').mockRejectedValue(abortErr);
        const rTimeout = await invokeModel({ businessId: 1, systemPrompt: 's', userPrompt: 'uTimeout', fallbackText: 'FB' });
        expect(spyTimeout).toHaveBeenCalledTimes(2);
        expect(rTimeout.origin).toBe('rules_engine');
        expect(rTimeout.status).toBe('fallback_timeout');
        spyTimeout.mockRestore();
      }
    );
  });

  test('deduplicates identical concurrent requests, enforces concurrency cap and redacts secrets', async () => {
    expect(redactPII('Key sk-abcdef1234567890 Bearer eyJhbGciOiJIUzI1NiJ9')).toBe(
      'Key [API_KEY_REDACTED] Bearer [TOKEN_REDACTED]'
    );
    expect(redactPII('Corte 2026-12-03 tel +506 8888-1234 correo qa@stockpilot.cr')).toBe(
      'Corte 2026-12-03 tel [PHONE_REDACTED] correo [EMAIL_REDACTED]'
    );

    await withDeepSeekEnv(
      {
        AI_ENABLED: 'true',
        AI_PROVIDER: 'deepseek',
        AI_MODEL: 'deepseek-flash',
        AI_API_KEY: 'sk-test-concurrency-key-1234',
        AI_BASE_URL: 'https://api.deepseek.com',
        AI_MAX_CONCURRENT: '1'
      },
      async () => {
        let releaseFetch;
        const gate = new Promise(resolve => {
          releaseFetch = resolve;
        });

        const fetchSpy = jest.spyOn(global, 'fetch').mockImplementation(async () => {
          await gate;
          return {
            ok: true,
            status: 200,
            json: async () => ({
              model: 'deepseek-flash',
              choices: [{ message: { content: 'Respuesta única deduplicada' } }],
              usage: { prompt_tokens: 20, completion_tokens: 10, total_tokens: 30 }
            })
          };
        });

        // Two identical prompts + one distinct prompt while maxConcurrent=1
        const p1 = invokeModel({ businessId: 1, systemPrompt: 'sys', userPrompt: 'dup-prompt', fallbackText: 'FB' });
        const p2 = invokeModel({ businessId: 1, systemPrompt: 'sys', userPrompt: 'dup-prompt', fallbackText: 'FB' });
        const p3 = invokeModel({ businessId: 1, systemPrompt: 'sys', userPrompt: 'other-prompt', fallbackText: 'FB-CONC' });

        releaseFetch();
        const [res1, res2, res3] = await Promise.all([p1, p2, p3]);

        expect(fetchSpy).toHaveBeenCalledTimes(1);
        expect(res1.origin).toBe('provider');
        expect(res2.origin).toBe('provider');
        expect(res2.deduplicated).toBe(true);
        expect(res3.origin).toBe('rules_engine');
        expect(res3.status).toBe('fallback_concurrency_limit');
      }
    );
  });
});
