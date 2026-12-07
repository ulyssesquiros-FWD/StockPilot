const crypto = require('crypto');
const { Op } = require('sequelize');
const models = require('../../models');
const AppError = require('../../utils/AppError');
const { recordAudit } = require('../auditService');
const {
  round8,
  findEffectivePricing,
  calculateUsageCost,
  buildCostExplanation
} = require('./aiPricingService');
const {
  emitUsageRecorded,
  getCachedSummary,
  setCachedSummary
} = require('./aiUsageEvents');
const { getLatestStoredBuySell } = require('../integrations/exchangeRates/exchangeRateCache');
const exchangeRateService = require('../integrations/exchangeRates/exchangeRateService');
const { buildCsvReport } = require('../reports/csvReportService');
const { buildExcelReport } = require('../reports/excelReportService');

const CANONICAL_FEATURES = [
  'assistant_chat',
  'welcome_briefing',
  'report_pdf',
  'report_xlsx',
  'report_csv',
  'orchestrator',
  'specialist_agent',
  'provider_health_check',
  'other'
];

const FEATURE_LABELS = {
  assistant_chat: 'Conversaciones con el asistente',
  welcome_briefing: 'Bienvenida inteligente de 72 horas',
  report_pdf: 'Generación de informes PDF',
  report_xlsx: 'Generación de informes Excel',
  report_csv: 'Generación de informes CSV',
  orchestrator: 'Ejecuciones del orquestador',
  specialist_agent: 'Ejecuciones de agentes especializados',
  provider_health_check: 'Verificación de conectividad IA',
  other: 'Otras funcionalidades de IA'
};

function sanitizeShortError(text) {
  if (!text) return null;
  return String(text)
    .replace(/sk-[a-zA-Z0-9_-]{12,}/g, '[API_KEY_REDACTED]')
    .replace(/Bearer\s+[a-zA-Z0-9._-]{10,}/gi, 'Bearer [TOKEN_REDACTED]')
    .slice(0, 250);
}

function getCostaRicaOffsetMs() {
  // Costa Rica is permanently UTC-6 (no DST)
  return -6 * 60 * 60 * 1000;
}

function getCostaRicaDateParts(date = new Date()) {
  const shifted = new Date(new Date(date).getTime() + getCostaRicaOffsetMs());
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(), // 0-indexed
    day: shifted.getUTCDate(),
    dayOfWeek: shifted.getUTCDay()
  };
}

function makeCostaRicaBoundary(year, month, day, endOfDay = false) {
  const utcMs = Date.UTC(
    year,
    month,
    day,
    endOfDay ? 23 : 0,
    endOfDay ? 59 : 0,
    endOfDay ? 59 : 0,
    endOfDay ? 999 : 0
  ) - getCostaRicaOffsetMs();
  return new Date(utcMs);
}

