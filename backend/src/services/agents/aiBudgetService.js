const crypto = require('crypto');
const { Op } = require('sequelize');
const models = require('../../models');
const AppError = require('../../utils/AppError');
const { withTransactionRetry } = require('../../utils/withTransactionRetry');
const { recordAudit } = require('../auditService');
const aiAlertService = require('./aiAlertService');
const { emitBudgetUpdated } = require('./aiUsageEvents');

const RESERVATION_TTL_MS = 5 * 60 * 1000;
const OFFICIAL_ROLES = ['admin', 'manager', 'operator', 'purchasing', 'auditor'];
const ROLE_LABELS_ES = {
  admin: 'Administrador',
  manager: 'Encargado de inventario',
  operator: 'Operador de almacén',
  purchasing: 'Responsable de compras',
  auditor: 'Auditor'
};

function safeJsonParse(raw, fallback) {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function getTzLocalParts(date = new Date(), timeZone = 'America/Costa_Rica') {
  let tz = String(timeZone || 'America/Costa_Rica').trim() || 'America/Costa_Rica';
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(date);
  } catch {
    tz = 'America/Costa_Rica';
  }

  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  const parts = Object.fromEntries(fmt.formatToParts(date).map(p => [p.type, p.value]));
  const year = Number(parts.year);
  const month = Number(parts.month); // 1-12
  const day = Number(parts.day);
  const hour = Number(parts.hour === '24' ? '0' : parts.hour);
  const minute = Number(parts.minute);
  const second = Number(parts.second);

  const utcInstantFromLocal = Date.UTC(year, month - 1, day, hour, minute, second);
  const truncatedNow = Math.floor(date.getTime() / 1000) * 1000;
  const offsetMs = utcInstantFromLocal - truncatedNow; // e.g. -6h for Costa Rica
  const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay(); // 0=Sun..6=Sat

  return { tz, year, month, day, dayOfWeek, offsetMs };
}

function makeTzBoundary(year, month, day, offsetMs, endOfDay = false) {
  const localUtcMs = Date.UTC(
    year,
    month - 1,
    day,
    endOfDay ? 23 : 0,
    endOfDay ? 59 : 0,
    endOfDay ? 59 : 0,
    endOfDay ? 999 : 0
  );
  return new Date(localUtcMs - offsetMs);
}

