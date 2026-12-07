import currencyService, {
  POPULAR_CURRENCIES,
  EXCHANGE_RATE_UPDATED_EVENT
} from '../services/currencyService';
import integrationService from '../services/integrationService';

describe('currencyService - Multi-Provider Exchange Rate API', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    jest.restoreAllMocks();
  });

  test('should have popular currencies with codes and symbols', () => {
    expect(POPULAR_CURRENCIES.length).toBeGreaterThanOrEqual(5);
    const crc = POPULAR_CURRENCIES.find(c => c.code === 'CRC');
    expect(crc).toBeDefined();
    expect(crc.symbol).toBe('₡');
  });

  test('should convert amounts between currencies correctly', () => {
    const mockRates = {
      USD: 1,
      CRC: 500,
      EUR: 0.9,
      MXN: 20
    };

    expect(currencyService.convert(100, 'USD', 'CRC', mockRates)).toBe(50000);
    expect(currencyService.convert(50000, 'CRC', 'USD', mockRates)).toBe(100);
    expect(currencyService.convert(250, 'USD', 'USD', mockRates)).toBe(250);
    expect(Math.round(currencyService.convert(100, 'EUR', 'MXN', mockRates))).toBe(2222);
  });

  test('should format currency with proper symbol and formatting', () => {
    const formattedCRC = currencyService.format(50000, 'CRC');
    expect(formattedCRC).toContain('₡');
    expect(formattedCRC).toContain('CRC');

    const formattedUSD = currencyService.format(120.5, 'USD');
    expect(formattedUSD).toContain('$');
    expect(formattedUSD).toContain('USD');
  });

  test('should return fallback resilience when no session is active', async () => {
    const result = await currencyService.getRates();
    expect(result).toBeDefined();
    expect(result.base).toBe('USD');
    expect(result.isLive).toBe(false);
    expect(result.rates.CRC).toBeDefined();
  });

  test('normalizes PaginasWeb live buy/sell rates and never maps Frankfurter referenceRate into buy or sell', async () => {
    localStorage.setItem('stockpilot_session', JSON.stringify({ token: 'mock-jwt' }));

    const spy = jest.spyOn(integrationService, 'getExchangeRates').mockResolvedValueOnce({
      baseCurrency: 'USD',
      quoteCurrency: 'CRC',
      buy: 440.51,
      sell: 445.01,
      referenceRate: null,
      date: '2026-12-03',
      source: 'paginasweb',
      sourceLabel: 'PaginasWeb CR (réplica de datos BCCR)',
      fetchedAt: '2026-12-03T10:00:00.000Z',
      isLive: true,
      isStale: false,
      status: 'success'
    });

    const cachedFetch = await currencyService.getRates(false);
    expect(spy).toHaveBeenCalled();
    expect(cachedFetch.buy).toBe(440.51);
    expect(cachedFetch.sell).toBe(445.01);
    expect(cachedFetch.isLive).toBe(true);
    expect(cachedFetch.rateType).toBe('sell');

    // Frankfurter reference_only must keep buy=null and sell=null
    sessionStorage.clear();
    jest.spyOn(integrationService, 'refreshExchangeRates').mockResolvedValueOnce({
      baseCurrency: 'USD',
      quoteCurrency: 'CRC',
      buy: null,
      sell: null,
      referenceRate: 442.9,
      date: '2026-12-03',
      source: 'frankfurter',
      fetchedAt: '2026-12-03T10:05:00.000Z',
      isLive: false,
      isStale: false,
      status: 'reference_only'
    });

    const refOnly = await currencyService.getRates(true);
    expect(refOnly.buy).toBeNull();
    expect(refOnly.sell).toBeNull();
    expect(refOnly.buyRate).toBeNull();
    expect(refOnly.sellRate).toBeNull();
    expect(refOnly.referenceRate).toBe(442.9);
    expect(refOnly.isLive).toBe(false);
    expect(refOnly.rateType).toBe('reference_only');
  });

  test('does not cache fallback_local failures and broadcasts exchange rate updates for live sync', async () => {
    localStorage.setItem('stockpilot_session', JSON.stringify({ token: 'mock-jwt' }));
    const received = [];
    const listener = (evt) => received.push(evt.detail);
    window.addEventListener(EXCHANGE_RATE_UPDATED_EVENT, listener);

    jest.spyOn(integrationService, 'getExchangeRates').mockRejectedValueOnce(new Error('Network down'));
    const failed = await currencyService.getRates(false);
    expect(failed.rateType).toBe('fallback_local');
    expect(currencyService.getCachedRates()).toBeNull();

    jest.spyOn(integrationService, 'getExchangeRates').mockResolvedValueOnce({
      baseCurrency: 'USD',
      quoteCurrency: 'CRC',
      buy: 438.12,
      sell: 445.26,
      referenceRate: null,
      date: '2026-12-07',
      source: 'paginasweb',
      sourceLabel: 'PaginasWeb CR (réplica de datos BCCR)',
      fetchedAt: '2026-12-07T10:00:00.000Z',
      isLive: true,
      isStale: false,
      status: 'success'
    });

    const recovered = await currencyService.getRates(false);
    expect(recovered.sell).toBe(445.26);
    expect(currencyService.getCachedRates()?.sell).toBe(445.26);
    expect(received).toHaveLength(1);
    expect(received[0].sell).toBe(445.26);

    window.removeEventListener(EXCHANGE_RATE_UPDATED_EVENT, listener);
  });
});
