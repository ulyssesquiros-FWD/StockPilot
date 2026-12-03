const { fetchJsonWithResilience } = require('../httpClient');
const { parseProviderDateToIso, validateReferencePayload } = require('../exchangeRateValidator');
const AppError = require('../../../../utils/AppError');

const DEFAULT_FRANKFURTER_V2_URL = 'https://api.frankfurter.dev/v2';

function resolveFrankfurterBaseUrl(rawUrl) {
  const trimmed = String(rawUrl || DEFAULT_FRANKFURTER_V2_URL).trim().replace(/\/+$/, '');
  // Note: api.frankfurter.app and /v1 only cover 31 ECB currencies and return 404 for CRC.
  // Upgrade bare v1/app host references to Frankfurter v2 which natively supports USD/CRC.
  if (/^https?:\/\/api\.frankfurter\.(?:app|dev)(?:\/v1)?$/i.test(trimmed)) {
    return DEFAULT_FRANKFURTER_V2_URL;
  }
  return trimmed;
}

function extractRateAndDate(payload) {
  if (Array.isArray(payload)) {
    const match = payload.find(item => String(item?.quote || 'CRC').toUpperCase() === 'CRC') || payload[0];
    return {
      rate: match?.rate,
      date: match?.date
    };
  }

  if (payload && typeof payload === 'object') {
    if (payload.rate !== undefined) {
      return { rate: payload.rate, date: payload.date };
    }
    if (payload.rates && payload.rates.CRC !== undefined) {
      return { rate: payload.rates.CRC, date: payload.date };
    }
  }

  return { rate: null, date: null };
}

async function fetchReference({
  referenceApiUrl = DEFAULT_FRANKFURTER_V2_URL,
  date = null,
  timeoutMs = 8000,
  maxRetries = 1
} = {}) {
  const baseUrl = resolveFrankfurterBaseUrl(referenceApiUrl);
  let isoDateFilter = null;
  if (date) {
    isoDateFilter = parseProviderDateToIso(date);
    if (!isoDateFilter) {
      throw AppError.badRequest('Formato de fecha inválido para consulta histórica.', 'INVALID_DATE');
    }
  }

  const endpoint = isoDateFilter
    ? `${baseUrl}/rate/USD/CRC?date=${encodeURIComponent(isoDateFilter)}`
    : `${baseUrl}/rate/USD/CRC`;

  const startedAt = Date.now();
  const { data, statusCode, attempts } = await fetchJsonWithResilience(endpoint, {
    timeoutMs,
    maxRetries,
    providerName: 'Frankfurter'
  });

  const extracted = extractRateAndDate(data);
  const validated = validateReferencePayload({
    referenceRate: extracted.rate,
    date: extracted.date || isoDateFilter,
    providerName: 'Frankfurter'
  });

  // Strict rule: Frankfurter NEVER populates buy or sell
  return {
    source: 'frankfurter',
    buy: null,
    sell: null,
    referenceRate: validated.referenceRate,
    date: validated.date,
    fetchedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
    statusCode,
    attempts,
    endpointCode: isoDateFilter ? 'GET /v2/rate/USD/CRC?date' : 'GET /v2/rate/USD/CRC'
  };
}

module.exports = {
  PROVIDER_CODE: 'frankfurter',
  DEFAULT_FRANKFURTER_V2_URL,
  resolveFrankfurterBaseUrl,
  fetchReference
};
