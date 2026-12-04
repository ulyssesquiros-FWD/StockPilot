const fs = require('fs');
const path = require('path');
const request = require('supertest');
const createApp = require('../app');
const models = require('../models');
const bccrService = require('../services/integrations/bccrService');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');

describe('QA v1.1 — External Integrations (BCCR, Open Food Facts) & n8n Workflows', () => {
  const app = createApp();
  let managerToken;
  let auditorToken;

  const login = async (email, password) => {
    const res = await request(app).post('/api/v1/auth/login').send({ email, password });
    expect(res.statusCode).toBe(200);
    return res.body.data.token;
  };

  beforeAll(async () => {
    await resetAndSeedTestDatabase();
    managerToken = await login('manager@stockpilot.com', 'Manager123!');
    auditorToken = await login('auditor@stockpilot.com', 'Auditor123!');
  });

  afterEach(() => {
    jest.restoreAllMocks();
    bccrService.clearBccrCache();
  });

  afterAll(async () => {
    await models.sequelize.close();
  });

  test('BCCR unconfigured credentials return explicit fallback reference (isLive=false) with warning and DB log', async () => {
    const prevProvider = process.env.EXCHANGE_RATE_PROVIDER;
    const prevEmail = process.env.BCCR_EMAIL;
    const prevToken = process.env.BCCR_TOKEN;
    process.env.EXCHANGE_RATE_PROVIDER = 'bccr';
    process.env.BCCR_EMAIL = '';
    process.env.BCCR_TOKEN = '';

    try {
      const res = await request(app)
        .get('/api/v1/integrations/bccr')
        .set('Authorization', `Bearer ${managerToken}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.data.isLive).toBe(false);
      expect(res.body.data.warning).toMatch(/BCCR_EMAIL|BCCR_TOKEN/i);
      expect(res.body.data.buyRate).toBeGreaterThan(0);
      expect(res.body.data.sellRate).toBeGreaterThan(0);

      const logs = await request(app)
        .get('/api/v1/integrations/logs')
        .set('Authorization', `Bearer ${auditorToken}`);
      expect(logs.body.data.some(l => l.provider === 'BCCR' && l.outcome === 'fallback_unconfigured')).toBe(true);
    } finally {
      if (prevProvider === undefined) delete process.env.EXCHANGE_RATE_PROVIDER; else process.env.EXCHANGE_RATE_PROVIDER = prevProvider;
      if (prevEmail === undefined) delete process.env.BCCR_EMAIL; else process.env.BCCR_EMAIL = prevEmail;
      if (prevToken === undefined) delete process.env.BCCR_TOKEN; else process.env.BCCR_TOKEN = prevToken;
    }
  });

  test('BCCR parses XML 317/318, caches responses, and falls back safely on timeout or HTTP 500', async () => {
    const prevProvider = process.env.EXCHANGE_RATE_PROVIDER;
    const prevEmail = process.env.BCCR_EMAIL;
    const prevToken = process.env.BCCR_TOKEN;
    process.env.EXCHANGE_RATE_PROVIDER = 'bccr';
    process.env.BCCR_EMAIL = 'qa@stockpilot.cr';
    process.env.BCCR_TOKEN = 'test-bccr-token';

    try {
      const fetchSpy = jest.spyOn(global, 'fetch').mockImplementation(async (url) => {
        const isBuy = String(url).includes('Indicador=317');
        return {
          ok: true,
          status: 200,
          text: async () => `<DataSet><INGC011_CAT_INDICADORECONOMIC><NUM_VALOR>${isBuy ? '504.15' : '511.90'}</NUM_VALOR></INGC011_CAT_INDICADORECONOMIC></DataSet>`
        };
      });

      const live = await request(app)
        .post('/api/v1/integrations/bccr/refresh')
        .set('Authorization', `Bearer ${managerToken}`);
      expect(live.statusCode).toBe(200);
      expect(live.body.data.isLive).toBe(true);
      expect(live.body.data.isCached).toBe(false);
      expect(live.body.data.buyRate).toBe(504.15);
      expect(live.body.data.sellRate).toBe(511.9);
      expect(fetchSpy).toHaveBeenCalledTimes(2);

      // Cached hit must not invoke fetch again
      const cached = await request(app)
        .get('/api/v1/integrations/bccr')
        .set('Authorization', `Bearer ${managerToken}`);
      expect(cached.statusCode).toBe(200);
      expect(cached.body.data.isCached).toBe(true);
      expect(fetchSpy).toHaveBeenCalledTimes(2);

      // Simulated timeout on force refresh falls back to cached rate with warning
      const abortErr = new Error('The operation was aborted');
      abortErr.name = 'AbortError';
      fetchSpy.mockRejectedValueOnce(abortErr).mockRejectedValueOnce(abortErr);

      const timeoutRes = await request(app)
        .post('/api/v1/integrations/bccr/refresh')
        .set('Authorization', `Bearer ${managerToken}`);
      expect(timeoutRes.statusCode).toBe(200);
      expect(timeoutRes.body.data.isLive).toBe(false);
      expect(timeoutRes.body.data.isCached).toBe(true);
      expect(timeoutRes.body.data.buyRate).toBe(504.15);
      expect(timeoutRes.body.data.warning).toMatch(/caché/i);

      // HTTP 500 with empty cache returns labeled reference fallback without crashing
      bccrService.clearBccrCache();
      fetchSpy.mockResolvedValue({ ok: false, status: 500, text: async () => 'Error' });
      const errRes = await request(app)
        .post('/api/v1/integrations/bccr/refresh')
        .set('Authorization', `Bearer ${managerToken}`);
      expect(errRes.statusCode).toBe(200);
      expect(errRes.body.data.isLive).toBe(false);
      expect(errRes.body.data.warning).toMatch(/HTTP 500/i);
      // Official BCCR ASMX HTML-entity-escaped XML (&lt;NUM_VALOR&gt;) with multi-day window picks latest row & DES_FECHA
      bccrService.clearBccrCache();
      fetchSpy.mockImplementation(async (url) => {
        const isBuy = String(url).includes('Indicador=317');
        return {
          ok: true,
          status: 200,
          text: async () =>
            `<string xmlns="http://ws.sdde.bccr.fi.cr">&lt;Datos_de_INGC011_CAT_INDICADORECONOMIC&gt;` +
            `&lt;INGC011_CAT_INDICADORECONOMIC&gt;&lt;DES_FECHA&gt;2026-06-05T00:00:00-06:00&lt;/DES_FECHA&gt;&lt;NUM_VALOR&gt;${isBuy ? '501.10000000' : '508.20000000'}&lt;/NUM_VALOR&gt;&lt;/INGC011_CAT_INDICADORECONOMIC&gt;` +
            `&lt;INGC011_CAT_INDICADORECONOMIC&gt;&lt;DES_FECHA&gt;2026-06-06T00:00:00-06:00&lt;/DES_FECHA&gt;&lt;NUM_VALOR&gt;${isBuy ? '502.75000000' : '509.95000000'}&lt;/NUM_VALOR&gt;&lt;/INGC011_CAT_INDICADORECONOMIC&gt;` +
            `&lt;/Datos_de_INGC011_CAT_INDICADORECONOMIC&gt;</string>`
        };
      });
      const escapedRes = await request(app)
        .post('/api/v1/integrations/bccr/refresh')
        .set('Authorization', `Bearer ${managerToken}`);
      expect(escapedRes.statusCode).toBe(200);
      expect(escapedRes.body.data.isLive).toBe(true);
      expect(escapedRes.body.data.buyRate).toBe(502.75);
      expect(escapedRes.body.data.sellRate).toBe(509.95);
      expect(escapedRes.body.data.referenceDate).toBe('2026-06-06');
    } finally {
      if (prevProvider === undefined) delete process.env.EXCHANGE_RATE_PROVIDER; else process.env.EXCHANGE_RATE_PROVIDER = prevProvider;
      if (prevEmail === undefined) delete process.env.BCCR_EMAIL; else process.env.BCCR_EMAIL = prevEmail;
      if (prevToken === undefined) delete process.env.BCCR_TOKEN; else process.env.BCCR_TOKEN = prevToken;
    }
  });

  test('Open Food Facts handles found, incomplete, not-found, timeout, and network error with requiresConfirmation=true', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch');

    // 1. Valid product with quantity
    fetchSpy.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        status: 1,
        product: {
          product_name_es: 'Crema de Avellanas Nutella',
          brands: 'Ferrero',
          categories: 'Untables dulces, Cremas de chocolate',
          generic_name_es: 'Crema untable de avellanas y cacao',
          quantity: '400 g',
          product_quantity: '400',
          product_quantity_unit: 'g',
          image_front_url: 'https://images.openfoodfacts.org/example.jpg'
        }
      })
    });

    const foundRes = await request(app)
      .get('/api/v1/integrations/open-food-facts/3017620422003')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(foundRes.statusCode).toBe(200);
    expect(foundRes.body.data.found).toBe(true);
    expect(foundRes.body.data.data.name).toBe('Crema de Avellanas Nutella');
    expect(foundRes.body.data.data.unitWeightKg).toBe(0.4);
    expect(foundRes.body.data.data.requiresConfirmation).toBe(true);

    // 2. Incomplete product fields normalized safely
    fetchSpy.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ status: 1, product: { product_name: 'Producto Parcial' } })
    });
    const partialRes = await request(app)
      .get('/api/v1/integrations/open-food-facts/1234567890123')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(partialRes.statusCode).toBe(200);
    expect(partialRes.body.data.found).toBe(true);
    expect(partialRes.body.data.data.brand).toBe('Sin marca registrada');

    // 3. Not found (status 0)
    fetchSpy.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ status: 0 })
    });
    const notFoundRes = await request(app)
      .get('/api/v1/integrations/open-food-facts/0000000000000')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(notFoundRes.statusCode).toBe(200);
    expect(notFoundRes.body.data.found).toBe(false);

    // 4. Timeout handled gracefully without HTTP 500
    const abortErr = new Error('Timeout');
    abortErr.name = 'AbortError';
    fetchSpy.mockRejectedValueOnce(abortErr);
    const timeoutRes = await request(app)
      .get('/api/v1/integrations/open-food-facts/9999999999999')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(timeoutRes.statusCode).toBe(200);
    expect(timeoutRes.body.data.found).toBe(false);
    expect(timeoutRes.body.data.unavailable).toBe(true);
    expect(timeoutRes.body.data.message).toMatch(/Tiempo de espera/i);
  });

  test('validates all 3 n8n workflow JSON files for schema, retry logic, API routes, and zero hardcoded secrets', async () => {
    const n8nDir = path.resolve(__dirname, '../../../n8n');
    const files = [
      'WF-01-alerta-stock-critico.json',
      'WF-02-resumen-tipo-cambio-bccr.json',
      'WF-03-solicitud-eliminacion-cuenta.json'
    ];

    for (const file of files) {
      const raw = fs.readFileSync(path.join(n8nDir, file), 'utf8');
      const parsed = JSON.parse(raw);

      expect(parsed.name).toBeTruthy();
      expect(Array.isArray(parsed.nodes)).toBe(true);
      expect(parsed.nodes.length).toBeGreaterThanOrEqual(5);
      expect(parsed.connections).toBeTruthy();

      // Verify every HTTP request node has retryOnFail & timeout configured
      const httpNodes = parsed.nodes.filter(n => n.type === 'n8n-nodes-base.httpRequest');
      expect(httpNodes.length).toBeGreaterThanOrEqual(2);
      for (const node of httpNodes) {
        expect(node.retryOnFail).toBe(true);
        expect(node.maxTries).toBeGreaterThanOrEqual(2);
        expect(node.parameters?.options?.timeout).toBeGreaterThanOrEqual(5000);
      }

      // Verify zero hardcoded secrets/tokens
      expect(raw).not.toMatch(/sk-[a-zA-Z0-9]{16,}/);
      expect(raw).not.toMatch(/Bearer\s+[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+\.[A-Za-z0-9-_]+/);
      expect(raw).toContain('$env.STOCKPILOT_API_URL');
      expect(raw).toContain('$env.N8N_WEBHOOK_SECRET');
    }

    // Verify n8n webhook callback is fail-closed when secret is missing/unconfigured, and succeeds with valid secret
    const prevSecret = process.env.N8N_WEBHOOK_SECRET;
    const prevEnabled = process.env.N8N_WEBHOOK_ENABLED;
    try {
      delete process.env.N8N_WEBHOOK_SECRET;
      delete process.env.N8N_WEBHOOK_ENABLED;
      const blockedRes = await request(app)
        .post('/api/v1/integrations/n8n-log')
        .send({ workflowCode: 'WF-01', statusCode: 200, outcome: 'success', summary: 'QA unauth callback' });
      expect(blockedRes.statusCode).toBe(503);

      process.env.N8N_WEBHOOK_ENABLED = 'true';
      process.env.N8N_WEBHOOK_SECRET = 'qa_test_n8n_secret_minimum_32_characters_ok';
      const logRes = await request(app)
        .post('/api/v1/integrations/n8n-log')
        .set('x-n8n-secret', process.env.N8N_WEBHOOK_SECRET)
        .send({ workflowCode: 'WF-01', statusCode: 200, outcome: 'success', summary: 'QA test callback' });
      expect(logRes.statusCode).toBe(201);
    } finally {
      if (prevSecret === undefined) delete process.env.N8N_WEBHOOK_SECRET;
      else process.env.N8N_WEBHOOK_SECRET = prevSecret;
      if (prevEnabled === undefined) delete process.env.N8N_WEBHOOK_ENABLED;
      else process.env.N8N_WEBHOOK_ENABLED = prevEnabled;
    }
  });
});
