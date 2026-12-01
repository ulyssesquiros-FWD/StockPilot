const env = require('../../config/env');
const models = require('../../models');

const BCCR_ENDPOINT = 'https://gee.bccr.fi.cr/Indicadores/Suscripciones/WS/wsindicadoreseconomicos.asmx/ObtenerIndicadoresEconomicosXML';
const CACHE_TTL_MS = 30 * 60 * 1000;

let memoryCache = null;

function buildBccrDate(date = new Date()) {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function parseXmlValue(xmlText) {
  const match = String(xmlText || '').match(/<NUM_VALOR>\s*([0-9]+(?:\.[0-9]+)?)\s*<\/NUM_VALOR>/i);
  if (!match) return null;
  const parsed = Number.parseFloat(match[1]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function getBccrRuntimeConfig() {
  return {
    email: process.env.BCCR_EMAIL !== undefined ? process.env.BCCR_EMAIL : env.bccr.email,
    token: process.env.BCCR_TOKEN !== undefined ? process.env.BCCR_TOKEN : env.bccr.token,
    nombre: process.env.BCCR_NOMBRE || env.bccr.nombre || 'StockPilot',
    timeoutMs: Number.parseInt(process.env.BCCR_TIMEOUT_MS, 10) || env.bccr.timeoutMs || 8000
  };
}

async function fetchIndicator(indicatorCode, dateStr) {
  const cfg = getBccrRuntimeConfig();
  const params = new URLSearchParams({
    Indicador: String(indicatorCode),
    FechaInicio: dateStr,
    FechaFinal: dateStr,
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
    const val = parseXmlValue(xml);
    if (!val) {
      throw new Error('Valor BCCR no disponible en XML');
    }
    return val;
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
  const hasCredentials = Boolean(cfg.email && cfg.token);

  if (!hasCredentials) {
    const fallbackData = memoryCache?.data || {
      source: 'BCCR (Referencia local sin credenciales configuradas)',
      currencyPair: 'USD/CRC',
      buyRate: 503.25,
      sellRate: 510.40,
      referenceDate: new Date().toISOString().slice(0, 10),
      updatedAt: new Date().toISOString(),
      isLive: false,
      isCached: Boolean(memoryCache),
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
    const dateStr = buildBccrDate();
    const [buyRate, sellRate] = await Promise.all([
      fetchIndicator(317, dateStr),
      fetchIndicator(318, dateStr)
    ]);

    const result = {
      source: 'Banco Central de Costa Rica (BCCR)',
      currencyPair: 'USD/CRC',
      buyRate: Number(buyRate.toFixed(2)),
      sellRate: Number(sellRate.toFixed(2)),
      referenceDate: new Date().toISOString().slice(0, 10),
      updatedAt: new Date().toISOString(),
      isLive: true,
      isCached: false,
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
      summary: `Compra ${result.buyRate} / Venta ${result.sellRate}`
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
        isCached: true,
        warning: 'Servicio BCCR no disponible temporalmente. Se muestra la última cotización válida en caché.'
      };
    }

    return {
      source: 'BCCR (Respaldo ante indisponibilidad)',
      currencyPair: 'USD/CRC',
      buyRate: 503.25,
      sellRate: 510.40,
      referenceDate: new Date().toISOString().slice(0, 10),
      updatedAt: new Date().toISOString(),
      isLive: false,
      isCached: false,
      warning: `No fue posible conectar con BCCR (${err.message}). Se muestra valor referencial.`
    };
  }
}

function clearBccrCache() {
  memoryCache = null;
}

module.exports = {
  getExchangeRate,
  clearBccrCache,
  parseXmlValue
};
