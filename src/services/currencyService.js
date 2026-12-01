import integrationService from './integrationService';

const CACHE_KEY = 'stockpilot_bccr_rates_cache';
const CACHE_TTL_MS = 10 * 60 * 1000;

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
  buyRate: 505.2,
  sellRate: 511.8,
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
  source: 'BCCR Referencia Local',
  lastUpdated: new Date().toISOString(),
  isLive: false
};

export const currencyService = {
  async getRates(forceRefresh = false) {
    if (!forceRefresh) {
      try {
        const cached = sessionStorage.getItem(CACHE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Date.now() - parsed.timestamp < CACHE_TTL_MS) {
            return parsed.data;
          }
        }
      } catch {
        // Ignore storage errors
      }
    }

    const hasSession = Boolean(localStorage.getItem('stockpilot_session'));
    if (!hasSession) {
      return { ...FALLBACK_RATES };
    }

    try {
      const bccr = forceRefresh
        ? await integrationService.refreshBccr()
        : await integrationService.getBccr(false);

      const sellRate = Number(bccr?.sellRate || bccr?.sell_rate || 511.8);
      const buyRate = Number(bccr?.buyRate || bccr?.buy_rate || 505.2);

      const result = {
        base: 'USD',
        buyRate,
        sellRate,
        referenceDate: bccr?.referenceDate || new Date().toISOString().slice(0, 10),
        source: bccr?.source || 'BCCR',
        rates: {
          ...FALLBACK_RATES.rates,
          CRC: sellRate
        },
        lastUpdated: bccr?.updatedAt || bccr?.fetchedAt || new Date().toISOString(),
        isLive: Boolean(bccr?.isLive),
        isCached: Boolean(bccr?.isCached),
        warning: bccr?.warning || null
      };

      try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({ timestamp: Date.now(), data: result }));
      } catch {
        // Ignore
      }
      return result;
    } catch {
      return { ...FALLBACK_RATES };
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
  }
};

export default currencyService;