function getIsoWeekKey(year, month, day) {
  const d = new Date(Date.UTC(year, month - 1, day));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function getPeriodWindows(timeZone = 'America/Costa_Rica', now = new Date()) {
  const { tz, year, month, day, dayOfWeek, offsetMs } = getTzLocalParts(now, timeZone);

  const dailyStart = makeTzBoundary(year, month, day, offsetMs, false);
  const dailyEnd = makeTzBoundary(year, month, day, offsetMs, true);
  const dailyKey = `daily:${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const mondayRef = new Date(Date.UTC(year, month - 1, day - diffToMonday));
  const sundayRef = new Date(Date.UTC(year, month - 1, day - diffToMonday + 6));
  const weeklyStart = makeTzBoundary(mondayRef.getUTCFullYear(), mondayRef.getUTCMonth() + 1, mondayRef.getUTCDate(), offsetMs, false);
  const weeklyEnd = makeTzBoundary(sundayRef.getUTCFullYear(), sundayRef.getUTCMonth() + 1, sundayRef.getUTCDate(), offsetMs, true);
  const weeklyKey = `weekly:${getIsoWeekKey(year, month, day)}`;

  const lastDayOfMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const monthlyStart = makeTzBoundary(year, month, 1, offsetMs, false);
  const monthlyEnd = makeTzBoundary(year, month, lastDayOfMonth, offsetMs, true);
  const monthlyKey = `monthly:${year}-${String(month).padStart(2, '0')}`;

  return {
    timezone: tz,
    dailyStart,
    dailyEnd,
    dailyKey,
    weeklyStart,
    weeklyEnd,
    weeklyKey,
    monthlyStart,
    monthlyEnd,
    monthlyKey,
    resetsAtDaily: new Date(dailyEnd.getTime() + 1).toISOString(),
    resetsAtWeekly: new Date(weeklyEnd.getTime() + 1).toISOString(),
    resetsAtMonthly: new Date(monthlyEnd.getTime() + 1).toISOString()
  };
}

function estimateCallCapacity({ systemPrompt = '', userPrompt = '', historyMessages = [], maxTokens = 800, pricing = null }) {
  const historyChars = Array.isArray(historyMessages)
    ? historyMessages.reduce((sum, m) => sum + String(m?.content || '').length, 0)
    : 0;
  const totalInputChars = String(systemPrompt || '').length + String(userPrompt || '').length + historyChars;
  const estimatedInputTokens = Math.max(20, Math.ceil(totalInputChars / 3.5) + 40);
  const estimatedOutputTokens = Math.max(32, Math.min(2000, Number(maxTokens) || 800));
  const estimatedTotalTokens = estimatedInputTokens + estimatedOutputTokens;

  let estimatedCostUsd = null;
  if (pricing) {
    const inCost = (estimatedInputTokens / 1_000_000) * Number(pricing.input_price_per_million || 0);
    const outCost = (estimatedOutputTokens / 1_000_000) * Number(pricing.output_price_per_million || 0);
    estimatedCostUsd = Number((inCost + outCost).toFixed(8));
  }

  return {
    estimatedInputTokens,
    estimatedOutputTokens,
    estimatedTotalTokens,
    estimatedCostUsd
  };
}

function isBudgetCurrentlyScheduled(budget, now = new Date()) {
  if (!budget || budget.status !== 'active') return false;
  const nowMs = now.getTime();
  if (budget.starts_at && new Date(budget.starts_at).getTime() > nowMs) return false;
  if (budget.ends_at && new Date(budget.ends_at).getTime() < nowMs) return false;
  return true;
}

function resolveApplicableBudgets(allActiveBudgets, { userId, roleCode, now = new Date() }) {
  const active = allActiveBudgets.filter(b => isBudgetCurrentlyScheduled(b, now));
  const companyBudgets = active.filter(b => b.scope_type === 'company');
  const rawRoleBudgets = roleCode
    ? active.filter(b => b.scope_type === 'role' && String(b.scope_id).toLowerCase() === String(roleCode).toLowerCase())
    : [];
  const userBudgets = userId
    ? active.filter(b => b.scope_type === 'user' && Number(b.scope_id) === Number(userId))
    : [];

  // Documented user exception overrides default role limit, but NEVER bypasses the company cap
  const hasDocumentedUserException = userBudgets.some(b => Boolean(b.is_exception));
  const roleBudgets = hasDocumentedUserException ? [] : rawRoleBudgets;

  return {
    companyBudgets,
    roleBudgets,
    userBudgets,
    all: [...companyBudgets, ...roleBudgets, ...userBudgets]
  };
}

async function cleanupExpiredReservations(businessId = null, transaction = null) {
  const where = {
    reservation_status: 'reserved',
    expires_at: { [Op.lte]: new Date() }
  };
  if (businessId) where.business_id = Number(businessId);
  const [updated] = await models.AiUsageReservation.update(
    { reservation_status: 'expired', reconciled_at: new Date() },
    { where, transaction }
  );
  return updated;
}

async function computeWindowUsage(businessId, { scopeType, userId = null, roleCode = null, windowStart, windowEnd, transaction = null }) {
  const logWhere = {
    business_id: Number(businessId),
    created_at: { [Op.between]: [windowStart, windowEnd] }
  };
  const resWhere = {
    business_id: Number(businessId),
    created_at: { [Op.between]: [windowStart, windowEnd] },
    [Op.or]: [
      { reservation_status: 'reserved', expires_at: { [Op.gt]: new Date() } },
      { reservation_status: 'reconciled_conservative' }
    ]
  };

  if (scopeType === 'user') {
    logWhere.user_id = Number(userId);
    resWhere.user_id = Number(userId);
  } else if (scopeType === 'role') {
    const roleRow = await models.Role.findOne({ where: { code: String(roleCode).toLowerCase() }, transaction });
    let roleUserIds = [];
    if (roleRow) {
      const memberships = await models.BusinessUserRole.findAll({
        where: { business_id: Number(businessId), role_id: roleRow.id, status: 'active' },
        attributes: ['user_id'],
        transaction
      });
      roleUserIds = memberships.map(m => Number(m.user_id));
    }
    if (roleUserIds.length === 0) {
      return { confirmedTokens: 0, confirmedCostUsd: 0, reservedTokens: 0, reservedCostUsd: 0, effectiveTokens: 0, effectiveCostUsd: 0 };
    }
    logWhere.user_id = { [Op.in]: roleUserIds };
    resWhere.user_id = { [Op.in]: roleUserIds };
  }

  const [logs, activeReservations] = await Promise.all([
    models.AiUsageLog.findAll({
      where: logWhere,
      attributes: ['total_tokens', 'total_cost', 'usage_source', 'pricing_status'],
      transaction
    }),
    models.AiUsageReservation.findAll({
      where: resWhere,
      attributes: ['reserved_tokens', 'reserved_cost_usd', 'conservative_tokens', 'reservation_status'],
      transaction
    })
  ]);

  let confirmedTokens = 0;
  let confirmedCostUsd = 0;
  for (const l of logs) {
    if (l.usage_source === 'provider_reported' && l.total_tokens !== null && l.total_tokens !== undefined) {
      confirmedTokens += Number(l.total_tokens);
    }
    if (l.pricing_status === 'configured' && l.total_cost !== null && l.total_cost !== undefined) {
      confirmedCostUsd += Number(l.total_cost);
    }
  }

  let reservedTokens = 0;
  let reservedCostUsd = 0;
  for (const r of activeReservations) {
    if (r.reservation_status === 'reserved') {
      reservedTokens += Number(r.reserved_tokens || 0);
      reservedCostUsd += Number(r.reserved_cost_usd || 0);
    } else if (r.reservation_status === 'reconciled_conservative') {
      reservedTokens += Number(r.conservative_tokens || r.reserved_tokens || 0);
    }
  }

  return {
    confirmedTokens,
    confirmedCostUsd: Number(confirmedCostUsd.toFixed(8)),
    reservedTokens,
    reservedCostUsd: Number(reservedCostUsd.toFixed(8)),
    effectiveTokens: confirmedTokens + reservedTokens,
    effectiveCostUsd: Number((confirmedCostUsd + reservedCostUsd).toFixed(8))
  };
}

async function getActiveExtensionTotals(businessId, userId, now = new Date(), transaction = null) {
  if (!userId) return { extraTokens: 0, extraCostUsd: 0 };
  const rows = await models.AiBudgetRequest.findAll({
    where: {
      business_id: Number(businessId),
      user_id: Number(userId),
      status: 'approved',
      request_type: 'temporary_extension',
      [Op.or]: [{ expires_at: null }, { expires_at: { [Op.gt]: now } }]
    },
    transaction
  });

  let extraTokens = 0;
  let extraCostUsd = 0;
  for (const r of rows) {
    extraTokens += Number(r.granted_tokens || 0);
    extraCostUsd += Number(r.granted_cost_usd || 0);
  }
  return { extraTokens, extraCostUsd: Number(extraCostUsd.toFixed(6)) };
}

function formatBudgetDto(b) {
  return {
    id: Number(b.id),
    businessId: Number(b.business_id),
    scopeType: b.scope_type,
    scopeId: b.scope_id,
    dailyTokenLimit: b.daily_token_limit !== null && b.daily_token_limit !== undefined ? Number(b.daily_token_limit) : null,
    weeklyTokenLimit: b.weekly_token_limit !== null && b.weekly_token_limit !== undefined ? Number(b.weekly_token_limit) : null,
    monthlyTokenLimit: b.monthly_token_limit !== null && b.monthly_token_limit !== undefined ? Number(b.monthly_token_limit) : null,
    dailyCostLimit: b.daily_cost_limit !== null && b.daily_cost_limit !== undefined ? Number(b.daily_cost_limit) : null,
    monthlyCostLimit: b.monthly_cost_limit !== null && b.monthly_cost_limit !== undefined ? Number(b.monthly_cost_limit) : null,
    warningThresholds: aiAlertService.parseThresholds(b.warning_thresholds_json),
    enforcementMode: b.enforcement_mode,
    notifyTargets: b.notify_targets,
    notifyChannels: safeJsonParse(b.notify_channels_json, ['in_app']),
    reminderFrequency: b.reminder_frequency,
    isException: Boolean(b.is_exception),
    exceptionNote: b.exception_note || null,
    startsAt: b.starts_at,
    endsAt: b.ends_at || null,
    timezone: b.timezone || 'America/Costa_Rica',
    status: b.status,
    createdAt: b.createdAt || b.created_at,
    updatedAt: b.updatedAt || b.updated_at
  };
}

function buildBlockedUserMessage(violation) {
  if (violation.scopeType === 'company') {
    return 'La empresa ha alcanzado el límite de consumo de IA configurado para este período. Puedes seguir utilizando las demás funciones de StockPilot. Contacta al administrador para revisar o ampliar el presupuesto empresarial.';
  }
  const periodEs = violation.periodType === 'daily'
    ? 'diario'
    : violation.periodType === 'weekly'
      ? 'semanal'
      : 'mensual';

  if (violation.enforcementMode === 'block_with_approval') {
    return `Has alcanzado el límite ${periodEs} de consumo de IA asignado a tu cuenta y requiere autorización administrativa para continuar. Puedes seguir utilizando las demás funciones de StockPilot o solicitar una ampliación al administrador.`;
  }
  return `Has alcanzado el límite ${periodEs} de consumo de IA asignado a tu cuenta. Puedes seguir utilizando las demás funciones de StockPilot. Solicita al administrador una ampliación de tu presupuesto o espera la renovación del período.`;
}

async function reserveBudgetCapacity({
  businessId,
  userId = null,
  roleCode = null,
  requestId,
  parentRequestId = null,
  estimatedTokens = 0,
  estimatedCostUsd = null,
  now = new Date()
}) {
  if (!businessId) {
    return { allowed: true, hasActiveBudgets: false, reservation: null, warnings: [] };
  }

  const reqKey = String(requestId || crypto.randomUUID());

  // Fast idempotency check
  const existingRes = await models.AiUsageReservation.findOne({ where: { request_id: reqKey } });
  if (existingRes) {
    return { allowed: true, hasActiveBudgets: true, reservation: existingRes, warnings: [], deduplicated: true };
  }

  const txOutcome = await withTransactionRetry(async (transaction) => {
    const isMysql = models.sequelize.getDialect() === 'mysql';
    const lockOpt = isMysql ? { lock: transaction.LOCK.UPDATE } : {};

    await cleanupExpiredReservations(businessId, transaction);

    // Lock active budget rows for this tenant in MySQL to prevent concurrent over-spend races
    const allActiveBudgets = await models.AiUsageBudget.findAll({
      where: { business_id: Number(businessId), status: 'active' },
      ...lockOpt,
      transaction
    });

    const applicable = resolveApplicableBudgets(allActiveBudgets, { userId, roleCode, now });
    if (applicable.all.length === 0) {
      return { allowed: true, hasActiveBudgets: false, reservation: null, warnings: [], blockedViolation: null };
    }

    const extra = await getActiveExtensionTotals(businessId, userId, now, transaction);
    const warnings = [];
    let blockedViolation = null;

    // Evaluate EVERY applicable budget (company -> role -> user); strictest rule wins simultaneously
    for (const budget of applicable.all) {
      const windows = getPeriodWindows(budget.timezone || 'America/Costa_Rica', now);
      const isUserOrRole = budget.scope_type === 'user' || budget.scope_type === 'role';
      const tokenBonus = budget.scope_type === 'user' ? extra.extraTokens : 0;
      const costBonus = budget.scope_type === 'user' ? extra.extraCostUsd : 0;

      const checks = [
        {
          periodType: 'daily',
          windowStart: windows.dailyStart,
          windowEnd: windows.dailyEnd,
          periodKey: windows.dailyKey,
          tokenLimit: budget.daily_token_limit !== null ? Number(budget.daily_token_limit) + tokenBonus : null,
          costLimit: budget.daily_cost_limit !== null ? Number(budget.daily_cost_limit) + costBonus : null
        },
        {
          periodType: 'weekly',
          windowStart: windows.weeklyStart,
          windowEnd: windows.weeklyEnd,
          periodKey: windows.weeklyKey,
          tokenLimit: budget.weekly_token_limit !== null ? Number(budget.weekly_token_limit) + tokenBonus : null,
          costLimit: null
        },
        {
          periodType: 'monthly',
          windowStart: windows.monthlyStart,
          windowEnd: windows.monthlyEnd,
          periodKey: windows.monthlyKey,
          tokenLimit: budget.monthly_token_limit !== null ? Number(budget.monthly_token_limit) + tokenBonus : null,
          costLimit: budget.monthly_cost_limit !== null ? Number(budget.monthly_cost_limit) + costBonus : null
        }
      ];

      for (const chk of checks) {
        if (!chk.tokenLimit && !chk.costLimit) continue;

        const usage = await computeWindowUsage(businessId, {
          scopeType: budget.scope_type,
          userId,
          roleCode,
          windowStart: chk.windowStart,
          windowEnd: chk.windowEnd,
          transaction
        });

        const tokenExceeded = chk.tokenLimit !== null && chk.tokenLimit >= 0 && (usage.effectiveTokens + estimatedTokens > chk.tokenLimit);
        const costExceeded = chk.costLimit !== null && chk.costLimit >= 0 && estimatedCostUsd !== null && (usage.effectiveCostUsd + estimatedCostUsd > chk.costLimit);

        if (tokenExceeded || costExceeded) {
          const violation = {
            budgetId: Number(budget.id),
            scopeType: budget.scope_type,
            scopeId: budget.scope_id,
            periodType: chk.periodType,
            periodKey: chk.periodKey,
            enforcementMode: budget.enforcement_mode,
            consumedTokens: usage.confirmedTokens,
            reservedTokens: usage.reservedTokens,
            limitTokens: chk.tokenLimit,
            consumedCostUsd: usage.confirmedCostUsd,
            limitCostUsd: chk.costLimit,
            isUserOrRole
          };

          if (budget.enforcement_mode === 'block' || budget.enforcement_mode === 'block_with_approval') {
            blockedViolation = violation;
            break;
          }
          if (budget.enforcement_mode === 'warn') {
            warnings.push({
              budgetId: Number(budget.id),
              scopeType: budget.scope_type,
              periodType: chk.periodType,
              message: `Has alcanzado o superado el límite ${chk.periodType === 'daily' ? 'diario' : chk.periodType === 'weekly' ? 'semanal' : 'mensual'} configurado en modo advertencia.`
            });
          }
        } else if (chk.tokenLimit && chk.tokenLimit > 0 && budget.enforcement_mode === 'warn') {
          const pct = ((usage.effectiveTokens) / chk.tokenLimit) * 100;
          const thresholds = aiAlertService.parseThresholds(budget.warning_thresholds_json);
          if (thresholds.length > 0 && pct >= thresholds[0]) {
            warnings.push({
              budgetId: Number(budget.id),
              scopeType: budget.scope_type,
              periodType: chk.periodType,
              utilizationPct: Number(pct.toFixed(1)),
              message: `Aviso de consumo IA: utilizas el ${Math.round(pct)}% de tu presupuesto ${chk.periodType === 'daily' ? 'diario' : chk.periodType === 'weekly' ? 'semanal' : 'mensual'}.`
            });
          }
        }
      }
      if (blockedViolation) break;
    }

    if (blockedViolation) {
      return { allowed: false, hasActiveBudgets: true, reservation: null, warnings, blockedViolation };
    }

    const reservation = await models.AiUsageReservation.create({
      business_id: Number(businessId),
      user_id: userId ? Number(userId) : null,
      role_code: roleCode ? String(roleCode).toLowerCase() : null,
      request_id: reqKey,
      parent_request_id: parentRequestId ? String(parentRequestId) : reqKey,
      reserved_tokens: Math.max(0, Math.round(Number(estimatedTokens || 0))),
      reserved_cost_usd: estimatedCostUsd !== null && estimatedCostUsd !== undefined ? Number(Number(estimatedCostUsd).toFixed(8)) : null,
      reservation_status: 'reserved',
      expires_at: new Date(now.getTime() + RESERVATION_TTL_MS)
    }, { transaction });

    return {
      allowed: true,
      hasActiveBudgets: true,
      reservation,
      warnings,
      blockedViolation: null
    };
  });

  if (!txOutcome.allowed && txOutcome.blockedViolation) {
    const v = txOutcome.blockedViolation;
    const msg = buildBlockedUserMessage(v);
    const errorCode = v.enforcementMode === 'block_with_approval' ? 'AI_BUDGET_APPROVAL_REQUIRED' : 'AI_BUDGET_EXCEEDED';

    await recordAudit({
      businessId,
      userId,
      action: 'AI_BUDGET_BLOCKED',
      entityType: 'ai_usage_budgets',
      entityId: String(v.budgetId),
      afterData: v
    }).catch(() => {});

    await aiAlertService.persistAlertIdempotent({
      businessId,
      userId,
      budgetId: v.budgetId,
      scopeType: v.scopeType,
      alertType: 'budget_blocked',
      severity: 'blocked',
      threshold: 100,
      periodType: v.periodType,
      periodKey: v.periodKey,
      dedupKey: `${Number(businessId)}:${v.budgetId}:${v.scopeType}:${userId || 'company'}:blocked:${v.periodKey}`,
      consumedTokens: v.consumedTokens,
      limitTokens: v.limitTokens,
      remainingTokens: v.limitTokens !== null ? Math.max(0, v.limitTokens - v.consumedTokens) : null,
      utilizationPct: 100,
      consumedCost: v.consumedCostUsd,
      limitCost: v.limitCostUsd,
      message: msg,
      recommendedAction: 'Solicitar ampliación de presupuesto al administrador o esperar al próximo período.'
    }).catch(() => {});

    throw new AppError(msg, 429, errorCode, {
      budgetId: v.budgetId,
      scopeType: v.scopeType,
      periodType: v.periodType,
      enforcementMode: v.enforcementMode,
      canRequestExtension: v.scopeType !== 'company' || Boolean(userId)
    });
  }

  return txOutcome;
}

async function reconcileBudgetReservation({
  businessId,
  userId = null,
  roleCode = null,
  requestId,
  actualTokens = null,
  actualCostUsd = null,
  usageSource = 'usage_unavailable',
  failed = false,
  now = new Date()
}) {
  if (!businessId || !requestId) return null;

  const updatedReservation = await withTransactionRetry(async (transaction) => {
    const resRow = await models.AiUsageReservation.findOne({
      where: { business_id: Number(businessId), request_id: String(requestId) },
      transaction
    });
    if (!resRow || ['reconciled', 'reconciled_conservative', 'released'].includes(resRow.reservation_status)) {
      return resRow;
    }

    if (failed && usageSource !== 'provider_reported') {
      await resRow.update({
        reservation_status: 'released',
        actual_tokens: 0,
        actual_cost_usd: null,
        reconciled_at: now
      }, { transaction });
      return resRow;
    }

    if (usageSource === 'provider_reported') {
      await resRow.update({
        reservation_status: 'reconciled',
        actual_tokens: actualTokens !== null ? Math.max(0, Math.round(Number(actualTokens))) : 0,
        actual_cost_usd: actualCostUsd !== null && actualCostUsd !== undefined ? Number(Number(actualCostUsd).toFixed(8)) : null,
        reconciled_at: now
      }, { transaction });
      return resRow;
    }

    // usage_unavailable on successful call: hold conservative estimate only if a strict blocking budget applies
    const activeBudgets = await models.AiUsageBudget.findAll({
      where: { business_id: Number(businessId), status: 'active' },
      transaction
    });
    const applicable = resolveApplicableBudgets(activeBudgets, { userId, roleCode, now });
    const hasStrictPolicy = applicable.all.some(b => b.enforcement_mode === 'block' || b.enforcement_mode === 'block_with_approval');

    if (hasStrictPolicy) {
      await resRow.update({
        reservation_status: 'reconciled_conservative',
        actual_tokens: null,
        conservative_tokens: resRow.reserved_tokens,
        reconciled_at: now
      }, { transaction });
    } else {
      await resRow.update({
        reservation_status: 'released',
        actual_tokens: null,
        reconciled_at: now
      }, { transaction });
    }
    return resRow;
  });

  // Post-commit threshold alert evaluation + SSE broadcast
  try {
    const activeBudgets = await models.AiUsageBudget.findAll({
      where: { business_id: Number(businessId), status: 'active' }
    });
    const applicable = resolveApplicableBudgets(activeBudgets, { userId, roleCode, now });
    const targetUserRow = userId ? await models.User.findByPk(Number(userId), { attributes: ['id', 'full_name'] }) : null;
    const targetUser = targetUserRow ? { id: Number(targetUserRow.id), fullName: targetUserRow.full_name } : null;
    const extra = await getActiveExtensionTotals(businessId, userId, now);

    for (const budget of applicable.all) {
      const windows = getPeriodWindows(budget.timezone || 'America/Costa_Rica', now);
      const [daily, weekly, monthly] = await Promise.all([
        computeWindowUsage(businessId, { scopeType: budget.scope_type, userId, roleCode, windowStart: windows.dailyStart, windowEnd: windows.dailyEnd }),
        computeWindowUsage(businessId, { scopeType: budget.scope_type, userId, roleCode, windowStart: windows.weeklyStart, windowEnd: windows.weeklyEnd }),
        computeWindowUsage(businessId, { scopeType: budget.scope_type, userId, roleCode, windowStart: windows.monthlyStart, windowEnd: windows.monthlyEnd })
      ]);

      const tokenBonus = budget.scope_type === 'user' ? extra.extraTokens : 0;
      const costBonus = budget.scope_type === 'user' ? extra.extraCostUsd : 0;

      await aiAlertService.evaluateBudgetThresholds({
        businessId,
        budget,
        periodWindows: windows,
        targetUser,
        usageByPeriod: {
          daily: { tokens: daily.effectiveTokens, costUsd: daily.effectiveCostUsd },
          weekly: { tokens: weekly.effectiveTokens, costUsd: weekly.effectiveCostUsd },
          monthly: { tokens: monthly.effectiveTokens, costUsd: monthly.effectiveCostUsd }
        },
        effectiveLimits: {
          dailyTokenLimit: budget.daily_token_limit !== null ? Number(budget.daily_token_limit) + tokenBonus : null,
          weeklyTokenLimit: budget.weekly_token_limit !== null ? Number(budget.weekly_token_limit) + tokenBonus : null,
          monthlyTokenLimit: budget.monthly_token_limit !== null ? Number(budget.monthly_token_limit) + tokenBonus : null,
          dailyCostLimit: budget.daily_cost_limit !== null ? Number(budget.daily_cost_limit) + costBonus : null,
          monthlyCostLimit: budget.monthly_cost_limit !== null ? Number(budget.monthly_cost_limit) + costBonus : null
        }
      });
    }

    emitBudgetUpdated(businessId, { userId, roleCode, requestId });
  } catch {
    // Non-blocking post-commit alert evaluation
  }

  return updatedReservation;
}

function minNullable(values) {
  const valid = values.filter(v => v !== null && v !== undefined && Number.isFinite(Number(v))).map(Number);
  return valid.length > 0 ? Math.min(...valid) : null;
}

function computeUserEffectivePolicy({ budgets, userUsageToday, userUsageMonth, companyUsageMonth, extra, now = new Date() }) {
  const companyB = budgets.companyBudgets;
  const roleB = budgets.roleBudgets;
  const userB = budgets.userBudgets;

  const userDailyBonus = extra.extraTokens || 0;
  const userMonthlyBonus = extra.extraTokens || 0;
  const userCostBonus = extra.extraCostUsd || 0;

  const companyMonthlyToken = minNullable(companyB.map(b => b.monthly_token_limit));
  const companyDailyToken = minNullable(companyB.map(b => b.daily_token_limit));
  const companyMonthlyCost = minNullable(companyB.map(b => b.monthly_cost_limit));
  const companyDailyCost = minNullable(companyB.map(b => b.daily_cost_limit));

  const roleDailyToken = minNullable(roleB.map(b => b.daily_token_limit));
  const roleMonthlyToken = minNullable(roleB.map(b => b.monthly_token_limit));
  const roleDailyCost = minNullable(roleB.map(b => b.daily_cost_limit));
  const roleMonthlyCost = minNullable(roleB.map(b => b.monthly_cost_limit));

  const userDailyTokenRaw = minNullable(userB.map(b => b.daily_token_limit));
  const userMonthlyTokenRaw = minNullable(userB.map(b => b.monthly_token_limit));
  const userDailyCostRaw = minNullable(userB.map(b => b.daily_cost_limit));
  const userMonthlyCostRaw = minNullable(userB.map(b => b.monthly_cost_limit));

  const userDailyWithBonus = userDailyTokenRaw !== null ? userDailyTokenRaw + userDailyBonus : null;
  const userMonthlyWithBonus = userMonthlyTokenRaw !== null ? userMonthlyTokenRaw + userMonthlyBonus : null;
  const userDailyCostBonus = userDailyCostRaw !== null ? userDailyCostRaw + userCostBonus : null;
  const userMonthlyCostBonus = userMonthlyCostRaw !== null ? userMonthlyCostRaw + userCostBonus : null;

  // Strict precedence: strictest of (company, role, user) ALWAYS wins; extensions never surpass company cap
  const effectiveDailyTokenLimit = minNullable([companyDailyToken, roleDailyToken, userDailyWithBonus]);
  const effectiveMonthlyTokenLimit = minNullable([companyMonthlyToken, roleMonthlyToken, userMonthlyWithBonus]);
  const effectiveDailyCostLimit = minNullable([companyDailyCost, roleDailyCost, userDailyCostBonus]);
  const effectiveMonthlyCostLimit = minNullable([companyMonthlyCost, roleMonthlyCost, userMonthlyCostBonus]);

  const primaryBudget = userB[0] || roleB[0] || companyB[0] || null;
  const thresholds = aiAlertService.parseThresholds(primaryBudget?.warning_thresholds_json);
  const modePriority = { block_with_approval: 4, block: 3, warn: 2, monitor_only: 1 };
  const enforcementMode = budgets.all
    .map(b => b.enforcement_mode)
    .sort((a, b) => (modePriority[b] || 0) - (modePriority[a] || 0))[0] || 'monitor_only';

  const utilCandidates = [];
  if (effectiveDailyTokenLimit && effectiveDailyTokenLimit > 0) {
    utilCandidates.push((userUsageToday.confirmedTokens / effectiveDailyTokenLimit) * 100);
  }
  if (effectiveMonthlyTokenLimit && effectiveMonthlyTokenLimit > 0) {
    utilCandidates.push((userUsageMonth.confirmedTokens / effectiveMonthlyTokenLimit) * 100);
  }
  if (effectiveMonthlyCostLimit && effectiveMonthlyCostLimit > 0) {
    utilCandidates.push((userUsageMonth.confirmedCostUsd / effectiveMonthlyCostLimit) * 100);
  }
  if (companyMonthlyToken && companyMonthlyToken > 0) {
    utilCandidates.push((companyUsageMonth.confirmedTokens / companyMonthlyToken) * 100);
  }

  const utilizationPct = utilCandidates.length > 0 ? Number(Math.max(...utilCandidates).toFixed(1)) : 0;
  const companyBlocked = companyMonthlyToken !== null && companyUsageMonth.effectiveTokens >= companyMonthlyToken;
  const userDailyBlocked = effectiveDailyTokenLimit !== null && userUsageToday.effectiveTokens >= effectiveDailyTokenLimit;
  const userMonthlyBlocked = effectiveMonthlyTokenLimit !== null && userUsageMonth.effectiveTokens >= effectiveMonthlyTokenLimit;
  const userCostBlocked = effectiveMonthlyCostLimit !== null && userUsageMonth.effectiveCostUsd >= effectiveMonthlyCostLimit;

  const isStrictBlocking = enforcementMode === 'block' || enforcementMode === 'block_with_approval';
  let status = 'normal';
  if (isStrictBlocking && (companyBlocked || userDailyBlocked || userMonthlyBlocked || userCostBlocked)) {
    status = 'blocked';
  } else if (utilizationPct >= 90) {
    status = 'critical';
  } else if (utilizationPct >= (thresholds[0] || 50)) {
    status = 'warning';
  }

  const remainingMonthlyTokens = effectiveMonthlyTokenLimit !== null
    ? Math.max(0, effectiveMonthlyTokenLimit - userUsageMonth.confirmedTokens)
    : null;
  const remainingDailyTokens = effectiveDailyTokenLimit !== null
    ? Math.max(0, effectiveDailyTokenLimit - userUsageToday.confirmedTokens)
    : null;

  const windows = getPeriodWindows(primaryBudget?.timezone || 'America/Costa_Rica', now);

  return {
    effectiveDailyTokenLimit,
    effectiveMonthlyTokenLimit,
    effectiveDailyCostLimit,
    effectiveMonthlyCostLimit,
    remainingDailyTokens,
    remainingMonthlyTokens,
    utilizationPct,
    enforcementMode,
    warningThresholds: thresholds,
    status,
    resetsAtDaily: windows.resetsAtDaily,
    resetsAtMonthly: windows.resetsAtMonthly,
    hasActiveLimits: Boolean(effectiveDailyTokenLimit !== null || effectiveMonthlyTokenLimit !== null || effectiveDailyCostLimit !== null || effectiveMonthlyCostLimit !== null)
  };
}

async function listBudgets(businessId) {
  const rows = await models.AiUsageBudget.findAll({
    where: { business_id: Number(businessId) },
    order: [['scope_type', 'ASC'], ['id', 'DESC']]
  });
  return rows.map(formatBudgetDto);
}

async function createBudget(businessId, adminUser, payload) {
  const scopeType = payload.scopeType;
  const scopeId = scopeType === 'company' ? String(businessId) : String(payload.scopeId).trim();

  if (scopeType === 'user') {
    const member = await models.BusinessUserRole.findOne({
      where: { business_id: Number(businessId), user_id: Number(scopeId), status: 'active' }
    });
    if (!member) {
      throw AppError.notFound('El usuario especificado no pertenece activamente a esta empresa.');
    }
  } else if (scopeType === 'role') {
    if (!OFFICIAL_ROLES.includes(scopeId.toLowerCase())) {
      throw AppError.unprocessable(`Rol inválido: ${scopeId}.`);
    }
  }

  // Deactivate previous active budget of identical scope so each target has a single active baseline policy
  const status = payload.status || 'active';
  if (status === 'active') {
    await models.AiUsageBudget.update(
      { status: 'inactive', updated_by: adminUser.id },
      { where: { business_id: Number(businessId), scope_type: scopeType, scope_id: scopeId, status: 'active' } }
    );
  }

  const created = await models.AiUsageBudget.create({
    business_id: Number(businessId),
    scope_type: scopeType,
    scope_id: scopeId,
    daily_token_limit: payload.dailyTokenLimit ?? null,
    weekly_token_limit: payload.weeklyTokenLimit ?? null,
    monthly_token_limit: payload.monthlyTokenLimit ?? null,
    daily_cost_limit: payload.dailyCostLimit ?? null,
    monthly_cost_limit: payload.monthlyCostLimit ?? null,
    warning_thresholds_json: JSON.stringify(aiAlertService.parseThresholds(payload.warningThresholds)),
    enforcement_mode: payload.enforcementMode || 'monitor_only',
    notify_targets: payload.notifyTargets || 'both',
    notify_channels_json: JSON.stringify(Array.isArray(payload.notifyChannels) && payload.notifyChannels.length > 0 ? payload.notifyChannels : ['in_app']),
    reminder_frequency: payload.reminderFrequency || 'once_per_threshold',
    is_exception: Boolean(payload.isException),
    exception_note: payload.exceptionNote || null,
    starts_at: payload.startsAt ? new Date(payload.startsAt) : new Date(),
    ends_at: payload.endsAt ? new Date(payload.endsAt) : null,
    timezone: payload.timezone || 'America/Costa_Rica',
    status,
    created_by: adminUser.id,
    updated_by: adminUser.id
  });

  const dto = formatBudgetDto(created);
  await models.AiBudgetChangeLog.create({
    business_id: Number(businessId),
    budget_id: created.id,
    target_user_id: scopeType === 'user' ? Number(scopeId) : null,
    changed_by: adminUser.id,
    action_type: 'create_budget',
    previous_values_json: null,
    new_values_json: JSON.stringify(dto),
    reason: payload.reason || 'Configuración inicial de presupuesto IA'
  });

  await recordAudit({
    businessId,
    userId: adminUser.id,
    action: 'CREATE_AI_BUDGET',
    entityType: 'ai_usage_budgets',
    entityId: String(created.id),
    afterData: dto
  });

  emitBudgetUpdated(businessId, { budgetId: Number(created.id), scopeType, scopeId });
  return dto;
}

async function updateBudget(businessId, adminUser, budgetId, payload) {
  const row = await models.AiUsageBudget.findOne({
    where: { id: Number(budgetId), business_id: Number(businessId) }
  });
  if (!row) {
    throw AppError.notFound('Presupuesto de IA no encontrado.');
  }

  const beforeDto = formatBudgetDto(row);
  await row.update({
    daily_token_limit: payload.dailyTokenLimit !== undefined ? payload.dailyTokenLimit : row.daily_token_limit,
    weekly_token_limit: payload.weeklyTokenLimit !== undefined ? payload.weeklyTokenLimit : row.weekly_token_limit,
    monthly_token_limit: payload.monthlyTokenLimit !== undefined ? payload.monthlyTokenLimit : row.monthly_token_limit,
    daily_cost_limit: payload.dailyCostLimit !== undefined ? payload.dailyCostLimit : row.daily_cost_limit,
    monthly_cost_limit: payload.monthlyCostLimit !== undefined ? payload.monthlyCostLimit : row.monthly_cost_limit,
    warning_thresholds_json: payload.warningThresholds !== undefined
      ? JSON.stringify(aiAlertService.parseThresholds(payload.warningThresholds))
      : row.warning_thresholds_json,
    enforcement_mode: payload.enforcementMode ?? row.enforcement_mode,
    notify_targets: payload.notifyTargets ?? row.notify_targets,
    notify_channels_json: payload.notifyChannels !== undefined
      ? JSON.stringify(payload.notifyChannels)
      : row.notify_channels_json,
    reminder_frequency: payload.reminderFrequency ?? row.reminder_frequency,
    is_exception: payload.isException !== undefined ? Boolean(payload.isException) : row.is_exception,
    exception_note: payload.exceptionNote !== undefined ? payload.exceptionNote : row.exception_note,
    starts_at: payload.startsAt !== undefined ? new Date(payload.startsAt) : row.starts_at,
    ends_at: payload.endsAt !== undefined ? (payload.endsAt ? new Date(payload.endsAt) : null) : row.ends_at,
    timezone: payload.timezone ?? row.timezone,
    status: payload.status ?? row.status,
    updated_by: adminUser.id
  });

  const afterDto = formatBudgetDto(row);
  await models.AiBudgetChangeLog.create({
    business_id: Number(businessId),
    budget_id: row.id,
    target_user_id: row.scope_type === 'user' ? Number(row.scope_id) : null,
    changed_by: adminUser.id,
    action_type: 'update_budget',
    previous_values_json: JSON.stringify(beforeDto),
    new_values_json: JSON.stringify(afterDto),
    reason: payload.reason || 'Actualización administrativa de presupuesto IA'
  });

  await recordAudit({
    businessId,
    userId: adminUser.id,
    action: 'UPDATE_AI_BUDGET',
    entityType: 'ai_usage_budgets',
    entityId: String(row.id),
    beforeData: beforeDto,
    afterData: afterDto
  });

  emitBudgetUpdated(businessId, { budgetId: Number(row.id), scopeType: row.scope_type, scopeId: row.scope_id });
  return afterDto;
}

async function getBudgetChangeHistory(businessId, budgetId) {
  const budget = await models.AiUsageBudget.findOne({
    where: { id: Number(budgetId), business_id: Number(businessId) }
  });
  if (!budget) {
    throw AppError.notFound('Presupuesto de IA no encontrado.');
  }

  const rows = await models.AiBudgetChangeLog.findAll({
    where: { business_id: Number(businessId), budget_id: Number(budgetId) },
    include: [{ model: models.User, as: 'actor', attributes: ['id', 'full_name'] }],
    order: [['created_at', 'DESC'], ['id', 'DESC']],
    limit: 50
  });

  return rows.map(r => ({
    id: Number(r.id),
    budgetId: Number(r.budget_id),
    actionType: r.action_type,
    changedBy: r.actor?.full_name || `Usuario #${r.changed_by}`,
    previousValues: safeJsonParse(r.previous_values_json, null),
    newValues: safeJsonParse(r.new_values_json, null),
    reason: r.reason || '',
    createdAt: r.createdAt || r.created_at
  }));
}

