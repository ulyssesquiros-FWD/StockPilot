const env = require('../../config/env');
const models = require('../../models');

const BCCR_ENDPOINT = 'https://gee.bccr.fi.cr/Indicadores/Suscripciones/WS/wsindicadoreseconomicos.asmx/ObtenerIndicadoresEconomicosXML';
const CACHE_TTL_MS = 30 * 60 * 1000;
const LOOKBACK_DAYS = 7;

let memoryCache = null;

function getCostaRicaIsoDate(date = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Costa_Rica',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function buildBccrDate(date = new Date()) {
  const iso = getCostaRicaIsoDate(date);
  const [yyyy, mm, dd] = iso.split('-');
  return `${dd}/${mm}/${yyyy}`;
}

function decodeXmlEntities(text) {
  let decoded = String(text || '');
  for (let i = 0; i < 2; i += 1) {
    decoded = decoded
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'");
  }
  return decoded;
}

function parseXmlEntry(xmlText) {
  const decoded = decodeXmlEntities(xmlText);
  const rowRegex = /<INGC011_CAT_INDICADORECONOMIC\b[^>]*>([\s\S]*?)<\/INGC011_CAT_INDICADORECONOMIC>/gi;
  let lastValid = null;
  let rowMatch;

  while ((rowMatch = rowRegex.exec(decoded)) !== null) {
    const block = rowMatch[1];
    const valMatch = block.match(/<NUM_VALOR>\s*([0-9]+(?:\.[0-9]+)?)\s*<\/NUM_VALOR>/i);
    if (!valMatch) continue;
    const parsed = Number.parseFloat(valMatch[1]);
    if (!Number.isFinite(parsed) || parsed <= 0) continue;

    const dateMatch = block.match(/<DES_FECHA>\s*([0-9]{4}-[0-9]{2}-[0-9]{2})/i);
    lastValid = {
      value: parsed,
      referenceDate: dateMatch ? dateMatch[1] : null
    };
  }

  if (lastValid) return lastValid;

  const valueRegex = /<NUM_VALOR>\s*([0-9]+(?:\.[0-9]+)?)\s*<\/NUM_VALOR>/gi;
  let valMatch;
  while ((valMatch = valueRegex.exec(decoded)) !== null) {
    const parsed = Number.parseFloat(valMatch[1]);
    if (Number.isFinite(parsed) && parsed > 0) {
      lastValid = { value: parsed, referenceDate: null };
    }
  }

  return lastValid;
}

function parseXmlValue(xmlText) {
  const entry = parseXmlEntry(xmlText);
  return entry ? entry.value : null;
}

function classifyBccrEmptyXmlError(xmlText) {
  const decoded = decodeXmlEntities(xmlText);
  if (/token|suscrip|correo|autoriz|inv[aá]lid/i.test(decoded)) {
    return 'Credenciales BCCR rechazadas por el servicio oficial (verifique BCCR_EMAIL, BCCR_TOKEN y BCCR_NOMBRE).';
  }
  return 'Valor BCCR no disponible en XML para el rango consultado.';
}

function getBccrRuntimeConfig() {
  const rawEmail = process.env.BCCR_EMAIL !== undefined ? process.env.BCCR_EMAIL : env.bccr.email;
  const rawToken = process.env.BCCR_TOKEN !== undefined ? process.env.BCCR_TOKEN : env.bccr.token;
  const rawNombre = process.env.BCCR_NOMBRE !== undefined ? process.env.BCCR_NOMBRE : env.bccr.nombre;
  const email = String(rawEmail || '').trim();
  const token = String(rawToken || '').trim();
  const nombre = String(rawNombre || 'StockPilot').trim() || 'StockPilot';
  const timeoutMs = Number.parseInt(process.env.BCCR_TIMEOUT_MS, 10) || env.bccr.timeoutMs || 8000;

  return {
    email,
    token,
    nombre,
    timeoutMs,
    configured: Boolean(email && token)
  };
}

