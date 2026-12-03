const env = require('../../../config/env');
const models = require('../../../models');
const AppError = require('../../../utils/AppError');
const bccrService = require('../bccrService');
const PaginasWebProvider = require('./providers/PaginasWebProvider');
const FrankfurterProvider = require('./providers/FrankfurterProvider');
const BccrProvider = require('./providers/BccrProvider');
const { normalizeExchangeRate } = require('./exchangeRateNormalizer');
const {
  parseProviderDateToIso,
  computeIsStale,
  sanitizeText
} = require('./exchangeRateValidator');
const {
  getFromMemoryCache,
  setInMemoryCache,
  clearMemoryCache,
  saveRateSnapshot,
  getLatestStoredBuySell,
  getStoredRateByDate,
  getRateHistory
} = require('./exchangeRateCache');

const inFlightRequests = new Map();

function getRuntimeExchangeConfig() {
  const rawProvider = process.env.EXCHANGE_RATE_PROVIDER !== undefined
    ? process.env.EXCHANGE_RATE_PROVIDER
    : env.exchangeRate.provider;
  const provider = String(rawProvider || 'paginasweb').trim().toLowerCase() || 'paginasweb';

  const apiUrl = String(
    process.env.EXCHANGE_RATE_API_URL !== undefined
      ? process.env.EXCHANGE_RATE_API_URL
      : env.exchangeRate.apiUrl
  ).trim() || PaginasWebProvider.DEFAULT_PAGINASWEB_URL;

  const referenceApiUrl = String(
    process.env.EXCHANGE_RATE_REFERENCE_API_URL !== undefined
      ? process.env.EXCHANGE_RATE_REFERENCE_API_URL
      : env.exchangeRate.referenceApiUrl
  ).trim() || FrankfurterProvider.DEFAULT_FRANKFURTER_V2_URL;

  const timeoutMs = Number.parseInt(process.env.EXCHANGE_RATE_TIMEOUT_MS, 10)
    || env.exchangeRate.timeoutMs
    || 8000;

  const cacheTtlMinutes = Number.parseInt(process.env.EXCHANGE_RATE_CACHE_TTL_MINUTES, 10)
    || env.exchangeRate.cacheTtlMinutes
    || 60;

  const allowReferenceRate = process.env.EXCHANGE_RATE_ALLOW_REFERENCE_RATE !== undefined
    ? process.env.EXCHANGE_RATE_ALLOW_REFERENCE_RATE !== 'false'
    : env.exchangeRate.allowReferenceRate;

  const maxRetries = process.env.EXCHANGE_RATE_MAX_RETRIES !== undefined
    ? Number.parseInt(process.env.EXCHANGE_RATE_MAX_RETRIES, 10)
    : env.exchangeRate.maxRetries;

  return {
    provider,
    apiUrl,
    referenceApiUrl,
    timeoutMs,
    cacheTtlMinutes,
    cacheTtlMs: Math.max(1, cacheTtlMinutes) * 60 * 1000,
    allowReferenceRate,
    maxRetries: Number.isNaN(maxRetries) ? 1 : Math.max(0, Math.min(2, maxRetries))
  };
}

async function logExternalCall({ businessId, provider, endpointCode, statusCode, durationMs, outcome, summary }) {
  try {
    await models.ExternalApiLog.create({
      business_id: businessId ? Number(businessId) : null,
      provider: sanitizeText(provider, 40) || 'ExchangeRate',
      endpoint_code: sanitizeText(endpointCode, 80) || 'GET /rates',
      status_code: Number.isFinite(Number(statusCode)) ? Number(statusCode) : 200,
      duration_ms: Math.max(0, Math.round(Number(durationMs) || 0)),
      outcome: sanitizeText(outcome, 30) || 'unknown',
      summary: summary ? sanitizeText(summary, 250) : null
    });
  } catch {
    // Non-blocking audit log
  }
}

function runDeduplicated(key, fn) {
  if (inFlightRequests.has(key)) {
    return inFlightRequests.get(key);
  }
  const promise = Promise.resolve()
    .then(fn)
    .finally(() => {
      inFlightRequests.delete(key);
    });
  inFlightRequests.set(key, promise);
  return promise;
}