async function getUsersBudgetOverview(businessId) {
  const now = new Date();
  const [memberships, activeBudgets, alertsCountRows, pendingReqCount] = await Promise.all([
    models.BusinessUserRole.findAll({
      where: { business_id: Number(businessId), status: 'active' },
      include: [
        { model: models.User, as: 'user', attributes: ['id', 'full_name', 'email', 'status'] },
        { model: models.Role, as: 'role', attributes: ['id', 'code', 'name'] }
      ]
    }),
    models.AiUsageBudget.findAll({ where: { business_id: Number(businessId), status: 'active' } }),
    models.AiUsageAlert.count({ where: { business_id: Number(businessId), status: 'active', severity: { [Op.in]: ['critical', 'blocked'] } } }),
    models.AiBudgetRequest.count({ where: { business_id: Number(businessId), status: 'pending' } })
  ]);

  const companyBudget = activeBudgets.find(b => b.scope_type === 'company' && isBudgetCurrentlyScheduled(b, now)) || null;
  const companyWindows = getPeriodWindows(companyBudget?.timezone || 'America/Costa_Rica', now);
  const companyMonthUsage = await computeWindowUsage(businessId, {
    scopeType: 'company',
    windowStart: companyWindows.monthlyStart,
    windowEnd: companyWindows.monthlyEnd
  });

  const users = [];
  for (const m of memberships) {
    if (!m.user || m.user.status !== 'active') continue;
    const uid = Number(m.user.id);
    const roleCode = m.role?.code || 'operator';
    const applicable = resolveApplicableBudgets(activeBudgets, { userId: uid, roleCode, now });
    const tz = applicable.all[0]?.timezone || 'America/Costa_Rica';
    const windows = getPeriodWindows(tz, now);

    const [todayUsage, monthUsage, extra] = await Promise.all([
      computeWindowUsage(businessId, { scopeType: 'user', userId: uid, windowStart: windows.dailyStart, windowEnd: windows.dailyEnd }),
      computeWindowUsage(businessId, { scopeType: 'user', userId: uid, windowStart: windows.monthlyStart, windowEnd: windows.monthlyEnd }),
      getActiveExtensionTotals(businessId, uid, now)
    ]);

    const policy = computeUserEffectivePolicy({
      budgets: applicable,
      userUsageToday: todayUsage,
      userUsageMonth: monthUsage,
      companyUsageMonth: companyMonthUsage,
      extra,
      now
    });

    const directUserBudget = applicable.userBudgets[0] ? formatBudgetDto(applicable.userBudgets[0]) : null;
    users.push({
      userId: uid,
      fullName: m.member_display_name || m.user.full_name,
      email: m.user.email,
      roleCode,
      roleName: m.role?.name || ROLE_LABELS_ES[roleCode] || roleCode,
      tokensToday: todayUsage.confirmedTokens,
      tokensMonth: monthUsage.confirmedTokens,
      costTodayUsd: todayUsage.confirmedCostUsd,
      costMonthUsd: monthUsage.confirmedCostUsd,
      dailyTokenLimit: policy.effectiveDailyTokenLimit,
      monthlyTokenLimit: policy.effectiveMonthlyTokenLimit,
      monthlyCostLimit: policy.effectiveMonthlyCostLimit,
      availableMonthlyTokens: policy.remainingMonthlyTokens,
      utilizationPct: policy.utilizationPct,
      enforcementMode: policy.enforcementMode,
      status: policy.status,
      hasDirectBudget: Boolean(directUserBudget),
      directBudget: directUserBudget
    });
  }

  const companyLimit = companyBudget?.monthly_token_limit ? Number(companyBudget.monthly_token_limit) : null;
  const companyPct = companyLimit && companyLimit > 0
    ? Number(((companyMonthUsage.confirmedTokens / companyLimit) * 100).toFixed(1))
    : 0;

  return {
    summary: {
      companyBudget: companyBudget ? formatBudgetDto(companyBudget) : null,
      companyConsumedTokensMonth: companyMonthUsage.confirmedTokens,
      companyConsumedCostMonthUsd: companyMonthUsage.confirmedCostUsd,
      companyLimitTokensMonth: companyLimit,
      companyAvailableTokensMonth: companyLimit !== null ? Math.max(0, companyLimit - companyMonthUsage.confirmedTokens) : null,
      companyUtilizationPct: companyPct,
      usersNearLimit: users.filter(u => u.status === 'warning' || u.status === 'critical').length,
      usersBlocked: users.filter(u => u.status === 'blocked').length,
      criticalAlertsActive: alertsCountRows,
      pendingRequestsCount: pendingReqCount
    },
    users
  };
}