function toCostaRicaDayKey(date) {
  const p = getCostaRicaDateParts(date);
  return `${p.year}-${String(p.month + 1).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

function toCostaRicaMonthKey(date) {
  const p = getCostaRicaDateParts(date);
  return `${p.year}-${String(p.month + 1).padStart(2, '0')}`;
}

function resolveDateRange({ preset = '30d', startDate = null, endDate = null } = {}) {
  const now = new Date();
  const cr = getCostaRicaDateParts(now);

  let from;
  let to;
  let normalizedPreset = String(preset || '30d');

  if (normalizedPreset === 'custom' || (startDate && endDate)) {
    const parsedFrom = startDate ? new Date(`${String(startDate).slice(0, 10)}T00:00:00-06:00`) : makeCostaRicaBoundary(cr.year, cr.month, cr.day, false);
    const parsedTo = endDate ? new Date(`${String(endDate).slice(0, 10)}T23:59:59.999-06:00`) : now;
    if (Number.isNaN(parsedFrom.getTime()) || Number.isNaN(parsedTo.getTime())) {
      throw AppError.unprocessable('Rango de fechas inválido.');
    }
    if (parsedTo < parsedFrom) {
      throw AppError.unprocessable('La fecha final no puede ser anterior a la fecha inicial.');
    }
    from = parsedFrom;
    to = parsedTo;
    normalizedPreset = 'custom';
  } else if (normalizedPreset === 'today') {
    from = makeCostaRicaBoundary(cr.year, cr.month, cr.day, false);
    to = makeCostaRicaBoundary(cr.year, cr.month, cr.day, true);
  } else if (normalizedPreset === '7d') {
    const startRef = new Date(makeCostaRicaBoundary(cr.year, cr.month, cr.day, false).getTime() - 6 * 86400000);
    from = startRef;
    to = makeCostaRicaBoundary(cr.year, cr.month, cr.day, true);
  } else if (normalizedPreset === 'this_month') {
    from = makeCostaRicaBoundary(cr.year, cr.month, 1, false);
    to = makeCostaRicaBoundary(cr.year, cr.month, cr.day, true);
  } else if (normalizedPreset === 'last_month') {
    const prevMonthYear = cr.month === 0 ? cr.year - 1 : cr.year;
    const prevMonth = cr.month === 0 ? 11 : cr.month - 1;
    const lastDayPrevMonth = new Date(Date.UTC(cr.year, cr.month, 0)).getUTCDate();
    from = makeCostaRicaBoundary(prevMonthYear, prevMonth, 1, false);
    to = makeCostaRicaBoundary(prevMonthYear, prevMonth, lastDayPrevMonth, true);
  } else {
    // default 30d
    normalizedPreset = '30d';
    from = new Date(makeCostaRicaBoundary(cr.year, cr.month, cr.day, false).getTime() - 29 * 86400000);
    to = makeCostaRicaBoundary(cr.year, cr.month, cr.day, true);
  }

  const durationMs = Math.max(86400000, to.getTime() - from.getTime() + 1);
  const prevTo = new Date(from.getTime() - 1);
  const prevFrom = new Date(prevTo.getTime() - durationMs + 1);

  return {
    preset: normalizedPreset,
    from,
    to,
    prevFrom,
    prevTo
  };
}

function getFixedPeriodBoundaries() {
  const now = new Date();
  const cr = getCostaRicaDateParts(now);

  const todayStart = makeCostaRicaBoundary(cr.year, cr.month, cr.day, false);
  const todayEnd = makeCostaRicaBoundary(cr.year, cr.month, cr.day, true);

  // Costa Rica business week (Monday start)
  const diffToMonday = cr.dayOfWeek === 0 ? 6 : cr.dayOfWeek - 1;
  const weekStart = new Date(todayStart.getTime() - diffToMonday * 86400000);
  const monthStart = makeCostaRicaBoundary(cr.year, cr.month, 1, false);

  return { now, todayStart, todayEnd, weekStart, monthStart };
}

function userCanSeeTenantDetail(user) {
  if (!user) return false;
  if (String(user.role || '').toLowerCase() === 'admin') return true;
  const perms = new Set(user.permissions || []);
  return perms.has('ai_usage:detail');
}

function buildBaseScopeWhere(businessId, user, filters = {}) {
  const where = { business_id: Number(businessId) };

  if (!userCanSeeTenantDetail(user)) {
    where.user_id = Number(user.id);
  } else if (filters.userId) {
    where.user_id = Number(filters.userId);
  }

  if (filters.provider) {
    where.provider = String(filters.provider).trim().toLowerCase();
  }
  if (filters.model) {
    where.model = String(filters.model).trim();
  }
  if (filters.feature) {
    where.feature = String(filters.feature).trim();
  }
  if (filters.agentId) {
    where.agent_id = String(filters.agentId).trim().toUpperCase();
  }
  if (filters.status) {
    where.status = String(filters.status).trim();
  }

  return where;
}

async function getExchangeRateContext(businessId) {
  try {
    const stored = await getLatestStoredBuySell({ businessId });
    if (stored && stored.sell) {
      return {
        available: true,
        currency: 'CRC',
        buyRate: stored.buy ? Number(stored.buy) : null,
        sellRate: Number(stored.sell),
        appliedRate: Number(stored.sell),
        rateDate: stored.date,
        source: stored.source || 'StockPilot ExchangeRate DB',
        isLive: false
      };
    }

    if (process.env.NODE_ENV !== 'test') {
      const live = await exchangeRateService.getCurrentRates({ businessId, forceRefresh: false });
      if (live && (live.sell || live.referenceRate || live.buy)) {
        const appliedRate = Number(live.sell || live.referenceRate || live.buy);
        return {
          available: Number.isFinite(appliedRate) && appliedRate > 0,
          currency: 'CRC',
          buyRate: live.buy ? Number(live.buy) : null,
          sellRate: live.sell ? Number(live.sell) : null,
          appliedRate,
          rateDate: live.date || null,
          source: live.source || 'BCCR / Proveedor Divisas',
          isLive: Boolean(live.isLive)
        };
      }
    }
  } catch {
    // Honest fallback when exchange rate is unavailable
  }

  return {
    available: false,
    currency: 'CRC',
    buyRate: null,
    sellRate: null,
    appliedRate: null,
    rateDate: null,
    source: null,
    isLive: false
  };
}

function toCrc(usdAmount, rateCtx) {
  if (usdAmount === null || usdAmount === undefined || !rateCtx?.available || !rateCtx?.appliedRate) {
    return null;
  }
  return Number((Number(usdAmount) * Number(rateCtx.appliedRate)).toFixed(2));
}

function normalizeUsageFields(rawUsage = {}) {
  const hasUsage = rawUsage && typeof rawUsage === 'object' && (
    rawUsage.prompt_tokens !== undefined ||
    rawUsage.completion_tokens !== undefined ||
    rawUsage.total_tokens !== undefined ||
    rawUsage.inputTokens !== undefined ||
    rawUsage.outputTokens !== undefined
  );

  if (!hasUsage) {
    return {
      usageSource: 'usage_unavailable',
      inputTokens: null,
      outputTokens: null,
      cachedInputTokens: null,
      reasoningTokens: null,
      totalTokens: null
    };
  }

  const inputRaw = rawUsage.prompt_tokens ?? rawUsage.inputTokens ?? null;
  const outputRaw = rawUsage.completion_tokens ?? rawUsage.outputTokens ?? null;
  const cachedRaw =
    rawUsage.prompt_cache_hit_tokens ??
    rawUsage.prompt_tokens_details?.cached_tokens ??
    rawUsage.cachedInputTokens ??
    null;
  const reasoningRaw =
    rawUsage.completion_tokens_details?.reasoning_tokens ??
    rawUsage.reasoning_tokens ??
    rawUsage.reasoningTokens ??
    null;

  const inputTokens = inputRaw !== null && Number.isFinite(Number(inputRaw)) ? Math.max(0, Math.round(Number(inputRaw))) : null;
  const outputTokens = outputRaw !== null && Number.isFinite(Number(outputRaw)) ? Math.max(0, Math.round(Number(outputRaw))) : null;
  const cachedInputTokens = cachedRaw !== null && Number.isFinite(Number(cachedRaw)) ? Math.max(0, Math.round(Number(cachedRaw))) : null;
  const reasoningTokens = reasoningRaw !== null && Number.isFinite(Number(reasoningRaw)) ? Math.max(0, Math.round(Number(reasoningRaw))) : null;

  const totalRaw = rawUsage.total_tokens ?? rawUsage.totalTokens ?? null;
  const totalTokens = totalRaw !== null && Number.isFinite(Number(totalRaw))
    ? Math.max(0, Math.round(Number(totalRaw)))
    : (inputTokens !== null && outputTokens !== null ? inputTokens + outputTokens : null);

  if (inputTokens === null && outputTokens === null && totalTokens === null) {
    return {
      usageSource: 'usage_unavailable',
      inputTokens: null,
      outputTokens: null,
      cachedInputTokens: null,
      reasoningTokens: null,
      totalTokens: null
    };
  }

  return {
    usageSource: 'provider_reported',
    inputTokens,
    outputTokens,
    cachedInputTokens,
    reasoningTokens,
    totalTokens
  };
}

async function recordProviderUsage(entry) {
  if (!entry || !entry.businessId) return null;

  const requestId = String(entry.requestId || crypto.randomUUID());
  const existing = await models.AiUsageLog.findOne({ where: { request_id: requestId } });
  if (existing) {
    return existing;
  }

  const provider = String(entry.provider || 'deepseek').trim().toLowerCase();
  const model = String(entry.model || 'unknown').trim();
  const startedAt = entry.startedAt ? new Date(entry.startedAt) : new Date();
  const completedAt = entry.completedAt ? new Date(entry.completedAt) : new Date();
  const usage = normalizeUsageFields(entry.rawUsage);

  const pricing = usage.usageSource === 'provider_reported'
    ? await findEffectivePricing({ businessId: entry.businessId, provider, model, atDate: startedAt })
    : null;
  const cost = calculateUsageCost({ usage, pricing });

  let status = 'completed';
  if (entry.failed) {
    status = 'failed';
  } else if (usage.usageSource !== 'provider_reported') {
    status = 'usage_unavailable';
  }

  const feature = CANONICAL_FEATURES.includes(entry.feature) ? entry.feature : 'other';

  try {
    const created = await models.AiUsageLog.create({
      business_id: Number(entry.businessId),
      user_id: entry.userId ? Number(entry.userId) : null,
      conversation_id: entry.conversationId ? Number(entry.conversationId) : null,
      message_id: entry.messageId ? Number(entry.messageId) : null,
      request_id: requestId,
      parent_request_id: entry.parentRequestId ? String(entry.parentRequestId) : requestId,
      agent_id: entry.agentId ? String(entry.agentId).toUpperCase() : null,
      feature,
      execution_type: entry.executionType || 'direct_agent',
      provider,
      model,
      attempt_number: Math.max(1, Number(entry.attemptNumber || 1)),
      is_retry: Boolean(entry.isRetry),
      input_tokens: usage.inputTokens,
      output_tokens: usage.outputTokens,
      cached_input_tokens: usage.cachedInputTokens,
      reasoning_tokens: usage.reasoningTokens,
      total_tokens: usage.totalTokens,
      input_cost: cost.inputCost,
      output_cost: cost.outputCost,
      cache_cost: cost.cacheCost,
      reasoning_cost: cost.reasoningCost,
      total_cost: cost.totalCost,
      currency: cost.currency,
      pricing_id: cost.pricingId,
      pricing_version: cost.pricingVersion,
      pricing_status: cost.pricingStatus,
      input_price_snapshot: cost.inputPriceSnapshot,
      output_price_snapshot: cost.outputPriceSnapshot,
      cached_input_price_snapshot: cost.cachedInputPriceSnapshot,
      reasoning_price_snapshot: cost.reasoningPriceSnapshot,
      usage_source: usage.usageSource,
      status,
      http_status: entry.httpStatus ?? null,
      error_message: sanitizeShortError(entry.errorMessage),
      latency_ms: entry.latencyMs !== undefined && entry.latencyMs !== null ? Math.max(0, Math.round(Number(entry.latencyMs))) : null,
      started_at: startedAt,
      completed_at: completedAt
    });

    emitUsageRecorded(entry.businessId, {
      usageLogId: Number(created.id),
      conversationId: created.conversation_id ? Number(created.conversation_id) : null,
      parentRequestId: created.parent_request_id,
      feature: created.feature,
      agentId: created.agent_id,
      model: created.model,
      totalTokens: created.total_tokens,
      totalCostUsd: created.total_cost !== null ? Number(created.total_cost) : null
    });

    return created;
  } catch (err) {
    // Handle concurrent race on unique request_id idempotently
    const dup = await models.AiUsageLog.findOne({ where: { request_id: requestId } });
    if (dup) return dup;
    throw err;
  }
}

async function attachMessageId(usageLogId, businessId, messageId) {
  if (!usageLogId || !businessId || !messageId) return;
  await models.AiUsageLog.update(
    { message_id: Number(messageId) },
    { where: { id: Number(usageLogId), business_id: Number(businessId) } }
  );
}

function aggregateRows(rows, rateCtx = null) {
  let calls = 0;
  let reportedCalls = 0;
  let usageUnavailableCalls = 0;
  let failedCalls = 0;
  let unconfiguredCostCalls = 0;

  let inputTokens = 0;
  let outputTokens = 0;
  let cachedInputTokens = 0;
  let reasoningTokens = 0;
  let totalTokens = 0;
  let hasAnyCachedTokens = false;
  let hasAnyReasoningTokens = false;

  let inputCostUsd = 0;
  let outputCostUsd = 0;
  let cacheCostUsd = 0;
  let reasoningCostUsd = 0;
  let totalCostUsd = 0;
  let hasAnyConfiguredCost = false;

  const modelCounts = new Map();
  const providerCounts = new Map();
  let lastUpdatedAt = null;

  for (const r of rows) {
    calls += 1;
    if (r.status === 'failed') failedCalls += 1;
    if (r.usage_source === 'provider_reported') {
      reportedCalls += 1;
    } else {
      usageUnavailableCalls += 1;
    }

    if (r.pricing_status === 'unconfigured' && r.usage_source === 'provider_reported') {
      unconfiguredCostCalls += 1;
    }

    if (r.input_tokens !== null && r.input_tokens !== undefined) inputTokens += Number(r.input_tokens);
    if (r.output_tokens !== null && r.output_tokens !== undefined) outputTokens += Number(r.output_tokens);
    if (r.cached_input_tokens !== null && r.cached_input_tokens !== undefined) {
      cachedInputTokens += Number(r.cached_input_tokens);
      hasAnyCachedTokens = true;
    }
    if (r.reasoning_tokens !== null && r.reasoning_tokens !== undefined) {
      reasoningTokens += Number(r.reasoning_tokens);
      hasAnyReasoningTokens = true;
    }
    if (r.total_tokens !== null && r.total_tokens !== undefined) totalTokens += Number(r.total_tokens);

    if (r.pricing_status === 'configured' && r.total_cost !== null && r.total_cost !== undefined) {
      hasAnyConfiguredCost = true;
      inputCostUsd += Number(r.input_cost || 0);
      outputCostUsd += Number(r.output_cost || 0);
      cacheCostUsd += Number(r.cache_cost || 0);
      reasoningCostUsd += Number(r.reasoning_cost || 0);
      totalCostUsd += Number(r.total_cost || 0);
    }

    const mKey = r.model || 'desconocido';
    modelCounts.set(mKey, (modelCounts.get(mKey) || 0) + 1);
    const pKey = r.provider || 'desconocido';
    providerCounts.set(pKey, (providerCounts.get(pKey) || 0) + 1);

    const rowTime = new Date(r.createdAt || r.created_at || r.started_at);
    if (!lastUpdatedAt || rowTime > lastUpdatedAt) lastUpdatedAt = rowTime;
  }

  const primaryModel = [...modelCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const primaryProvider = [...providerCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null;

  const costOut = hasAnyConfiguredCost ? round8(totalCostUsd) : (unconfiguredCostCalls > 0 ? null : 0);
  const avgTokensPerCall = reportedCalls > 0 ? Math.round(totalTokens / reportedCalls) : 0;
  const avgCostPerCallUsd = hasAnyConfiguredCost && reportedCalls > 0 ? round8(totalCostUsd / reportedCalls) : null;

  return {
    calls,
    reportedCalls,
    usageUnavailableCalls,
    failedCalls,
    unconfiguredCostCalls,
    inputTokens,
    outputTokens,
    cachedInputTokens: hasAnyCachedTokens ? cachedInputTokens : null,
    reasoningTokens: hasAnyReasoningTokens ? reasoningTokens : null,
    totalTokens,
    inputCostUsd: hasAnyConfiguredCost ? round8(inputCostUsd) : null,
    outputCostUsd: hasAnyConfiguredCost ? round8(outputCostUsd) : null,
    cacheCostUsd: hasAnyConfiguredCost ? round8(cacheCostUsd) : null,
    reasoningCostUsd: hasAnyConfiguredCost ? round8(reasoningCostUsd) : null,
    totalCostUsd: costOut,
    totalCostCrc: costOut !== null ? toCrc(costOut, rateCtx) : null,
    pricingStatus: unconfiguredCostCalls > 0 && !hasAnyConfiguredCost ? 'unconfigured' : (unconfiguredCostCalls > 0 ? 'partial_unconfigured' : 'configured'),
    avgTokensPerCall,
    avgCostPerCallUsd,
    primaryModel,
    primaryProvider,
    lastUpdatedAt: lastUpdatedAt ? lastUpdatedAt.toISOString() : null
  };
}

function formatUsageRowDto(row, rateCtx = null) {
  const userObj = row.user ? { id: Number(row.user.id), fullName: row.user.full_name } : null;
  const costUsd = row.total_cost !== null && row.total_cost !== undefined ? round8(row.total_cost) : null;
  return {
    id: Number(row.id),
    businessId: Number(row.business_id),
    userId: row.user_id ? Number(row.user_id) : null,
    userName: userObj?.fullName || (row.user_id ? `Usuario #${row.user_id}` : 'Sistema'),
    conversationId: row.conversation_id ? Number(row.conversation_id) : null,
    messageId: row.message_id ? Number(row.message_id) : null,
    requestId: row.request_id,
    parentRequestId: row.parent_request_id,
    agentId: row.agent_id || null,
    feature: row.feature,
    featureLabel: FEATURE_LABELS[row.feature] || row.feature,
    executionType: row.execution_type,
    provider: row.provider,
    model: row.model,
    attemptNumber: Number(row.attempt_number || 1),
    isRetry: Boolean(row.is_retry),
    inputTokens: row.input_tokens !== null && row.input_tokens !== undefined ? Number(row.input_tokens) : null,
    outputTokens: row.output_tokens !== null && row.output_tokens !== undefined ? Number(row.output_tokens) : null,
    cachedInputTokens: row.cached_input_tokens !== null && row.cached_input_tokens !== undefined ? Number(row.cached_input_tokens) : null,
    reasoningTokens: row.reasoning_tokens !== null && row.reasoning_tokens !== undefined ? Number(row.reasoning_tokens) : null,
    totalTokens: row.total_tokens !== null && row.total_tokens !== undefined ? Number(row.total_tokens) : null,
    inputCostUsd: row.input_cost !== null && row.input_cost !== undefined ? round8(row.input_cost) : null,
    outputCostUsd: row.output_cost !== null && row.output_cost !== undefined ? round8(row.output_cost) : null,
    cacheCostUsd: row.cache_cost !== null && row.cache_cost !== undefined ? round8(row.cache_cost) : null,
    reasoningCostUsd: row.reasoning_cost !== null && row.reasoning_cost !== undefined ? round8(row.reasoning_cost) : null,
    totalCostUsd: costUsd,
    totalCostCrc: costUsd !== null ? toCrc(costUsd, rateCtx) : null,
    currency: row.currency || 'USD',
    pricingVersion: row.pricing_version || null,
    pricingStatus: row.pricing_status || 'configured',
    usageSource: row.usage_source,
    status: row.status,
    httpStatus: row.http_status ?? null,
    errorMessage: row.error_message || null,
    latencyMs: row.latency_ms ?? null,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    createdAt: row.createdAt || row.created_at
  };
}