async function executeGetCurrentRates({ businessId = null, forceRefresh = false } = {}) {
  const cfg = getRuntimeExchangeConfig();

  // Preserve full compatibility with legacy BCCR WS adapter when explicitly selected
  if (cfg.provider === 'bccr') {
    const legacy = await BccrProvider.fetchViaLegacyBccr({ businessId, forceRefresh });
    if (legacy && legacy.isLive && legacy.buy && legacy.sell && legacy.date) {
      await saveRateSnapshot({
        businessId,
        normalized: legacy,
        rawMetadata: { adapter: 'bccr_ws' }
      });
    }
    return legacy;
  }

  // Memory TTL cache check (only for current rates, never for historical queries)
  if (!forceRefresh) {
    const memHit = getFromMemoryCache({
      businessId,
      provider: cfg.provider,
      ttlMs: cfg.cacheTtlMs
    });
    if (memHit) {
      const staleNow = computeIsStale({
        rateDate: memHit.date,
        fetchedAt: memHit.fetchedAt,
        ttlMs: cfg.cacheTtlMs,
        isStoredFallback: false
      });
      return normalizeExchangeRate({
        ...memHit,
        isLive: false,
        isCached: true,
        isStale: staleNow,
        status: 'cached'
      });
    }
  }

  let primaryError = null;

  // Scenario A — Primary provider (PaginasWeb) available
  try {
    const live = await PaginasWebProvider.fetchCurrent({
      apiUrl: cfg.apiUrl,
      timeoutMs: cfg.timeoutMs,
      maxRetries: cfg.maxRetries
    });

    const stale = computeIsStale({
      rateDate: live.date,
      fetchedAt: live.fetchedAt,
      ttlMs: cfg.cacheTtlMs,
      isStoredFallback: false
    });

    const staleWarning = stale
      ? `La fuente principal respondió con fecha ${live.date}, anterior a la última actualización esperada.`
      : null;

    const draftNormalized = normalizeExchangeRate({
      buy: live.buy,
      sell: live.sell,
      referenceRate: null,
      date: live.date,
      source: live.source,
      fetchedAt: live.fetchedAt,
      isLive: true,
      isStale: stale,
      isCached: false,
      status: 'success',
      warning: staleWarning
    });

    const saved = await saveRateSnapshot({
      businessId,
      normalized: draftNormalized,
      rawMetadata: { attempts: live.attempts, durationMs: live.durationMs }
    });

    const finalNormalized = normalizeExchangeRate({
      ...draftNormalized,
      id: saved?.id || null
    });

    setInMemoryCache({
      businessId,
      provider: cfg.provider,
      data: finalNormalized
    });

    await logExternalCall({
      businessId,
      provider: 'PaginasWeb',
      endpointCode: live.endpointCode,
      statusCode: live.statusCode || 200,
      durationMs: live.durationMs,
      outcome: 'success',
      summary: `Compra ${finalNormalized.buy} / Venta ${finalNormalized.sell} (${finalNormalized.date})`
    });

    return finalNormalized;
  } catch (err) {
    primaryError = err;
    await logExternalCall({
      businessId,
      provider: 'PaginasWeb',
      endpointCode: 'GET /api',
      statusCode: err.statusCode || 502,
      durationMs: 0,
      outcome: err.code === 'PROVIDER_TIMEOUT' ? 'timeout' : 'error',
      summary: err.message
    });
  }

  // Scenario B — Primary unavailable -> retrieve latest valid buy/sell stored in MySQL for this tenant
  const stored = await getLatestStoredBuySell({ businessId });
  if (stored) {
    await logExternalCall({
      businessId,
      provider: 'MySQLCache',
      endpointCode: 'SELECT exchange_rates (latest)',
      statusCode: 200,
      durationMs: 0,
      outcome: 'fallback_mysql_cache',
      summary: `Respaldo BD (${stored.source} ${stored.date}): Compra ${stored.buy} / Venta ${stored.sell}`
    });

    return normalizeExchangeRate({
      id: stored.id,
      buy: stored.buy,
      sell: stored.sell,
      referenceRate: null,
      date: stored.date,
      source: stored.source,
      fetchedAt: stored.fetchedAt,
      isLive: false,
      isStale: true,
      isCached: true,
      status: 'cached_fallback',
      warning: `Fuente principal no disponible (${sanitizeText(primaryError?.message, 90)}). Se muestra el último registro válido almacenado (${stored.date}); puede estar desactualizado.`
    });
  }

  // Scenario C — Primary & MySQL cache unavailable -> Frankfurter reference rate ONLY (never buy/sell)
  if (cfg.allowReferenceRate) {
    try {
      const ref = await FrankfurterProvider.fetchReference({
        referenceApiUrl: cfg.referenceApiUrl,
        timeoutMs: cfg.timeoutMs,
        maxRetries: cfg.maxRetries
      });

      const refStale = computeIsStale({
        rateDate: ref.date,
        fetchedAt: ref.fetchedAt,
        ttlMs: cfg.cacheTtlMs,
        isStoredFallback: false
      });

      const draftRef = normalizeExchangeRate({
        buy: null,
        sell: null,
        referenceRate: ref.referenceRate,
        date: ref.date,
        source: 'frankfurter',
        fetchedAt: ref.fetchedAt,
        isLive: false,
        isStale: refStale,
        isCached: false,
        status: 'reference_only',
        warning: 'Fuente principal sin disponibilidad ni respaldo local. Se muestra únicamente una tasa referencial internacional (Frankfurter); NO corresponde a compra ni venta oficial.'
      });

      const savedRef = await saveRateSnapshot({
        businessId,
        normalized: draftRef,
        rawMetadata: { attempts: ref.attempts, durationMs: ref.durationMs }
      });

      await logExternalCall({
        businessId,
        provider: 'Frankfurter',
        endpointCode: ref.endpointCode,
        statusCode: ref.statusCode || 200,
        durationMs: ref.durationMs,
        outcome: 'reference_only',
        summary: `Referencia USD/CRC ${draftRef.referenceRate} (${draftRef.date})`
      });

      return normalizeExchangeRate({
        ...draftRef,
        id: savedRef?.id || null
      });
    } catch (refErr) {
      await logExternalCall({
        businessId,
        provider: 'Frankfurter',
        endpointCode: 'GET /v2/rate/USD/CRC',
        statusCode: refErr.statusCode || 502,
        durationMs: 0,
        outcome: refErr.code === 'PROVIDER_TIMEOUT' ? 'timeout' : 'error',
        summary: refErr.message
      });
    }
  }

  // Scenario D — All providers & cache unavailable -> controlled non-blocking response
  return normalizeExchangeRate({
    buy: null,
    sell: null,
    referenceRate: null,
    date: null,
    source: 'none',
    fetchedAt: new Date().toISOString(),
    isLive: false,
    isStale: false,
    isCached: false,
    status: 'unavailable',
    errorCode: primaryError?.code || 'EXCHANGE_RATE_UNAVAILABLE',
    warning: 'El servicio de tipo de cambio no está disponible temporalmente y no existen tasas almacenadas para esta empresa. Intente nuevamente más tarde.'
  });
}