async function getRolesBudgetOverview(businessId) {
  const now = new Date();
  const [roles, memberships, activeBudgets] = await Promise.all([
    models.Role.findAll(),
    models.BusinessUserRole.findAll({ where: { business_id: Number(businessId), status: 'active' } }),
    models.AiUsageBudget.findAll({ where: { business_id: Number(businessId), status: 'active' } })
  ]);

  const roleById = new Map(roles.map(r => [Number(r.id), r]));
  const countsByCode = new Map(OFFICIAL_ROLES.map(c => [c, 0]));
  for (const m of memberships) {
    const r = roleById.get(Number(m.role_id));
    if (r) countsByCode.set(r.code, (countsByCode.get(r.code) || 0) + 1);
  }

  const items = [];
  for (const code of OFFICIAL_ROLES) {
    const budgetRow = activeBudgets.find(b => b.scope_type === 'role' && b.scope_id.toLowerCase() === code && isBudgetCurrentlyScheduled(b, now)) || null;
    const windows = getPeriodWindows(budgetRow?.timezone || 'America/Costa_Rica', now);
    const monthUsage = await computeWindowUsage(businessId, {
      scopeType: 'role',
      roleCode: code,
      windowStart: windows.monthlyStart,
      windowEnd: windows.monthlyEnd
    });

    items.push({
      roleCode: code,
      roleName: ROLE_LABELS_ES[code] || code,
      userCount: countsByCode.get(code) || 0,
      tokensMonth: monthUsage.confirmedTokens,
      costMonthUsd: monthUsage.confirmedCostUsd,
      budget: budgetRow ? formatBudgetDto(budgetRow) : null
    });
  }

  return items;
}