async function fetchIndicator(indicatorCode, startDateStr, endDateStr) {
  const cfg = getBccrRuntimeConfig();
  const params = new URLSearchParams({
    Indicador: String(indicatorCode),
    FechaInicio: startDateStr,
    FechaFinal: endDateStr,
    Nombre: cfg.nombre,
    SubNiveles: 'N',
    CorreoElectronico: cfg.email,
    Token: cfg.token
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), cfg.timeoutMs);

  try {
    const response = await fetch(`${BCCR_ENDPOINT}?${params.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/xml, text/xml' },
      signal: controller.signal
    });
    if (!response.ok) {
      throw new Error(`BCCR HTTP ${response.status}`);
    }
    const xml = await response.text();
    const entry = parseXmlEntry(xml);
    if (!entry) {
      throw new Error(classifyBccrEmptyXmlError(xml));
    }
    return entry;
  } finally {
    clearTimeout(timeout);
  }
}

async function logExternalCall({ businessId, provider, endpointCode, statusCode, durationMs, outcome, summary }) {
  try {
    await models.ExternalApiLog.create({
      business_id: businessId || null,
      provider,
      endpoint_code: endpointCode,
      status_code: statusCode,
      duration_ms: durationMs,
      outcome,
      summary: summary ? String(summary).slice(0, 250) : null
    });
  } catch {
    // Non-blocking audit log
  }
}

async function getExchangeRate({ businessId = null, forceRefresh = false } = {}) {
  const startedAt = Date.now();

  if (!forceRefresh && memoryCache && Date.now() - memoryCache.cachedAtMs < CACHE_TTL_MS) {
    return {
      ...memoryCache.data,
      isCached: true
    };
  }

  const cfg = getBccrRuntimeConfig();
  const hasCredentials = cfg.configured;

  if (!hasCredentials) {
    const fallbackData = memoryCache?.data || {
      baseCurrency: 'USD',
      quoteCurrency: 'CRC',
      buy: 503.25,
      sell: 510.40,
      referenceRate: null,
      date: getCostaRicaIsoDate(),
      source: 'BCCR (Referencia local sin credenciales configuradas)',
      fetchedAt: new Date().toISOString(),
      currencyPair: 'USD/CRC',
      buyRate: 503.25,
      sellRate: 510.40,
      referenceDate: getCostaRicaIsoDate(),
      updatedAt: new Date().toISOString(),
      isLive: false,
      isStale: true,
      isCached: Boolean(memoryCache),
      status: 'fallback_unconfigured',
      warning: 'Configure BCCR_EMAIL y BCCR_TOKEN en backend/.env para consultar cotización oficial en vivo.'
    };

    await logExternalCall({
      businessId,
      provider: 'BCCR',
      endpointCode: 'ObtenerIndicadoresEconomicosXML',
      statusCode: 200,
      durationMs: Date.now() - startedAt,
      outcome: 'fallback_unconfigured',
      summary: 'Credenciales BCCR no configuradas; usando referencia marcada.'
    });

    return fallbackData;
  }

  try {
    const now = new Date();
    const lookbackStart = new Date(now.getTime() - LOOKBACK_DAYS * 24 * 60 * 60 * 1000);
    const startDateStr = buildBccrDate(lookbackStart);
    const endDateStr = buildBccrDate(now);

    const [buyEntry, sellEntry] = await Promise.all([
      fetchIndicator(317, startDateStr, endDateStr),
      fetchIndicator(318, startDateStr, endDateStr)
    ]);

    const buyFixed = Number(buyEntry.value.toFixed(2));
    const sellFixed = Number(sellEntry.value.toFixed(2));
    const refDate = sellEntry.referenceDate || buyEntry.referenceDate || getCostaRicaIsoDate(now);
    const nowIso = new Date().toISOString();

    const result = {
      baseCurrency: 'USD',
      quoteCurrency: 'CRC',
      buy: buyFixed,
      sell: sellFixed,
      referenceRate: null,
      date: refDate,
      source: 'bccr',
      sourceLabel: 'Banco Central de Costa Rica (BCCR)',
      fetchedAt: nowIso,
      currencyPair: 'USD/CRC',
      buyRate: buyFixed,
      sellRate: sellFixed,
      referenceDate: refDate,
      updatedAt: nowIso,
      isLive: true,
      isStale: false,
      isCached: false,
      status: 'success',
      warning: null
    };

    memoryCache = { data: result, cachedAtMs: Date.now() };

    await logExternalCall({
      businessId,
      provider: 'BCCR',
      endpointCode: 'ObtenerIndicadoresEconomicosXML',
      statusCode: 200,
      durationMs: Date.now() - startedAt,
      outcome: 'success',
      summary: `Compra ${result.buyRate} / Venta ${result.sellRate} (${result.referenceDate})`
    });

    return result;
  } catch (err) {
    const durationMs = Date.now() - startedAt;
    await logExternalCall({
      businessId,
      provider: 'BCCR',
      endpointCode: 'ObtenerIndicadoresEconomicosXML',
      statusCode: err.name === 'AbortError' ? 504 : 502,
      durationMs,
      outcome: err.name === 'AbortError' ? 'timeout' : 'error',
      summary: err.message
    });

    if (memoryCache?.data) {
      return {
        ...memoryCache.data,
        isLive: false,
        isStale: true,
        isCached: true,
        status: 'cached_fallback',
        warning: 'Servicio BCCR no disponible temporalmente. Se muestra la última cotización válida en caché.'
      };
    }

    const nowIso = new Date().toISOString();
    return {
      baseCurrency: 'USD',
      quoteCurrency: 'CRC',
      buy: 503.25,
      sell: 510.40,
      referenceRate: null,
      date: getCostaRicaIsoDate(),
      source: 'BCCR (Respaldo ante indisponibilidad)',
      fetchedAt: nowIso,
      currencyPair: 'USD/CRC',
      buyRate: 503.25,
      sellRate: 510.40,
      referenceDate: getCostaRicaIsoDate(),
      updatedAt: nowIso,
      isLive: false,
      isStale: true,
      isCached: false,
      status: 'fallback_error',
      warning: `No fue posible conectar con BCCR (${err.message}). Se muestra valor referencial.`
    };
  }
}

function clearBccrCache() {
  memoryCache = null;
}

module.exports = {
  getExchangeRate,
  getBccrRuntimeConfig,
  clearBccrCache,
  parseXmlValue,
  parseXmlEntry,
  decodeXmlEntities
};