async function getCurrentRates({ businessId = null, forceRefresh = false } = {}) {
  const cfg = getRuntimeExchangeConfig();
  const dedupKey = `current:${businessId ? Number(businessId) : 'global'}:${cfg.provider}:${forceRefresh ? 'refresh' : 'cached'}`;
  return await runDeduplicated(dedupKey, () => executeGetCurrentRates({ businessId, forceRefresh }));
}

async function getHistoricalRates(date, { businessId = null } = {}) {
  const isoDate = parseProviderDateToIso(date);
  if (!isoDate) {
    throw AppError.badRequest('Debe indicar una fecha válida en formato YYYY-MM-DD o DD/MM/YYYY.', 'INVALID_DATE');
  }

  const cfg = getRuntimeExchangeConfig();
  const dedupKey = `historical:${businessId ? Number(businessId) : 'global'}:${isoDate}`;

  return await runDeduplicated(dedupKey, async () => {
    try {
      const hist = await PaginasWebProvider.fetchHistorical(isoDate, {
        apiUrl: cfg.apiUrl,
        timeoutMs: cfg.timeoutMs,
        maxRetries: cfg.maxRetries
      });

      const draft = normalizeExchangeRate({
        buy: hist.buy,
        sell: hist.sell,
        referenceRate: null,
        date: hist.date,
        source: hist.source,
        fetchedAt: hist.fetchedAt,
        isLive: true,
        isStale: false,
        isCached: false,
        status: 'success',
        warning: hist.date !== isoDate
          ? `Para la fecha consultada (${isoDate}) el proveedor reportó la cotización vigente del ${hist.date}.`
          : null
      });

      const saved = await saveRateSnapshot({
        businessId,
        normalized: draft,
        rawMetadata: { requestedDate: isoDate, historical: true }
      });

      await logExternalCall({
        businessId,
        provider: 'PaginasWeb',
        endpointCode: hist.endpointCode,
        statusCode: hist.statusCode || 200,
        durationMs: hist.durationMs,
        outcome: 'success',
        summary: `Histórico ${isoDate} -> ${draft.date}: Compra ${draft.buy} / Venta ${draft.sell}`
      });

      return normalizeExchangeRate({
        ...draft,
        id: saved?.id || null
      });
    } catch (err) {
      await logExternalCall({
        businessId,
        provider: 'PaginasWeb',
        endpointCode: 'GET /api/dd/mm/yyyy',
        statusCode: err.statusCode || 502,
        durationMs: 0,
        outcome: err.code === 'PROVIDER_TIMEOUT' ? 'timeout' : 'error',
        summary: `Histórico ${isoDate}: ${err.message}`
      });

      const storedDate = await getStoredRateByDate({ businessId, date: isoDate });
      if (storedDate) {
        return normalizeExchangeRate({
          id: storedDate.id,
          buy: storedDate.buy,
          sell: storedDate.sell,
          referenceRate: null,
          date: storedDate.date,
          source: storedDate.source,
          fetchedAt: storedDate.fetchedAt,
          isLive: false,
          isStale: false,
          isCached: true,
          status: 'cached_fallback',
          warning: `Se recuperó el registro histórico almacenado localmente para ${isoDate}.`
        });
      }

      if (cfg.allowReferenceRate) {
        try {
          const ref = await FrankfurterProvider.fetchReference({
            referenceApiUrl: cfg.referenceApiUrl,
            date: isoDate,
            timeoutMs: cfg.timeoutMs,
            maxRetries: cfg.maxRetries
          });

          return normalizeExchangeRate({
            buy: null,
            sell: null,
            referenceRate: ref.referenceRate,
            date: ref.date,
            source: 'frankfurter',
            fetchedAt: ref.fetchedAt,
            isLive: false,
            isStale: false,
            isCached: false,
            status: 'reference_only',
            warning: `Compra/venta no disponibles para ${isoDate}. Se entrega únicamente tasa referencial internacional (Frankfurter).`
          });
        } catch {
          // Proceed to controlled no_data response
        }
      }

      return normalizeExchangeRate({
        buy: null,
        sell: null,
        referenceRate: null,
        date: isoDate,
        source: 'none',
        fetchedAt: new Date().toISOString(),
        isLive: false,
        isStale: false,
        isCached: false,
        status: 'no_data',
        errorCode: 'HISTORICAL_RATE_UNAVAILABLE',
        warning: `No se encontraron datos de tipo de cambio para la fecha ${isoDate}.`
      });
    }
  });
}