async function getMyBudgetStatus(businessId, user) {
  const now = new Date();
  const uid = Number(user.id);
  const roleCode = user.role;

  const activeBudgets = await models.AiUsageBudget.findAll({
    where: { business_id: Number(businessId), status: 'active' }
  });
  const applicable = resolveApplicableBudgets(activeBudgets, { userId: uid, roleCode, now });
  const primaryBudget = applicable.all[0] || null;
  const windows = getPeriodWindows(primaryBudget?.timezone || 'America/Costa_Rica', now);

  const [todayUsage, weekUsage, monthUsage, companyMonthUsage, extra, ownAlerts, ownRequests] = await Promise.all([
    computeWindowUsage(businessId, { scopeType: 'user', userId: uid, windowStart: windows.dailyStart, windowEnd: windows.dailyEnd }),
    computeWindowUsage(businessId, { scopeType: 'user', userId: uid, windowStart: windows.weeklyStart, windowEnd: windows.weeklyEnd }),
    computeWindowUsage(businessId, { scopeType: 'user', userId: uid, windowStart: windows.monthlyStart, windowEnd: windows.monthlyEnd }),
    computeWindowUsage(businessId, { scopeType: 'company', windowStart: windows.monthlyStart, windowEnd: windows.monthlyEnd }),
    getActiveExtensionTotals(businessId, uid, now),
    aiAlertService.listAlerts(businessId, { id: uid, role: roleCode, permissions: ['ai_alert:read'] }, { limit: 15 }),
    models.AiBudgetRequest.findAll({
      where: { business_id: Number(businessId), user_id: uid },
      order: [['created_at', 'DESC']],
      limit: 10
    })
  ]);

  const policy = computeUserEffectivePolicy({
    budgets: applicable,
    userUsageToday: todayUsage,
    userUsageMonth: monthUsage,
    companyUsageMonth: companyMonthUsage,
    extra,
    now
  });

  return {
    userId: uid,
    roleCode,
    hasActiveLimits: policy.hasActiveLimits,
    accessStatus: policy.status,
    enforcementMode: policy.enforcementMode,
    utilizationPct: policy.utilizationPct,
    warningThresholds: policy.warningThresholds,
    consumption: {
      todayTokens: todayUsage.confirmedTokens,
      todayCostUsd: todayUsage.confirmedCostUsd,
      weekTokens: weekUsage.confirmedTokens,
      monthTokens: monthUsage.confirmedTokens,
      monthCostUsd: monthUsage.confirmedCostUsd
    },
    limits: {
      dailyTokenLimit: policy.effectiveDailyTokenLimit,
      monthlyTokenLimit: policy.effectiveMonthlyTokenLimit,
      dailyCostLimit: policy.effectiveDailyCostLimit,
      monthlyCostLimit: policy.effectiveMonthlyCostLimit,
      remainingDailyTokens: policy.remainingDailyTokens,
      remainingMonthlyTokens: policy.remainingMonthlyTokens,
      temporaryExtensionTokens: extra.extraTokens,
      temporaryExtensionCostUsd: extra.extraCostUsd
    },
    renewal: {
      timezone: windows.timezone,
      resetsAtDaily: windows.resetsAtDaily,
      resetsAtMonthly: windows.resetsAtMonthly
    },
    alerts: ownAlerts,
    requests: ownRequests.map(r => ({
      id: Number(r.id),
      requestType: r.request_type,
      requestedTokens: r.requested_tokens !== null ? Number(r.requested_tokens) : null,
      requestedCostUsd: r.requested_cost_usd !== null ? Number(r.requested_cost_usd) : null,
      grantedTokens: r.granted_tokens !== null ? Number(r.granted_tokens) : null,
      status: r.status,
      reason: r.reason,
      reviewNotes: r.review_notes || null,
      expiresAt: r.expires_at || null,
      createdAt: r.createdAt || r.created_at
    }))
  };
}

