const { fetchJsonWithResilience } = require('../httpClient');
const { formatIsoToDdMmYyyy, validateBuySellPayload } = require('../exchangeRateValidator');

const DEFAULT_PAGINASWEB_URL = 'https://tipodecambio.paginasweb.cr/api';

function trimTrailingSlash(url) {
  return String(url || DEFAULT_PAGINASWEB_URL).trim().replace(/\/+$/, '');
}

async function fetchCurrent({ apiUrl = DEFAULT_PAGINASWEB_URL, timeoutMs = 8000, maxRetries = 1 } = {}) {
  const endpoint = trimTrailingSlash(apiUrl);
  const startedAt = Date.now();
  const { data, statusCode, attempts } = await fetchJsonWithResilience(endpoint, {
    timeoutMs,
    maxRetries,
    providerName: 'PaginasWeb'
  });

  const validated = validateBuySellPayload({
    buy: data?.compra ?? data?.buy,
    sell: data?.venta ?? data?.sell,
    date: data?.fecha ?? data?.date,
    providerName: 'PaginasWeb'
  });

  return {
    source: 'paginasweb',
    buy: validated.buy,
    sell: validated.sell,
    referenceRate: null,
    date: validated.date,
    fetchedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
    statusCode,
    attempts,
    endpointCode: 'GET /api'
  };
}

async function fetchHistorical(targetDate, { apiUrl = DEFAULT_PAGINASWEB_URL, timeoutMs = 8000, maxRetries = 1 } = {}) {
  const dmy = formatIsoToDdMmYyyy(targetDate);
  const endpoint = `${trimTrailingSlash(apiUrl)}/${dmy}`;
  const startedAt = Date.now();
  const { data, statusCode, attempts } = await fetchJsonWithResilience(endpoint, {
    timeoutMs,
    maxRetries,
    providerName: 'PaginasWeb'
  });

  const validated = validateBuySellPayload({
    buy: data?.compra ?? data?.buy,
    sell: data?.venta ?? data?.sell,
    date: data?.fecha ?? data?.date,
    providerName: 'PaginasWeb'
  });

  return {
    source: 'paginasweb',
    buy: validated.buy,
    sell: validated.sell,
    referenceRate: null,
    date: validated.date,
    fetchedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
    statusCode,
    attempts,
    endpointCode: 'GET /api/dd/mm/yyyy'
  };
}

module.exports = {
  PROVIDER_CODE: 'paginasweb',
  DEFAULT_PAGINASWEB_URL,
  fetchCurrent,
  fetchHistorical
};
