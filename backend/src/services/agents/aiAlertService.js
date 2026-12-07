const models = require('../../models');
const AppError = require('../../utils/AppError');
const emailService = require('../email/emailService');
const { emitBudgetAlert } = require('./aiUsageEvents');

const PERIOD_LABELS_ES = {
  daily: 'diario',
  weekly: 'semanal',
  monthly: 'mensual'
};

function safeParseJsonArray(raw, fallback) {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function parseThresholds(raw) {
  const arr = Array.isArray(raw) ? raw : safeParseJsonArray(raw, [50, 75, 90, 100]);
  const clean = [...new Set(arr.map(n => Number(n)).filter(n => Number.isFinite(n) && n > 0 && n <= 100))];
  return clean.length > 0 ? clean.sort((a, b) => a - b) : [50, 75, 90, 100];
}

function resolveSeverityForThreshold(threshold) {
  if (threshold >= 100) return 'blocked';
  if (threshold >= 90) return 'critical';
  if (threshold >= 75) return 'warning';
  return 'info';
}

function canManageAllAlerts(user) {
  if (!user) return false;
  if (String(user.role || '').toLowerCase() === 'admin') return true;
  const perms = new Set(user.permissions || []);
  return perms.has('ai_alert:manage') || perms.has('ai_budget:manage') || perms.has('ai_usage:detail');
}

function formatAlertDto(row) {
  return {
    id: Number(row.id),
    businessId: Number(row.business_id),
    userId: row.user_id ? Number(row.user_id) : null,
    userName: row.user?.full_name || null,
    budgetId: row.budget_id ? Number(row.budget_id) : null,
    scopeType: row.scope_type,
    alertType: row.alert_type,
    severity: row.severity,
    threshold: row.threshold !== null && row.threshold !== undefined ? Number(row.threshold) : null,
    periodType: row.period_type || null,
    periodKey: row.period_key || null,
    consumedTokens: row.consumed_tokens !== null && row.consumed_tokens !== undefined ? Number(row.consumed_tokens) : null,
    limitTokens: row.limit_tokens !== null && row.limit_tokens !== undefined ? Number(row.limit_tokens) : null,
    remainingTokens: row.remaining_tokens !== null && row.remaining_tokens !== undefined ? Number(row.remaining_tokens) : null,
    utilizationPct: row.utilization_pct !== null && row.utilization_pct !== undefined ? Number(row.utilization_pct) : null,
    consumedCostUsd: row.consumed_cost !== null && row.consumed_cost !== undefined ? Number(row.consumed_cost) : null,
    limitCostUsd: row.limit_cost !== null && row.limit_cost !== undefined ? Number(row.limit_cost) : null,
    message: row.message,
    recommendedAction: row.recommended_action || null,
    status: row.status,
    notificationStatus: row.notification_status,
    readAt: row.read_at || null,
    resolvedAt: row.resolved_at || null,
    createdAt: row.createdAt || row.created_at
  };
}

async function resolveNotificationEmails(businessId, { notifyTargets = 'both', targetUserId = null }) {
  const recipients = new Set();

  if ((notifyTargets === 'user' || notifyTargets === 'both') && targetUserId) {
    const u = await models.User.findByPk(Number(targetUserId));
    if (u && u.status === 'active' && u.email) {
      recipients.add(u.email);
    }
  }

  if (notifyTargets === 'admin' || notifyTargets === 'both') {
    const adminRole = await models.Role.findOne({ where: { code: 'admin' } });
    if (adminRole) {
      const memberships = await models.BusinessUserRole.findAll({
        where: { business_id: Number(businessId), role_id: adminRole.id, status: 'active' },
        include: [{ model: models.User, as: 'user', attributes: ['id', 'email', 'status'] }]
      });
      for (const m of memberships) {
        if (m.user && m.user.status === 'active' && m.user.email) {
          recipients.add(m.user.email);
        }
      }
    }
  }

  return [...recipients];
}

async function deliverOptionalEmail({ businessId, notifyTargets, notifyChannels, targetUserId, subject, message, recommendedAction }) {
  const channels = Array.isArray(notifyChannels) ? notifyChannels : safeParseJsonArray(notifyChannels, ['in_app']);
  if (!channels.includes('email')) {
    return 'delivered_in_app';
  }
  if (!emailService.isSmtpConfigured()) {
    return 'email_skipped_unconfigured';
  }

  const emails = await resolveNotificationEmails(businessId, { notifyTargets, targetUserId });
  if (emails.length === 0) {
    return 'delivered_in_app';
  }

  let anySent = false;
  for (const to of emails) {
    const res = await emailService.sendEmail({
      to,
      subject,
      text: `${message}\n\nAcción recomendada: ${recommendedAction || 'Revisar presupuesto de IA en StockPilot.'}`,
      html: `<p>${message}</p>${recommendedAction ? `<p><strong>Acción recomendada:</strong> ${recommendedAction}</p>` : ''}`,
      meta: { template: 'ai_budget_alert', businessId: Number(businessId) }
    });
    if (res && res.sent) anySent = true;
  }

  return anySent ? 'delivered_email' : 'email_failed';
}

async function persistAlertIdempotent({
  businessId,
  userId = null,
  budgetId = null,
  scopeType = 'company',
  alertType,
  severity = 'warning',
  threshold = null,
  periodType = null,
  periodKey = null,
  dedupKey = null,
  consumedTokens = null,
  limitTokens = null,
  remainingTokens = null,
  utilizationPct = null,
  consumedCost = null,
  limitCost = null,
  message,
  recommendedAction = null,
  notifyTargets = 'both',
  notifyChannels = ['in_app']
}) {
  if (dedupKey) {
    const existing = await models.AiUsageAlert.findOne({ where: { dedup_key: String(dedupKey).slice(0, 160) } });
    if (existing) {
      return null;
    }
  }

  const cleanDedup = dedupKey ? String(dedupKey).slice(0, 160) : null;
  let created;
  try {
    created = await models.AiUsageAlert.create({
      business_id: Number(businessId),
      user_id: userId ? Number(userId) : null,
      budget_id: budgetId ? Number(budgetId) : null,
      scope_type: scopeType,
      alert_type: alertType,
      severity,
      threshold,
      period_type: periodType,
      period_key: periodKey,
      dedup_key: cleanDedup,
      consumed_tokens: consumedTokens,
      limit_tokens: limitTokens,
      remaining_tokens: remainingTokens,
      utilization_pct: utilizationPct,
      consumed_cost: consumedCost,
      limit_cost: limitCost,
      message,
      recommended_action: recommendedAction ? String(recommendedAction).slice(0, 255) : null,
      status: 'active',
      notification_status: 'delivered_in_app'
    });
  } catch (err) {
    if (cleanDedup) {
      return null;
    }
    throw err;
  }

  const notifStatus = await deliverOptionalEmail({
    businessId,
    notifyTargets,
    notifyChannels,
    targetUserId: userId,
    subject: `StockPilot · Alerta de consumo IA (${severity.toUpperCase()})`,
    message,
    recommendedAction
  }).catch(() => 'delivered_in_app');

  if (notifStatus !== 'delivered_in_app') {
    await created.update({ notification_status: notifStatus }).catch(() => {});
  }

  const dto = formatAlertDto(created);
  emitBudgetAlert(businessId, { alert: dto });
  return dto;
}

async function evaluateBudgetThresholds({
  businessId,
  budget,
  periodWindows,
  usageByPeriod,
  targetUser = null,
  effectiveLimits = {}
}) {
  if (!budget || budget.status !== 'active') return [];

  const thresholds = parseThresholds(budget.warning_thresholds_json);
  const channels = safeParseJsonArray(budget.notify_channels_json, ['in_app']);
  const createdAlerts = [];

  const checks = [
    {
      periodType: 'daily',
      periodKey: periodWindows.dailyKey,
      alertType: 'token_limit',
      consumedTokens: usageByPeriod.daily?.tokens ?? 0,
      limitTokens: effectiveLimits.dailyTokenLimit ?? (budget.daily_token_limit !== null ? Number(budget.daily_token_limit) : null),
      consumedCost: usageByPeriod.daily?.costUsd ?? 0,
      limitCost: effectiveLimits.dailyCostLimit ?? (budget.daily_cost_limit !== null ? Number(budget.daily_cost_limit) : null)
    },
    {
      periodType: 'weekly',
      periodKey: periodWindows.weeklyKey,
      alertType: 'token_limit',
      consumedTokens: usageByPeriod.weekly?.tokens ?? 0,
      limitTokens: effectiveLimits.weeklyTokenLimit ?? (budget.weekly_token_limit !== null ? Number(budget.weekly_token_limit) : null),
      consumedCost: usageByPeriod.weekly?.costUsd ?? 0,
      limitCost: null
    },
    {
      periodType: 'monthly',
      periodKey: periodWindows.monthlyKey,
      alertType: 'token_limit',
      consumedTokens: usageByPeriod.monthly?.tokens ?? 0,
      limitTokens: effectiveLimits.monthlyTokenLimit ?? (budget.monthly_token_limit !== null ? Number(budget.monthly_token_limit) : null),
      consumedCost: usageByPeriod.monthly?.costUsd ?? 0,
      limitCost: effectiveLimits.monthlyCostLimit ?? (budget.monthly_cost_limit !== null ? Number(budget.monthly_cost_limit) : null)
    }
  ];

  const actorLabel = budget.scope_type === 'user'
    ? `El usuario ${targetUser?.fullName || `#${budget.scope_id}`}`
    : budget.scope_type === 'role'
      ? `El rol ${budget.scope_id}`
      : 'La empresa en StockPilot';

  const ownerUserId = budget.scope_type === 'user' ? Number(budget.scope_id) : (targetUser?.id || null);

  for (const c of checks) {
    // Token-based threshold evaluation
    if (c.limitTokens && c.limitTokens > 0) {
      const pct = Number(((c.consumedTokens / c.limitTokens) * 100).toFixed(2));
      const remaining = Math.max(0, c.limitTokens - c.consumedTokens);
      for (const th of thresholds) {
        if (pct >= th) {
          const dedupKey = `${Number(businessId)}:${Number(budget.id)}:${budget.scope_type}:${budget.scope_id}:tok:${c.periodKey}:${th}`;
          const severity = resolveSeverityForThreshold(th);
          const periodName = PERIOD_LABELS_ES[c.periodType] || c.periodType;
          const message = `${actorLabel} ha alcanzado el ${Math.min(100, Math.round(pct))}% (umbral ${th}%) de su presupuesto ${periodName} de tokens IA (${c.consumedTokens.toLocaleString('es-CR')} de ${c.limitTokens.toLocaleString('es-CR')} tokens; quedan ${remaining.toLocaleString('es-CR')} disponibles; costo estimado $${Number(c.consumedCost || 0).toFixed(4)} USD).`;
          const recommendedAction = th >= 100
            ? 'Revisar política vigente, solicitar o aprobar una ampliación de presupuesto o esperar el próximo período.'
            : 'Monitorear consultas extensas y considerar ajustar límites si el equipo requiere mayor capacidad.';

          const saved = await persistAlertIdempotent({
            businessId,
            userId: ownerUserId,
            budgetId: budget.id,
            scopeType: budget.scope_type,
            alertType: 'token_limit',
            severity,
            threshold: th,
            periodType: c.periodType,
            periodKey: c.periodKey,
            dedupKey,
            consumedTokens: c.consumedTokens,
            limitTokens: c.limitTokens,
            remainingTokens: remaining,
            utilizationPct: pct,
            consumedCost: c.consumedCost,
            limitCost: c.limitCost,
            message,
            recommendedAction,
            notifyTargets: budget.notify_targets,
            notifyChannels: channels
          });
          if (saved) createdAlerts.push(saved);
        }
      }
    }

    // Cost-based threshold evaluation
    if (c.limitCost && c.limitCost > 0) {
      const costPct = Number(((c.consumedCost / c.limitCost) * 100).toFixed(2));
      for (const th of thresholds) {
        if (costPct >= th) {
          const dedupKey = `${Number(businessId)}:${Number(budget.id)}:${budget.scope_type}:${budget.scope_id}:usd:${c.periodKey}:${th}`;
          const severity = resolveSeverityForThreshold(th);
          const periodName = PERIOD_LABELS_ES[c.periodType] || c.periodType;
          const message = `${actorLabel} ha consumido el ${Math.min(100, Math.round(costPct))}% (umbral ${th}%) del presupuesto monetario ${periodName} de IA ($${Number(c.consumedCost).toFixed(4)} de $${Number(c.limitCost).toFixed(2)} USD; ${c.consumedTokens.toLocaleString('es-CR')} tokens).`;
          const recommendedAction = th >= 100
            ? 'Límite de gasto USD alcanzado; revisar política o aprobar ampliación temporal.'
            : 'Revisar modelos de mayor costo por millón y uso por funcionalidad.';

          const saved = await persistAlertIdempotent({
            businessId,
            userId: ownerUserId,
            budgetId: budget.id,
            scopeType: budget.scope_type,
            alertType: 'cost_limit',
            severity,
            threshold: th,
            periodType: c.periodType,
            periodKey: c.periodKey,
            dedupKey,
            consumedTokens: c.consumedTokens,
            limitTokens: c.limitTokens,
            remainingTokens: c.limitTokens ? Math.max(0, c.limitTokens - c.consumedTokens) : null,
            utilizationPct: costPct,
            consumedCost: c.consumedCost,
            limitCost: c.limitCost,
            message,
            recommendedAction,
            notifyTargets: budget.notify_targets,
            notifyChannels: channels
          });
          if (saved) createdAlerts.push(saved);
        }
      }
    }
  }

  return createdAlerts;
}

async function listAlerts(businessId, user, filters = {}) {
  const where = { business_id: Number(businessId) };
  if (!canManageAllAlerts(user)) {
    where.user_id = Number(user.id);
  } else if (filters.userId) {
    where.user_id = Number(filters.userId);
  }

  if (filters.status && filters.status !== 'all') {
    where.status = String(filters.status);
  }
  if (filters.severity) {
    where.severity = String(filters.severity);
  }
  if (filters.unreadOnly === 'true' || filters.unreadOnly === true) {
    where.read_at = null;
  }

  const rows = await models.AiUsageAlert.findAll({
    where,
    include: [{ model: models.User, as: 'user', attributes: ['id', 'full_name'] }],
    order: [['created_at', 'DESC'], ['id', 'DESC']],
    limit: Math.min(200, Math.max(1, Number(filters.limit) || 50))
  });

  return rows.map(formatAlertDto);
}

async function markAlertRead(businessId, user, alertId) {
  const row = await models.AiUsageAlert.findOne({
    where: { id: Number(alertId), business_id: Number(businessId) }
  });
  if (!row) {
    throw AppError.notFound('Alerta de consumo IA no encontrada.');
  }
  if (!canManageAllAlerts(user) && Number(row.user_id) !== Number(user.id)) {
    throw AppError.forbidden('No cuenta con permisos para actualizar esta alerta.');
  }
  if (!row.read_at) {
    await row.update({ read_at: new Date() });
  }
  return formatAlertDto(row);
}

async function resolveAlertsForUser(businessId, userId) {
  await models.AiUsageAlert.update(
    { status: 'resolved', resolved_at: new Date() },
    {
      where: {
        business_id: Number(businessId),
        user_id: Number(userId),
        status: 'active'
      }
    }
  );
}

module.exports = {
  parseThresholds,
  canManageAllAlerts,
  persistAlertIdempotent,
  evaluateBudgetThresholds,
  listAlerts,
  markAlertRead,
  resolveAlertsForUser
};
