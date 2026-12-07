import integrationService from './integrationService';

const CACHE_KEY = 'stockpilot_exchange_rates_cache_v2';
const CACHE_TTL_MS = 10 * 60 * 1000;
export const EXCHANGE_RATE_UPDATED_EVENT = 'stockpilot:exchange-rate-updated';

export const POPULAR_CURRENCIES = [
  { code: 'USD', name: 'Dólar Estadounidense', symbol: '$', flag: '🇺🇸' },
  { code: 'CRC', name: 'Colón Costarricense', symbol: '₡', flag: '🇨🇷' },
  { code: 'EUR', name: 'Euro', symbol: '€', flag: '🇪🇺' },
  { code: 'MXN', name: 'Peso Mexicano', symbol: '$', flag: '🇲🇽' },
  { code: 'COP', name: 'Peso Colombiano', symbol: '$', flag: '🇨🇴' },
  { code: 'GBP', name: 'Libra Esterlina', symbol: '£', flag: '🇬🇧' },
  { code: 'CAD', name: 'Dólar Canadiense', symbol: '$', flag: '🇨🇦' },
  { code: 'BRL', name: 'Real Brasileño', symbol: 'R$', flag: '🇧🇷' }
];

const FALLBACK_RATES = {
  base: 'USD',
  baseCurrency: 'USD',
  quoteCurrency: 'CRC',
  buy: null,
  sell: null,
  buyRate: null,
  sellRate: null,
  referenceRate: null,
  rates: {
    USD: 1,
    CRC: 511.8,
    EUR: 0.92,
    MXN: 17.5,
    COP: 4150.0,
    GBP: 0.78,
    CAD: 1.36,
    BRL: 5.42
  },
  source: 'local_fallback',
  sourceLabel: 'Referencia local sin sesión activa',
  date: null,
  referenceDate: null,
  fetchedAt: null,
  lastUpdated: new Date().toISOString(),
  isLive: false,
  isStale: true,
  isCached: false,
  status: 'unavailable',
  rateType: 'fallback_local',
  warning: 'Sin conexión verificada con el servicio de tipo de cambio.'
};

function isUsableRateResult(data) {
  if (!data || typeof data !== 'object') return false;
  if (data.rateType === 'fallback_local' || data.status === 'unavailable' || data.source === 'local_fallback') {
    return false;
  }
  return Boolean(data.sell || data.buy || data.referenceRate);
}

function normalizeBackendPayload(payload) {
  const isReferenceOnly = payload?.status === 'reference_only' || payload?.source === 'frankfurter';
  const rawBuy = !isReferenceOnly ? (payload?.buy ?? payload?.buyRate ?? payload?.buy_rate ?? null) : null;
  const rawSell = !isReferenceOnly ? (payload?.sell ?? payload?.sellRate ?? payload?.sell_rate ?? null) : null;
  const rawRef = payload?.referenceRate ?? payload?.reference_rate ?? null;

  const buy = rawBuy !== null && Number.isFinite(Number(rawBuy)) && Number(rawBuy) > 0 ? Number(rawBuy) : null;
  const sell = rawSell !== null && Number.isFinite(Number(rawSell)) && Number(rawSell) > 0 ? Number(rawSell) : null;
  const referenceRate = rawRef !== null && Number.isFinite(Number(rawRef)) && Number(rawRef) > 0 ? Number(rawRef) : null;

  const crcConverterRate = sell ?? buy ?? referenceRate ?? FALLBACK_RATES.rates.CRC;
  const rateType = sell ? 'sell' : (buy ? 'buy' : (referenceRate ? 'reference_only' : 'fallback_local'));
  const effectiveDate = payload?.date || payload?.referenceDate || null;
  const fetchedAt = payload?.fetchedAt || payload?.updatedAt || new Date().toISOString();

  return {
    base: 'USD',
    baseCurrency: payload?.baseCurrency || 'USD',
    quoteCurrency: payload?.quoteCurrency || 'CRC',
    buy,
    sell,
    buyRate: buy,
    sellRate: sell,
    referenceRate,
    date: effectiveDate,
    referenceDate: effectiveDate,
    source: payload?.source || 'none',
    sourceLabel: payload?.sourceLabel || payload?.source || 'Servicio de divisas',
    rates: {
      ...FALLBACK_RATES.rates,
      CRC: crcConverterRate
    },
    rateType,
    fetchedAt,
    lastUpdated: fetchedAt,
    isLive: Boolean(payload?.isLive && !isReferenceOnly),
    isStale: Boolean(payload?.isStale),
    isCached: Boolean(payload?.isCached),
    status: payload?.status || 'unavailable',
    warning: payload?.warning || null
  };
}

function persistAndBroadcast(result) {
  if (isUsableRateResult(result)) {
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ timestamp: Date.now(), data: result }));
    } catch {
      // Ignore storage quota errors
    }
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(EXCHANGE_RATE_UPDATED_EVENT, { detail: result }));
    }
  }
}

export const currencyService = {
  getCachedRates() {
    try {
      const cached = sessionStorage.getItem(CACHE_KEY);
      if (!cached) return null;
      const parsed = JSON.parse(cached);
      if (Date.now() - parsed.timestamp < CACHE_TTL_MS && isUsableRateResult(parsed.data)) {
        return parsed.data;
      }
    } catch {
      // Ignore storage errors
    }
    return null;
  },

  syncFromBackendPayload(payload) {
    if (!payload) return null;
    const normalized = normalizeBackendPayload(payload);
    persistAndBroadcast(normalized);
    return normalized;
  },

  clearCache() {
    try {
      sessionStorage.removeItem(CACHE_KEY);
    } catch {
      // Ignore storage errors
    }
  },

  async getRates(forceRefresh = false) {
    if (!forceRefresh) {
      const validCached = this.getCachedRates();
      if (validCached) {
        return validCached;
      }
    }

    const hasSession = Boolean(localStorage.getItem('stockpilot_session'));
    if (!hasSession) {
      return { ...FALLBACK_RATES, lastUpdated: new Date().toISOString() };
    }

    try {
      const payload = forceRefresh
        ? await integrationService.refreshExchangeRates()
        : await integrationService.getExchangeRates({ forceRefresh: false });

      const result = normalizeBackendPayload(payload);
      persistAndBroadcast(result);
      return result;
    } catch {
      return { ...FALLBACK_RATES, lastUpdated: new Date().toISOString() };
    }
  },

  convert(amount, from = 'USD', to = 'CRC', rates = null) {
    const num = Number(amount) || 0;
    if (from === to) return num;
    const r = rates || FALLBACK_RATES.rates;
    const rateFrom = r[from] || 1;
    const rateTo = r[to] || 1;
    const inUSD = num / rateFrom;
    return inUSD * rateTo;
  },

  format(amount, currencyCode = 'USD') {
    const curr = POPULAR_CURRENCIES.find(c => c.code === currencyCode);
    const symbol = curr ? curr.symbol : '$';
    const formattedNumber = Number(amount || 0).toLocaleString('es-CR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    return `${symbol} ${formattedNumber} ${currencyCode}`;
  },

  formatTenantCurrency(amount, userOrCurrency = null) {
    const code =
      typeof userOrCurrency === 'string'
        ? userOrCurrency
        : userOrCurrency?.currency || 'USD';
    return this.format(amount, code);
  }
};

export default currencyService;