async function createBudgetRequest(businessId, user, payload) {
  const existingPending = await models.AiBudgetRequest.findOne({
    where: { business_id: Number(businessId), user_id: Number(user.id), status: 'pending' }
  });
  if (existingPending) {
    throw AppError.conflict('Ya tienes una solicitud de ampliación pendiente de revisión administrativa.', 'BUDGET_REQUEST_ALREADY_PENDING');
  }

  const userBudget = await models.AiUsageBudget.findOne({
    where: { business_id: Number(businessId), scope_type: 'user', scope_id: String(user.id), status: 'active' }
  });

  const created = await models.AiBudgetRequest.create({
    business_id: Number(businessId),
    user_id: Number(user.id),
    budget_id: userBudget ? userBudget.id : null,
    request_type: payload.requestType || 'temporary_extension',
    requested_tokens: payload.requestedTokens ?? null,
    requested_cost_usd: payload.requestedCostUsd ?? null,
    reason: String(payload.reason).trim(),
    status: 'pending'
  });

  await recordAudit({
    businessId,
    userId: user.id,
    action: 'CREATE_AI_BUDGET_REQUEST',
    entityType: 'ai_budget_requests',
    entityId: String(created.id),
    afterData: {
      requestType: created.request_type,
      requestedTokens: created.requested_tokens,
      requestedCostUsd: created.requested_cost_usd
    }
  });

  await aiAlertService.persistAlertIdempotent({
    businessId,
    userId: user.id,
    budgetId: userBudget ? userBudget.id : null,
    scopeType: 'user',
    alertType: 'extension_requested',
    severity: 'info',
    message: `El usuario ${user.fullName || `#${user.id}`} solicitó una ampliación de presupuesto de IA (${payload.requestedTokens ? `${Number(payload.requestedTokens).toLocaleString('es-CR')} tokens` : 'ajuste operativo'}): "${created.reason.slice(0, 120)}".`,
    recommendedAction: 'Revisar y aprobar o rechazar la solicitud en Centro de IA · Presupuestos y alertas.',
    notifyTargets: 'admin',
    notifyChannels: ['in_app', 'email']
  }).catch(() => {});

  emitBudgetUpdated(businessId, { requestId: Number(created.id), userId: Number(user.id) });
  return {
    id: Number(created.id),
    userId: Number(created.user_id),
    requestType: created.request_type,
    requestedTokens: created.requested_tokens !== null ? Number(created.requested_tokens) : null,
    requestedCostUsd: created.requested_cost_usd !== null ? Number(created.requested_cost_usd) : null,
    reason: created.reason,
    status: created.status,
    createdAt: created.createdAt || created.created_at
  };
}