async function getUsageSummary(businessId, user, filters = {}) {
  const isDefaultSummary = !filters.preset && !filters.startDate && !filters.endDate && !filters.provider && !filters.model && !filters.feature && !filters.agentId && !filters.userId;
  const cacheKey = `${Number(businessId)}:${Number(user.id)}:${userCanSeeTenantDetail(user) ? 'detail' : 'self'}:${JSON.stringify(filters)}`;
  if (isDefaultSummary && !filters.bypassCache) {
    const cached = getCachedSummary(cacheKey);
    if (cached) return { ...cached, fromCache: true };
  }

  const rateCtx = await getExchangeRateContext(businessId);
  const { todayStart, todayEnd, weekStart, monthStart } = getFixedPeriodBoundaries();
  const range = resolveDateRange(filters);
  const baseWhere = buildBaseScopeWhere(businessId, user, filters);

  const earliest = new Date(Math.min(monthStart.getTime(), weekStart.getTime(), range.prevFrom.getTime()));
  const latest = new Date(Math.max(todayEnd.getTime(), range.to.getTime()));

  const allRows = await models.AiUsageLog.findAll({
    where: {
      ...baseWhere,
      created_at: { [Op.between]: [earliest, latest] }
    },
    order: [['created_at', 'DESC']]
  });

  const inWindow = (rows, from, to) => rows.filter((r) => {
    const ts = new Date(r.createdAt || r.created_at).getTime();
    return ts >= from.getTime() && ts <= to.getTime();
  });

  const todayRows = inWindow(allRows, todayStart, todayEnd);
  const weekRows = inWindow(allRows, weekStart, todayEnd);
  const monthRows = inWindow(allRows, monthStart, todayEnd);
  const rangeRows = inWindow(allRows, range.from, range.to);
  const prevRows = inWindow(allRows, range.prevFrom, range.prevTo);

  const todayAgg = aggregateRows(todayRows, rateCtx);
  const weekAgg = aggregateRows(weekRows, rateCtx);
  const monthAgg = aggregateRows(monthRows, rateCtx);
  const rangeAgg = aggregateRows(rangeRows, rateCtx);
  const prevAgg = aggregateRows(prevRows, rateCtx);

  const calcDeltaPct = (curr, prev) => {
    if (prev === null || prev === undefined || prev === 0 || curr === null || curr === undefined) return null;
    return Number((((curr - prev) / prev) * 100).toFixed(1));
  };

  const payload = {
    scope: userCanSeeTenantDetail(user) ? 'tenant' : 'user',
    currency: 'USD',
    costDisclaimer: 'Costo estimado de consumo calculado a partir de las tarifas configuradas; no sustituye la facturación oficial del proveedor.',
    exchangeRate: rateCtx,
    range: {
      preset: range.preset,
      from: range.from.toISOString(),
      to: range.to.toISOString(),
      ...rangeAgg
    },
    comparison: prevAgg.calls > 0
      ? {
          available: true,
          previousCalls: prevAgg.calls,
          previousTokens: prevAgg.totalTokens,
          previousCostUsd: prevAgg.totalCostUsd,
          tokensDeltaPct: calcDeltaPct(rangeAgg.totalTokens, prevAgg.totalTokens),
          costDeltaPct: calcDeltaPct(rangeAgg.totalCostUsd, prevAgg.totalCostUsd),
          callsDeltaPct: calcDeltaPct(rangeAgg.calls, prevAgg.calls)
        }
      : { available: false, reason: 'No hay suficientes datos en el período anterior para comparar.' },
    today: todayAgg,
    week: weekAgg,
    month: monthAgg,
    primaryProvider: rangeAgg.primaryProvider || monthAgg.primaryProvider || 'deepseek',
    primaryModel: rangeAgg.primaryModel || monthAgg.primaryModel || null,
    lastUpdatedAt: rangeAgg.lastUpdatedAt || monthAgg.lastUpdatedAt || new Date().toISOString(),
    checkedAt: new Date().toISOString()
  };

  if (isDefaultSummary) {
    setCachedSummary(cacheKey, payload);
  }
  return payload;
}

