const { sanitizeText } = require('./exchangeRateValidator');

const SOURCE_LABELS = {
  paginasweb: 'PaginasWeb CR (réplica de datos BCCR)',
  bccr: 'Banco Central de Costa Rica (BCCR WS oficial)',
  frankfurter: 'Frankfurter (tasa referencial internacional)',
  none: 'Servicio de tipo de cambio no disponible'
};

function getSourceLabel(source) {
  const key = String(source || 'none').toLowerCase();
  return SOURCE_LABELS[key] || sanitizeText(key, 60);
}

function normalizeExchangeRate({
  id = null,
  baseCurrency = 'USD',
  quoteCurrency = 'CRC',
  buy = null,
  sell = null,
  referenceRate = null,
  date = null,
  source = 'none',
  sourceLabel = null,
  fetchedAt = new Date().toISOString(),
  isLive = false,
  isStale = false,
  isCached = false,
  status = 'unavailable',
  warning = null,
  errorCode = null
} = {}) {
  const normalizedSource = sanitizeText(String(source || 'none').toLowerCase(), 40) || 'none';
  const isReferenceSource = normalizedSource === 'frankfurter' || status === 'reference_only';

  // Hard invariant: a reference-only rate MUST NEVER populate buy or sell
  const safeBuy = !isReferenceSource && buy !== null && buy !== undefined && Number.isFinite(Number(buy))
    ? Number(Number(buy).toFixed(2))
    : null;
  const safeSell = !isReferenceSource && sell !== null && sell !== undefined && Number.isFinite(Number(sell))
    ? Number(Number(sell).toFixed(2))
    : null;
  const safeRef = referenceRate !== null && referenceRate !== undefined && Number.isFinite(Number(referenceRate))
    ? Number(Number(referenceRate).toFixed(4))
    : null;

  const resolvedLabel = sanitizeText(sourceLabel || getSourceLabel(normalizedSource), 120);
  const safeDate = date ? sanitizeText(date, 10) : null;
  const safeFetchedAt = fetchedAt ? new Date(fetchedAt).toISOString() : new Date().toISOString();
  const safeWarning = warning ? sanitizeText(warning, 260) : null;

  return {
    id: id ? Number(id) : null,
    baseCurrency: sanitizeText(baseCurrency, 10) || 'USD',
    quoteCurrency: sanitizeText(quoteCurrency, 10) || 'CRC',
    buy: safeBuy,
    sell: safeSell,
    referenceRate: safeRef,
    date: safeDate,
    source: normalizedSource,
    sourceLabel: resolvedLabel,
    fetchedAt: safeFetchedAt,
    isLive: Boolean(isLive && !isReferenceSource),
    isStale: Boolean(isStale),
    isCached: Boolean(isCached),
    status: sanitizeText(status, 30) || 'unavailable',
    warning: safeWarning,
    ...(errorCode ? { errorCode: sanitizeText(errorCode, 50) } : {}),
    // Legacy compatibility fields consumed by existing StockPilot modules & workflows
    currencyPair: `${sanitizeText(baseCurrency, 10) || 'USD'}/${sanitizeText(quoteCurrency, 10) || 'CRC'}`,
    buyRate: safeBuy,
    sellRate: safeSell,
    referenceDate: safeDate,
    updatedAt: safeFetchedAt
  };
}

module.exports = {
  SOURCE_LABELS,
  getSourceLabel,
  normalizeExchangeRate
};