async function listBudgetRequests(businessId, user, filters = {}) {
  const isPrivileged = aiAlertService.canManageAllAlerts(user) || (Array.isArray(user.permissions) && user.permissions.includes('ai_budget_request:approve'));
  const where = { business_id: Number(businessId) };
  if (!isPrivileged) {
    where.user_id = Number(user.id);
  }
  if (filters.status && filters.status !== 'all') {
    where.status = String(filters.status);
  }

  const rows = await models.AiBudgetRequest.findAll({
    where,
    include: [
      { model: models.User, as: 'requester', attributes: ['id', 'full_name', 'email'] },
      { model: models.User, as: 'reviewer', attributes: ['id', 'full_name'] }
    ],
    order: [['created_at', 'DESC'], ['id', 'DESC']],
    limit: 100
  });

  return rows.map(r => ({
    id: Number(r.id),
    businessId: Number(r.business_id),
    userId: Number(r.user_id),
    userName: r.requester?.full_name || `Usuario #${r.user_id}`,
    userEmail: r.requester?.email || null,
    budgetId: r.budget_id ? Number(r.budget_id) : null,
    requestType: r.request_type,
    requestedTokens: r.requested_tokens !== null ? Number(r.requested_tokens) : null,
    requestedCostUsd: r.requested_cost_usd !== null ? Number(r.requested_cost_usd) : null,
    grantedTokens: r.granted_tokens !== null ? Number(r.granted_tokens) : null,
    grantedCostUsd: r.granted_cost_usd !== null ? Number(r.granted_cost_usd) : null,
    reason: r.reason,
    status: r.status,
    reviewedBy: r.reviewer?.full_name || null,
    reviewedAt: r.reviewed_at || null,
    reviewNotes: r.review_notes || null,
    expiresAt: r.expires_at || null,
    createdAt: r.createdAt || r.created_at
  }));
}