async function getUsageHistory(businessId, user, filters = {}) {
  const rateCtx = await getExchangeRateContext(businessId);
  const baseWhere = buildBaseScopeWhere(businessId, user, filters);

  if (filters.preset || (filters.startDate && filters.endDate)) {
    const range = resolveDateRange(filters);
    baseWhere.created_at = { [Op.between]: [range.from, range.to] };
  }

  const sortColMap = {
    created_at: 'created_at',
    total_tokens: 'total_tokens',
    total_cost: 'total_cost',
    model: 'model',
    feature: 'feature',
    status: 'status'
  };
  const sortCol = sortColMap[filters.sortBy] || 'created_at';
  const sortDir = String(filters.sortDir || 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  const rows = await models.AiUsageLog.findAll({
    where: baseWhere,
    include: [{ model: models.User, as: 'user', attributes: ['id', 'full_name'] }],
    order: [[sortCol, sortDir], ['id', sortDir]]
  });

  const searchQ = String(filters.search || '').trim().toLowerCase();
  const filtered = searchQ
    ? rows.filter((r) => {
        const hay = [
          r.request_id,
          r.parent_request_id,
          r.provider,
          r.model,
          r.agent_id,
          r.feature,
          FEATURE_LABELS[r.feature],
          r.user?.full_name,
          r.status
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(searchQ);
      })
    : rows;

  const page = Math.max(1, Number(filters.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(filters.limit) || 20));
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const slice = filtered.slice((page - 1) * limit, page * limit);

  return {
    items: slice.map(r => formatUsageRowDto(r, rateCtx)),
    pagination: { page, limit, total, totalPages },
    exchangeRate: rateCtx
  };
}

async function getUsageDetail(businessId, user, usageId) {
  const row = await models.AiUsageLog.findOne({
    where: { id: Number(usageId), business_id: Number(businessId) },
    include: [{ model: models.User, as: 'user', attributes: ['id', 'full_name'] }]
  });

  if (!row) {
    throw AppError.notFound('Registro de consumo IA no encontrado.');
  }

  if (!userCanSeeTenantDetail(user) && Number(row.user_id) !== Number(user.id)) {
    throw AppError.forbidden('No cuenta con permisos para consultar este registro de consumo.');
  }

  const rateCtx = await getExchangeRateContext(businessId);
  const siblings = row.parent_request_id
    ? await models.AiUsageLog.findAll({
        where: {
          business_id: Number(businessId),
          parent_request_id: row.parent_request_id
        },
        include: [{ model: models.User, as: 'user', attributes: ['id', 'full_name'] }],
        order: [['attempt_number', 'ASC'], ['created_at', 'ASC'], ['id', 'ASC']]
      })
    : [row];

  return {
    record: formatUsageRowDto(row, rateCtx),
    costExplanation: buildCostExplanation(row),
    relatedCalls: siblings.map(s => formatUsageRowDto(s, rateCtx)),
    exchangeRate: rateCtx,
    costDisclaimer: 'Costo estimado de consumo calculado a partir de las tarifas configuradas; no sustituye la facturación oficial del proveedor.'
  };
}

async function fetchFilteredRowsForAnalytics(businessId, user, filters = {}) {
  const baseWhere = buildBaseScopeWhere(businessId, user, filters);
  const range = resolveDateRange(filters);
  baseWhere.created_at = { [Op.between]: [range.from, range.to] };

  const rows = await models.AiUsageLog.findAll({
    where: baseWhere,
    order: [['created_at', 'ASC'], ['id', 'ASC']]
  });

  return { rows, range };
}

async function getUsageByFeature(businessId, user, filters = {}) {
  const rateCtx = await getExchangeRateContext(businessId);
  const { rows, range } = await fetchFilteredRowsForAnalytics(businessId, user, filters);

  const grouped = new Map();
  for (const feat of CANONICAL_FEATURES) {
    if (feat === 'provider_health_check') continue;
    grouped.set(feat, []);
  }
  for (const r of rows) {
    const key = grouped.has(r.feature) ? r.feature : 'other';
    grouped.get(key).push(r);
  }

  const items = [];
  for (const [feature, fRows] of grouped.entries()) {
    const agg = aggregateRows(fRows, rateCtx);
    items.push({
      feature,
      label: FEATURE_LABELS[feature] || feature,
      ...agg
    });
  }

  items.sort((a, b) => b.totalTokens - a.totalTokens || b.calls - a.calls);
  return {
    range: { preset: range.preset, from: range.from.toISOString(), to: range.to.toISOString() },
    items,
    exchangeRate: rateCtx
  };
}

async function getUsageByAgent(businessId, user, filters = {}) {
  const { AGENT_DEFINITIONS } = require('./agentService');
  const rateCtx = await getExchangeRateContext(businessId);
  const { rows, range } = await fetchFilteredRowsForAnalytics(businessId, user, filters);

  const byAgent = new Map();
  for (const ag of AGENT_DEFINITIONS) {
    byAgent.set(ag.code, []);
  }
  const unassigned = [];

  for (const r of rows) {
    if (r.agent_id && byAgent.has(r.agent_id)) {
      byAgent.get(r.agent_id).push(r);
    } else if (r.agent_id) {
      if (!byAgent.has(r.agent_id)) byAgent.set(r.agent_id, []);
      byAgent.get(r.agent_id).push(r);
    } else {
      unassigned.push(r);
    }
  }

  const items = AGENT_DEFINITIONS.map((ag) => {
    const aRows = byAgent.get(ag.code) || [];
    const agg = aggregateRows(aRows, rateCtx);
    const directExecutions = aRows.filter(r => r.execution_type === 'direct_agent').length;
    const orchestratedExecutions = aRows.filter(r => r.execution_type === 'orchestrated').length;
    return {
      agentId: ag.code,
      agentName: ag.name,
      specialty: ag.specialty || ag.summary,
      directExecutions,
      orchestratedExecutions,
      executions: agg.calls,
      ...agg
    };
  });

  if (unassigned.length > 0) {
    const agg = aggregateRows(unassigned, rateCtx);
    items.push({
      agentId: 'SYSTEM',
      agentName: 'Funcionalidades de sistema (sin agente específico)',
      specialty: 'Bienvenida inteligente, verificación de conectividad u otras utilidades.',
      directExecutions: 0,
      orchestratedExecutions: 0,
      executions: agg.calls,
      ...agg
    });
  }

  return {
    range: { preset: range.preset, from: range.from.toISOString(), to: range.to.toISOString() },
    items,
    exchangeRate: rateCtx
  };
}

async function getUsageByModel(businessId, user, filters = {}) {
  const rateCtx = await getExchangeRateContext(businessId);
  const { rows, range } = await fetchFilteredRowsForAnalytics(businessId, user, filters);

  const byModel = new Map();
  for (const r of rows) {
    const key = `${r.provider}::${r.model}`;
    if (!byModel.has(key)) byModel.set(key, { provider: r.provider, model: r.model, rows: [] });
    byModel.get(key).rows.push(r);
  }

  const items = [...byModel.values()]
    .map(({ provider, model, rows: mRows }) => ({
      provider,
      model,
      ...aggregateRows(mRows, rateCtx)
    }))
    .sort((a, b) => b.totalTokens - a.totalTokens || b.calls - a.calls);

  return {
    range: { preset: range.preset, from: range.from.toISOString(), to: range.to.toISOString() },
    items,
    exchangeRate: rateCtx
  };
}

async function getUsageTimeline(businessId, user, filters = {}) {
  const rateCtx = await getExchangeRateContext(businessId);
  const { rows, range } = await fetchFilteredRowsForAnalytics(businessId, user, filters);

  const dayMap = new Map();
  for (const r of rows) {
    const dayKey = toCostaRicaDayKey(r.createdAt || r.created_at || r.started_at);
    if (!dayMap.has(dayKey)) dayMap.set(dayKey, []);
    dayMap.get(dayKey).push(r);
  }

  const daily = [...dayMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, dRows]) => ({
      date,
      ...aggregateRows(dRows, rateCtx)
    }));

  // Monthly evolution up to last 6 months in tenant scope
  const sixMonthsAgo = new Date(Date.now() - 180 * 86400000);
  const monthWhere = buildBaseScopeWhere(businessId, user, { ...filters, preset: undefined, startDate: undefined, endDate: undefined });
  monthWhere.created_at = { [Op.gte]: sixMonthsAgo };
  const monthRowsAll = await models.AiUsageLog.findAll({
    where: monthWhere,
    order: [['created_at', 'ASC']]
  });

  const monthMap = new Map();
  for (const r of monthRowsAll) {
    const mKey = toCostaRicaMonthKey(r.createdAt || r.created_at || r.started_at);
    if (!monthMap.has(mKey)) monthMap.set(mKey, []);
    monthMap.get(mKey).push(r);
  }

  const monthly = [...monthMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, mRows]) => ({
      month,
      ...aggregateRows(mRows, rateCtx)
    }));

  return {
    range: { preset: range.preset, from: range.from.toISOString(), to: range.to.toISOString() },
    daily,
    monthly,
    exchangeRate: rateCtx
  };
}

