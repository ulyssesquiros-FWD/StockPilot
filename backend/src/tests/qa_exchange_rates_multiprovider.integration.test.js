const request = require('supertest');
const createApp = require('../app');
const models = require('../models');
const exchangeRateService = require('../services/integrations/exchangeRates/exchangeRateService');
const { normalizeExchangeRate } = require('../services/integrations/exchangeRates/exchangeRateNormalizer');
const {
  parseProviderDateToIso,
  validateBuySellPayload,
  computeIsStale
} = require('../services/integrations/exchangeRates/exchangeRateValidator');
const { resetAndSeedTestDatabase } = require('./helpers/testDb');

describe('QA Multi-Provider Exchange Rate Architecture (PaginasWeb, MySQL, Frankfurter, Legacy BCCR)', () => {
  const app = createApp();
  let adminToken;
  let managerToken;
  let operatorToken;
  let auditorToken;
  let tenant2AdminToken;
  const savedEnv = {};

  const login = async (email, password) => {
    const res = await request(app).post('/api/v1/auth/login').send({ email, password });
    expect(res.statusCode).toBe(200);
    return res.body.data.token;
  };

  beforeAll(async () => {
    for (const k of [
      'EXCHANGE_RATE_PROVIDER',
      'EXCHANGE_RATE_API_URL',
      'EXCHANGE_RATE_REFERENCE_API_URL',
      'EXCHANGE_RATE_ALLOW_REFERENCE_RATE',
      'EXCHANGE_RATE_MAX_RETRIES'
    ]) {
      savedEnv[k] = process.env[k];
    }

    await resetAndSeedTestDatabase();
    adminToken = await login('admin@stockpilot.com', 'Admin123!');
    managerToken = await login('manager@stockpilot.com', 'Manager123!');
    operatorToken = await login('operator@stockpilot.com', 'Operator123!');
    auditorToken = await login('auditor@stockpilot.com', 'Auditor123!');
    tenant2AdminToken = await login('admin@elroble.cr', 'Roble123!');
  });

  beforeEach(async () => {
    process.env.EXCHANGE_RATE_PROVIDER = 'paginasweb';
    process.env.EXCHANGE_RATE_ALLOW_REFERENCE_RATE = 'true';
    process.env.EXCHANGE_RATE_MAX_RETRIES = '1';
    exchangeRateService.clearCache();
    await models.ExchangeRate.destroy({ where: {} });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    exchangeRateService.clearCache();
  });

  afterAll(async () => {
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    await models.sequelize.close();
  });

  test('1, 2 & 3. Validator & Normalizer: parses dd/mm/yyyy & YYYY-MM-DD, validates buy/sell bounds, prevents HTML injection and blocks referenceRate from buy/sell', () => {
    expect(parseProviderDateToIso('03/12/2026')).toBe('2026-12-03');
    expect(parseProviderDateToIso('2026-12-03T10:00:00Z')).toBe('2026-12-03');
    expect(parseProviderDateToIso('32/13/2026')).toBeNull();
    expect(parseProviderDateToIso('invalid-date')).toBeNull();

    // Valid buy/sell
    const valid = validateBuySellPayload({ buy: '498.10', sell: 505.45, date: '03/12/2026', providerName: 'PaginasWeb' });
    expect(valid).toEqual({ buy: 498.1, sell: 505.45, date: '2026-12-03' });

    // Reject sell < buy, negative, zero, non-numeric, or out-of-bounds
    expect(() => validateBuySellPayload({ buy: 510, sell: 500, date: '03/12/2026' })).toThrow(/venta menor que compra/i);
    expect(() => validateBuySellPayload({ buy: -10, sell: 500, date: '03/12/2026' })).toThrow();
    expect(() => validateBuySellPayload({ buy: 'NaN', sell: 500, date: '03/12/2026' })).toThrow();

    // Reference rate invariant: even if buy/sell are passed, frankfurter / reference_only forces buy=null & sell=null
    const refNorm = normalizeExchangeRate({
      buy: 480.1,
      sell: 485.2,
      referenceRate: 482.55,
      date: '2026-12-03',
      source: 'frankfurter',
      isLive: true,
      status: 'reference_only',
      warning: '<script>alert(1)</script>Referencia internacional'
    });
    expect(refNorm.buy).toBeNull();
    expect(refNorm.sell).toBeNull();
    expect(refNorm.buyRate).toBeNull();
    expect(refNorm.sellRate).toBeNull();
    expect(refNorm.referenceRate).toBe(482.55);
    expect(refNorm.isLive).toBe(false);
    expect(refNorm.warning).not.toContain('<script>');

    // Staleness detection against expected publication date
    const fixedNow = new Date('2026-12-04T15:00:00Z'); // Friday
    expect(computeIsStale({ rateDate: '2026-12-04', now: fixedNow })).toBe(false);
    expect(computeIsStale({ rateDate: '2026-12-02', now: fixedNow })).toBe(true);
  });

  test('Scenario A, 12, 14 & 15. PaginasWeb success persists append-only rows in MySQL, serves memory cache, deduplicates concurrent calls, and supports legacy /bccr routes', async () => {
    const todayIso = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Costa_Rica' }).format(new Date());
    const [yyyy, mm, dd] = todayIso.split('-');
    const todayDmy = `${dd}/${mm}/${yyyy}`;

    let callSeq = 0;
    const fetchSpy = jest.spyOn(global, 'fetch').mockImplementation(async () => {
      callSeq += 1;
      await new Promise(r => setTimeout(r, 25));
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({
          compra: callSeq === 1 ? 495.12 : 496.25,
          venta: callSeq === 1 ? 501.34 : 502.80,
          fecha: todayDmy
        })
      };
    });

    // Deduplicate concurrent identical refresh requests
    const [r1, r2] = await Promise.all([
      request(app).post('/api/v1/integrations/exchange-rates/refresh').set('Authorization', `Bearer ${managerToken}`),
      request(app).post('/api/v1/integrations/exchange-rates/refresh').set('Authorization', `Bearer ${managerToken}`)
    ]);

    expect(r1.statusCode).toBe(200);
    expect(r2.statusCode).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    expect(r1.body.data).toMatchObject({
      baseCurrency: 'USD',
      quoteCurrency: 'CRC',
      buy: 495.12,
      sell: 501.34,
      referenceRate: null,
      date: todayIso,
      source: 'paginasweb',
      isLive: true,
      isStale: false,
      status: 'success',
      buyRate: 495.12,
      sellRate: 501.34
    });

    // Legacy GET /api/v1/integrations/bccr hits memory cache without extra fetch
    const legacyRes = await request(app)
      .get('/api/v1/integrations/bccr')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(legacyRes.statusCode).toBe(200);
    expect(legacyRes.body.data.status).toBe('cached');
    expect(legacyRes.body.data.isLive).toBe(false);
    expect(legacyRes.body.data.isCached).toBe(true);
    expect(legacyRes.body.data.buy).toBe(495.12);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Second forced refresh appends a NEW row without overwriting first historical row
    const refresh2 = await request(app)
      .post('/api/v1/integrations/bccr/refresh')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(refresh2.statusCode).toBe(200);
    expect(refresh2.body.data.buy).toBe(496.25);
    expect(refresh2.body.data.id).not.toBe(r1.body.data.id);

    const historyRes = await request(app)
      .get('/api/v1/integrations/exchange-rates/history')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(historyRes.statusCode).toBe(200);
    expect(historyRes.body.data.length).toBe(2);
    expect(historyRes.body.data[0].buy).toBe(496.25);
    expect(historyRes.body.data[1].buy).toBe(495.12);
  });

  test('4, 5, 6, 7, 8 & 9. Scenario B: handles empty/invalid JSON, timeout, HTTP 4xx and 5xx by falling back to MySQL stored rate with isLive=false and isStale=true', async () => {
    // Seed a valid stored record in MySQL for Tenant 1
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ compra: 491.15, venta: 497.65, fecha: '01/12/2026' })
    });

    const initial = await request(app)
      .post('/api/v1/integrations/exchange-rates/refresh')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(initial.statusCode).toBe(200);
    expect(initial.body.data.isLive).toBe(true);
    expect(initial.body.data.isStale).toBe(true); // Old date is flagged as stale even on live fetch

    // 4a. Invalid JSON -> falls back to MySQL stored record (0 retries on invalid JSON)
    exchangeRateService.clearCache();
    fetchSpy.mockClear();
    fetchSpy.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => '<<<not-json>>>'
    });

    const badJsonRes = await request(app)
      .get('/api/v1/integrations/exchange-rates')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(badJsonRes.statusCode).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(badJsonRes.body.data).toMatchObject({
      buy: 491.15,
      sell: 497.65,
      date: '2026-12-01',
      source: 'paginasweb',
      isLive: false,
      isStale: true,
      isCached: true,
      status: 'cached_fallback'
    });

    // 6. HTTP 404 (4xx -> 0 retries) -> falls back to MySQL stored record
    exchangeRateService.clearCache();
    fetchSpy.mockClear();
    fetchSpy.mockResolvedValueOnce({
      ok: false,
      status: 404,
      text: async () => '{"error":"Not found"}'
    });

    const err4xxRes = await request(app)
      .get('/api/v1/integrations/exchange-rates')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(err4xxRes.statusCode).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(err4xxRes.body.data.status).toBe('cached_fallback');
    expect(err4xxRes.body.data.isLive).toBe(false);

    // 7. HTTP 503 (5xx -> 1 bounded retry = 2 attempts total) -> falls back to MySQL stored record
    exchangeRateService.clearCache();
    fetchSpy.mockClear();
    fetchSpy.mockResolvedValue({
      ok: false,
      status: 503,
      text: async () => 'Service Unavailable'
    });

    const err5xxRes = await request(app)
      .get('/api/v1/integrations/exchange-rates')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(err5xxRes.statusCode).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(err5xxRes.body.data.status).toBe('cached_fallback');

    // 5. Timeout (AbortError -> 1 bounded retry = 2 attempts) -> falls back to MySQL stored record
    exchangeRateService.clearCache();
    fetchSpy.mockClear();
    const abortErr = new Error('The operation was aborted');
    abortErr.name = 'AbortError';
    fetchSpy.mockRejectedValue(abortErr);

    const timeoutRes = await request(app)
      .get('/api/v1/integrations/exchange-rates')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(timeoutRes.statusCode).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(timeoutRes.body.data.status).toBe('cached_fallback');
    expect(timeoutRes.body.data.buy).toBe(491.15);
  });

  test('10, 11 & Scenario C/D. Empty MySQL cache falls back to Frankfurter referenceRate ONLY (buy=null, sell=null), and Scenario D handles total outage cleanly', async () => {
    process.env.EXCHANGE_RATE_MAX_RETRIES = '0';

    // Scenario C: PaginasWeb fails (502), MySQL empty -> Frankfurter returns referenceRate ONLY
    const fetchSpy = jest.spyOn(global, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('paginasweb')) {
        return { ok: false, status: 502, text: async () => 'Bad Gateway' };
      }
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ date: '2026-12-03', base: 'USD', quote: 'CRC', rate: 499.75 })
      };
    });

    const refRes = await request(app)
      .get('/api/v1/integrations/exchange-rates')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(refRes.statusCode).toBe(200);
    expect(refRes.body.data).toMatchObject({
      baseCurrency: 'USD',
      quoteCurrency: 'CRC',
      buy: null,
      sell: null,
      buyRate: null,
      sellRate: null,
      referenceRate: 499.75,
      date: '2026-12-03',
      source: 'frankfurter',
      isLive: false,
      status: 'reference_only'
    });
    expect(refRes.body.data.warning).toMatch(/referencial internacional/i);

    // Scenario D: Both PaginasWeb and Frankfurter fail and no buy/sell in MySQL -> controlled unavailable
    exchangeRateService.clearCache();
    fetchSpy.mockResolvedValue({ ok: false, status: 503, text: async () => 'Down' });

    const downRes = await request(app)
      .get('/api/v1/integrations/exchange-rates')
      .set('Authorization', `Bearer ${managerToken}`);
    expect(downRes.statusCode).toBe(200);
    expect(downRes.body.data).toMatchObject({
      buy: null,
      sell: null,
      referenceRate: null,
      source: 'none',
      isLive: false,
      status: 'unavailable'
    });
    expect(downRes.body.data.warning).toMatch(/no está disponible/i);
  });

  test('13 & Historical. Enforces RBAC, strict multi-tenant isolation in MySQL cache/history, status endpoint, and historical date queries without polluting current cache', async () => {
    // Operator lacks integrations:read -> 403
    const opDenied = await request(app)
      .get('/api/v1/integrations/exchange-rates')
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(opDenied.statusCode).toBe(403);

    // Auditor can read status, but cannot POST refresh (integrations:execute) -> 403
    const audRefreshDenied = await request(app)
      .post('/api/v1/integrations/exchange-rates/refresh')
      .set('Authorization', `Bearer ${auditorToken}`);
    expect(audRefreshDenied.statusCode).toBe(403);

    // Populate Tenant 1 rate
    const fetchSpy = jest.spyOn(global, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/02/12/2026')) {
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ compra: 488.10, venta: 494.20, fecha: '01/12/2026' })
        };
      }
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ compra: 500.10, venta: 506.20, fecha: '03/12/2026' })
      };
    });

    const t1Current = await request(app)
      .post('/api/v1/integrations/exchange-rates/refresh')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(t1Current.statusCode).toBe(200);
    expect(t1Current.body.data.buy).toBe(500.1);

    // Tenant 2 history must NOT see Tenant 1 records
    const t2History = await request(app)
      .get('/api/v1/integrations/exchange-rates/history')
      .set('Authorization', `Bearer ${tenant2AdminToken}`);
    expect(t2History.statusCode).toBe(200);
    expect(t2History.body.data).toHaveLength(0);

    // Historical query for 2026-12-02 returns historical rate and does NOT overwrite Tenant 1 current memory cache
    const histRes = await request(app)
      .get('/api/v1/integrations/exchange-rates/historical/2026-12-02')
      .set('Authorization', `Bearer ${auditorToken}`);
    expect(histRes.statusCode).toBe(200);
    expect(histRes.body.data.buy).toBe(488.1);
    expect(histRes.body.data.date).toBe('2026-12-01');

    const t1CachedCurrent = await request(app)
      .get('/api/v1/integrations/exchange-rates')
      .set('Authorization', `Bearer ${auditorToken}`);
    expect(t1CachedCurrent.statusCode).toBe(200);
    expect(t1CachedCurrent.body.data.buy).toBe(500.1); // Unpolluted by historical query!

    // Invalid date returns 400 Bad Request
    const badDate = await request(app)
      .get('/api/v1/integrations/exchange-rates/historical/not-a-date')
      .set('Authorization', `Bearer ${auditorToken}`);
    expect(badDate.statusCode).toBe(400);

    // Status endpoint returns provider health & latestStored for Tenant 1
    const statusRes = await request(app)
      .get('/api/v1/integrations/exchange-rates/status')
      .set('Authorization', `Bearer ${auditorToken}`);
    expect(statusRes.statusCode).toBe(200);
    expect(statusRes.body.data.activeProvider).toBe('paginasweb');
    expect(statusRes.body.data.hasStoredFallback).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});