async function getProviderHealth({ businessId = null } = {}) {
  const cfg = getRuntimeExchangeConfig();
  const bccrCfg = BccrProvider.getConfigStatus();
  const where = businessId ? { business_id: Number(businessId) } : {};

  const recentLogs = await models.ExternalApiLog.findAll({
    where,
    order: [['created_at', 'DESC']],
    limit: 30
  });

  const lastLogFor = (provName) => {
    const entry = recentLogs.find(l => String(l.provider).toLowerCase() === provName.toLowerCase());
    if (!entry) return null;
    return {
      statusCode: entry.status_code,
      durationMs: entry.duration_ms,
      outcome: entry.outcome,
      summary: entry.summary,
      createdAt: entry.createdAt || entry.created_at
    };
  };

  return {
    activeProvider: cfg.provider,
    allowReferenceRate: cfg.allowReferenceRate,
    cacheTtlMinutes: cfg.cacheTtlMinutes,
    providers: [
      {
        code: 'paginasweb',
        role: 'primary_buy_sell',
        requiresCredentials: false,
        ConfiguredUrlHost: 'tipodecambio.paginasweb.cr',
        continuityNotice: 'Fuente réplica de datos BCCR; continuidad posterior al 2026-12-04 sujeta a verificación operativa.',
        lastCheck: lastLogFor('PaginasWeb')
      },
      {
        code: 'frankfurter',
        role: 'secondary_reference_only',
        requiresCredentials: false,
        enabled: cfg.allowReferenceRate,
        ConfiguredUrlHost: 'api.frankfurter.dev/v2',
        limitation: 'Entrega únicamente tasa referencial internacional; nunca sustituye compra ni venta.',
        lastCheck: lastLogFor('Frankfurter')
      },
      {
        code: 'bccr',
        role: 'legacy_optional_adapter',
        requiresCredentials: true,
        configured: bccrCfg.configured,
        lastCheck: lastLogFor('BCCR')
      }
    ]
  };
}

async function getRateStatus({ businessId = null } = {}) {
  const cfg = getRuntimeExchangeConfig();
  const latestStored = await getLatestStoredBuySell({ businessId });
  const health = await getProviderHealth({ businessId });

  return {
    activeProvider: cfg.provider,
    cacheTtlMinutes: cfg.cacheTtlMinutes,
    timeoutMs: cfg.timeoutMs,
    allowReferenceRate: cfg.allowReferenceRate,
    hasStoredFallback: Boolean(latestStored),
    latestStored: latestStored
      ? {
          id: latestStored.id,
          buy: latestStored.buy,
          sell: latestStored.sell,
          date: latestStored.date,
          source: latestStored.source,
          fetchedAt: latestStored.fetchedAt
        }
      : null,
    providerHealth: health
  };
}

function clearCache() {
  clearMemoryCache();
  bccrService.clearBccrCache();
}

module.exports = {
  getRuntimeExchangeConfig,
  getCurrentRates,
  getHistoricalRates,
  getRateHistory,
  getRateStatus,
  getProviderHealth,
  clearCache
};