async function getSessionUsage(businessId, user, sessionKey) {
  const rateCtx = await getExchangeRateContext(businessId);
  const keyStr = String(sessionKey || '').trim();
  if (!keyStr) {
    throw AppError.badRequest('Identificador de conversación o sesión requerido.');
  }

  const isNumericId = /^\d+$/.test(keyStr);
  let where;

  if (isNumericId) {
    const conv = await models.AiConversation.findOne({
      where: { id: Number(keyStr), business_id: Number(businessId) }
    });
    if (!conv) {
      throw AppError.notFound('Conversación no encontrada o sin acceso autorizado.');
    }
    if (!userCanSeeTenantDetail(user) && Number(conv.user_id) !== Number(user.id)) {
      throw AppError.forbidden('No cuenta con permisos para consultar el consumo de esta conversación.');
    }
    where = { business_id: Number(businessId), conversation_id: Number(conv.id) };
  } else {
    where = { business_id: Number(businessId), parent_request_id: keyStr };
    if (!userCanSeeTenantDetail(user)) {
      where.user_id = Number(user.id);
    }
  }

  const rows = await models.AiUsageLog.findAll({
    where,
    include: [{ model: models.User, as: 'user', attributes: ['id', 'full_name'] }],
    order: [['created_at', 'ASC'], ['id', 'ASC']]
  });

  const agg = aggregateRows(rows, rateCtx);
  const modelsUsed = [...new Set(rows.map(r => r.model).filter(Boolean))];
  const providersUsed = [...new Set(rows.map(r => r.provider).filter(Boolean))];

  return {
    sessionKey: keyStr,
    sessionType: isNumericId ? 'conversation' : 'operation',
    ...agg,
    modelsUsed,
    providersUsed,
    hasUnconfiguredPricing: agg.unconfiguredCostCalls > 0,
    hasUsageUnavailable: agg.usageUnavailableCalls > 0,
    exchangeRate: rateCtx,
    callsDetail: rows.map(r => formatUsageRowDto(r, rateCtx))
  };
}