async function approveBudgetRequest(businessId, adminUser, requestId, payload = {}) {
  const reqRow = await models.AiBudgetRequest.findOne({
    where: { id: Number(requestId), business_id: Number(businessId) }
  });
  if (!reqRow) {
    throw AppError.notFound('Solicitud de ampliación no encontrada.');
  }
  if (reqRow.status !== 'pending') {
    throw AppError.conflict('Esta solicitud ya fue procesada anteriormente.');
  }

  const grantedTokens = payload.grantedTokens !== undefined && payload.grantedTokens !== null
    ? Number(payload.grantedTokens)
    : (reqRow.requested_tokens !== null ? Number(reqRow.requested_tokens) : 50000);
  const grantedCostUsd = payload.grantedCostUsd !== undefined && payload.grantedCostUsd !== null
    ? Number(payload.grantedCostUsd)
    : (reqRow.requested_cost_usd !== null ? Number(reqRow.requested_cost_usd) : null);
  const requestType = payload.requestType || reqRow.request_type || 'temporary_extension';
  const expiresAt = requestType === 'temporary_extension'
    ? (payload.expiresAt ? new Date(payload.expiresAt) : new Date(Date.now() + 7 * 86400000))
    : null;

  await withTransactionRetry(async (transaction) => {
    await reqRow.update({
      request_type: requestType,
      granted_tokens: grantedTokens,
      granted_cost_usd: grantedCostUsd,
      status: 'approved',
      reviewed_by: adminUser.id,
      reviewed_at: new Date(),
      review_notes: payload.reviewNotes || 'Ampliación aprobada',
      expires_at: expiresAt
    }, { transaction });

    let userBudget = await models.AiUsageBudget.findOne({
      where: { business_id: Number(businessId), scope_type: 'user', scope_id: String(reqRow.user_id), status: 'active' },
      transaction
    });

    if (requestType === 'permanent_increase') {
      const before = userBudget ? formatBudgetDto(userBudget) : null;
      if (userBudget) {
        const nextMonthly = userBudget.monthly_token_limit !== null ? Number(userBudget.monthly_token_limit) + grantedTokens : grantedTokens;
        const nextDaily = userBudget.daily_token_limit !== null ? Number(userBudget.daily_token_limit) + grantedTokens : null;
        await userBudget.update({
          monthly_token_limit: nextMonthly,
          ...(nextDaily !== null ? { daily_token_limit: nextDaily } : {}),
          ...(grantedCostUsd !== null && userBudget.monthly_cost_limit !== null
            ? { monthly_cost_limit: Number(userBudget.monthly_cost_limit) + grantedCostUsd }
            : {}),
          updated_by: adminUser.id
        }, { transaction });
      } else {
        userBudget = await models.AiUsageBudget.create({
          business_id: Number(businessId),
          scope_type: 'user',
          scope_id: String(reqRow.user_id),
          monthly_token_limit: grantedTokens,
          monthly_cost_limit: grantedCostUsd,
          enforcement_mode: 'warn',
          created_by: adminUser.id,
          updated_by: adminUser.id
        }, { transaction });
      }

      await models.AiBudgetChangeLog.create({
        business_id: Number(businessId),
        budget_id: userBudget.id,
        target_user_id: reqRow.user_id,
        changed_by: adminUser.id,
        action_type: 'approve_permanent_increase',
        previous_values_json: before ? JSON.stringify(before) : null,
        new_values_json: JSON.stringify(formatBudgetDto(userBudget)),
        reason: payload.reviewNotes || reqRow.reason
      }, { transaction });
    } else {
      await models.AiBudgetChangeLog.create({
        business_id: Number(businessId),
        budget_id: userBudget ? userBudget.id : null,
        target_user_id: reqRow.user_id,
        changed_by: adminUser.id,
        action_type: 'approve_temporary_extension',
        previous_values_json: null,
        new_values_json: JSON.stringify({ grantedTokens, grantedCostUsd, expiresAt }),
        reason: payload.reviewNotes || reqRow.reason
      }, { transaction });
    }
  });

  await aiAlertService.resolveAlertsForUser(businessId, reqRow.user_id).catch(() => {});

  await recordAudit({
    businessId,
    userId: adminUser.id,
    action: 'APPROVE_AI_BUDGET_REQUEST',
    entityType: 'ai_budget_requests',
    entityId: String(reqRow.id),
    afterData: { requestType, grantedTokens, grantedCostUsd, expiresAt }
  });

  await aiAlertService.persistAlertIdempotent({
    businessId,
    userId: reqRow.user_id,
    scopeType: 'user',
    alertType: 'extension_resolved',
    severity: 'info',
    message: `Tu solicitud de ampliación de presupuesto de IA fue aprobada por +${grantedTokens.toLocaleString('es-CR')} tokens${expiresAt ? ` hasta ${expiresAt.toISOString().slice(0, 10)}` : ''}.`,
    recommendedAction: 'Ya puedes retomar tus consultas autorizadas en el Asistente de IA.',
    notifyTargets: 'user',
    notifyChannels: ['in_app', 'email']
  }).catch(() => {});

  emitBudgetUpdated(businessId, { userId: Number(reqRow.user_id), requestId: Number(reqRow.id), status: 'approved' });
  return { id: Number(reqRow.id), status: 'approved', requestType, grantedTokens, grantedCostUsd, expiresAt };
}

async function rejectBudgetRequest(businessId, adminUser, requestId, payload = {}) {
  const reqRow = await models.AiBudgetRequest.findOne({
    where: { id: Number(requestId), business_id: Number(businessId) }
  });
  if (!reqRow) {
    throw AppError.notFound('Solicitud de ampliación no encontrada.');
  }
  if (reqRow.status !== 'pending') {
    throw AppError.conflict('Esta solicitud ya fue procesada anteriormente.');
  }

  await reqRow.update({
    status: 'rejected',
    reviewed_by: adminUser.id,
    reviewed_at: new Date(),
    review_notes: payload.reviewNotes || 'Solicitud rechazada por administración'
  });

  await recordAudit({
    businessId,
    userId: adminUser.id,
    action: 'REJECT_AI_BUDGET_REQUEST',
    entityType: 'ai_budget_requests',
    entityId: String(reqRow.id),
    afterData: { reviewNotes: reqRow.review_notes }
  });

  await aiAlertService.persistAlertIdempotent({
    businessId,
    userId: reqRow.user_id,
    scopeType: 'user',
    alertType: 'extension_resolved',
    severity: 'warning',
    message: `Tu solicitud de ampliación de presupuesto de IA fue rechazada. Motivo: ${reqRow.review_notes}.`,
    recommendedAction: 'Espera al próximo período de renovación o contacta al administrador.',
    notifyTargets: 'user',
    notifyChannels: ['in_app', 'email']
  }).catch(() => {});

  emitBudgetUpdated(businessId, { userId: Number(reqRow.user_id), requestId: Number(reqRow.id), status: 'rejected' });
  return { id: Number(reqRow.id), status: 'rejected', reviewNotes: reqRow.review_notes };
}

module.exports = {
  OFFICIAL_ROLES,
  getPeriodWindows,
  estimateCallCapacity,
  cleanupExpiredReservations,
  reserveBudgetCapacity,
  reconcileBudgetReservation,
  listBudgets,
  createBudget,
  updateBudget,
  getBudgetChangeHistory,
  getUsersBudgetOverview,
  getRolesBudgetOverview,
  getMyBudgetStatus,
  createBudgetRequest,
  listBudgetRequests,
  approveBudgetRequest,
  rejectBudgetRequest
};