async function exportUsage(businessId, user, filters = {}, format = 'csv') {
  const normalizedFormat = String(format || 'csv').toLowerCase();
  if (!['csv', 'xlsx'].includes(normalizedFormat)) {
    throw AppError.badRequest('Formato de exportación inválido. Use csv o xlsx.');
  }

  const rateCtx = await getExchangeRateContext(businessId);
  const baseWhere = buildBaseScopeWhere(businessId, user, filters);
  const range = resolveDateRange(filters);
  baseWhere.created_at = { [Op.between]: [range.from, range.to] };

  const rows = await models.AiUsageLog.findAll({
    where: baseWhere,
    include: [{ model: models.User, as: 'user', attributes: ['id', 'full_name'] }],
    order: [['created_at', 'DESC'], ['id', 'DESC']]
  });

  const searchQ = String(filters.search || '').trim().toLowerCase();
  const filtered = searchQ
    ? rows.filter((r) => [
        r.request_id,
        r.provider,
        r.model,
        r.agent_id,
        r.feature,
        FEATURE_LABELS[r.feature],
        r.user?.full_name
      ].filter(Boolean).join(' ').toLowerCase().includes(searchQ))
    : rows;

  const business = await models.Business.findByPk(Number(businessId));
  const businessName = business?.name || `Empresa #${businessId}`;
  const agg = aggregateRows(filtered, rateCtx);
  const dtos = filtered.map(r => formatUsageRowDto(r, rateCtx));

  const columns = [
    { key: 'createdAt', label: 'Fecha y hora (UTC)', width: 22 },
    { key: 'userName', label: 'Usuario', width: 22 },
    { key: 'featureLabel', label: 'Funcionalidad', width: 28 },
    { key: 'agentId', label: 'Agente', width: 12 },
    { key: 'executionType', label: 'Tipo ejecución', width: 16 },
    { key: 'provider', label: 'Proveedor', width: 14 },
    { key: 'model', label: 'Modelo', width: 20 },
    { key: 'inputTokens', label: 'Tokens entrada', width: 14 },
    { key: 'outputTokens', label: 'Tokens salida', width: 14 },
    { key: 'cachedInputTokens', label: 'Tokens caché', width: 14 },
    { key: 'reasoningTokens', label: 'Tokens razonamiento', width: 16 },
    { key: 'totalTokens', label: 'Tokens totales', width: 14 },
    { key: 'totalCostLabel', label: 'Costo estimado USD', width: 18 },
    { key: 'totalCostCrcLabel', label: 'Equivalente CRC', width: 16 },
    { key: 'pricingVersion', label: 'Versión tarifa', width: 24 },
    { key: 'usageSource', label: 'Fuente de uso', width: 18 },
    { key: 'status', label: 'Estado', width: 16 }
  ];

  const exportRows = dtos.map(d => ({
    createdAt: d.createdAt ? new Date(d.createdAt).toISOString() : '',
    userName: d.userName,
    featureLabel: d.featureLabel,
    agentId: d.agentId || '—',
    executionType: d.executionType,
    provider: d.provider,
    model: d.model,
    inputTokens: d.inputTokens ?? 'N/D',
    outputTokens: d.outputTokens ?? 'N/D',
    cachedInputTokens: d.cachedInputTokens ?? 'N/D',
    reasoningTokens: d.reasoningTokens ?? 'N/D',
    totalTokens: d.totalTokens ?? 'N/D',
    totalCostLabel: d.pricingStatus === 'unconfigured'
      ? 'Tarifa no configurada'
      : (d.totalCostUsd !== null ? d.totalCostUsd.toFixed(8) : 'N/D'),
    totalCostCrcLabel: d.totalCostCrc !== null ? d.totalCostCrc.toFixed(2) : 'N/D',
    pricingVersion: d.pricingVersion || 'N/A',
    usageSource: d.usageSource,
    status: d.status
  }));

  const periodLabel = `${range.from.toISOString().slice(0, 10)} al ${range.to.toISOString().slice(0, 10)}`;
  const activeFilters = [
    filters.provider ? `Proveedor=${filters.provider}` : null,
    filters.model ? `Modelo=${filters.model}` : null,
    filters.feature ? `Funcionalidad=${filters.feature}` : null,
    filters.agentId ? `Agente=${filters.agentId}` : null
  ].filter(Boolean).join(', ') || 'Ninguno';

  const reportData = {
    title: 'Auditoría de Consumo y Costos de IA',
    businessName,
    generatedAtLabel: new Date().toISOString(),
    periodLabel,
    filtersLabel: activeFilters,
    recordCount: exportRows.length,
    executiveSummary: `Se registran ${agg.calls} llamada(s) reales a proveedores IA con ${agg.totalTokens.toLocaleString('en-US')} tokens acumulados y costo estimado USD ${agg.totalCostUsd !== null ? agg.totalCostUsd.toFixed(6) : 'Tarifa no configurada'}.`,
    kpis: [
      { label: 'Llamadas registradas', value: String(agg.calls) },
      { label: 'Tokens totales reales', value: String(agg.totalTokens) },
      { label: 'Costo estimado USD', value: agg.totalCostUsd !== null ? `$${agg.totalCostUsd.toFixed(6)}` : 'Tarifa no configurada' },
      { label: 'Tipo de cambio CRC aplicado', value: rateCtx.available ? `${rateCtx.appliedRate} (${rateCtx.rateDate || 'N/D'})` : 'No disponible' }
    ],
    dataSources: ['MySQL StockPilot · ai_usage_logs', 'Catálogo versionado ai_model_pricing'],
    limitations: 'Los costos son estimados contables con base en tarifas configuradas y consumo reportado por el proveedor; no sustituyen factura oficial.',
    columns,
    rows: exportRows,
    mainSheetName: 'Consumo IA'
  };

  await recordAudit({
    businessId,
    userId: user.id,
    action: 'EXPORT_AI_USAGE',
    entityType: 'ai_usage_logs',
    entityId: String(businessId),
    afterData: { format: normalizedFormat, recordCount: exportRows.length, periodLabel }
  });

  const stamp = new Date().toISOString().slice(0, 10);
  if (normalizedFormat === 'xlsx') {
    const buffer = buildExcelReport(reportData);
    return {
      buffer,
      fileName: `stockpilot-consumo-ia-${stamp}.xlsx`,
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    };
  }

  const buffer = buildCsvReport(reportData);
  return {
    buffer,
    fileName: `stockpilot-consumo-ia-${stamp}.csv`,
    mimeType: 'text/csv; charset=utf-8'
  };
}

module.exports = {
  CANONICAL_FEATURES,
  FEATURE_LABELS,
  resolveDateRange,
  userCanSeeTenantDetail,
  normalizeUsageFields,
  recordProviderUsage,
  attachMessageId,
  getUsageSummary,
  getUsageHistory,
  getUsageDetail,
  getUsageByFeature,
  getUsageByAgent,
  getUsageByModel,
  getUsageTimeline,
  getSessionUsage,
  exportUsage
};
