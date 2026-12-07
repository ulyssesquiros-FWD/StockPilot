const { z } = require('zod');
const aiBudgetService = require('../services/agents/aiBudgetService');
const aiAlertService = require('../services/agents/aiAlertService');

const budgetPayloadSchema = z.object({
  scopeType: z.enum(['company', 'role', 'user']),
  scopeId: z.string().trim().min(1).max(64).optional(),
  dailyTokenLimit: z.coerce.number().int().min(0).nullable().optional(),
  weeklyTokenLimit: z.coerce.number().int().min(0).nullable().optional(),
  monthlyTokenLimit: z.coerce.number().int().min(0).nullable().optional(),
  dailyCostLimit: z.coerce.number().min(0).max(100000).nullable().optional(),
  monthlyCostLimit: z.coerce.number().min(0).max(100000).nullable().optional(),
  warningThresholds: z.array(z.coerce.number().int().min(1).max(100)).min(1).max(8).optional(),
  enforcementMode: z.enum(['monitor_only', 'warn', 'block', 'block_with_approval']).optional(),
  notifyTargets: z.enum(['admin', 'user', 'both']).optional(),
  notifyChannels: z.array(z.enum(['in_app', 'email'])).min(1).optional(),
  reminderFrequency: z.enum(['once_per_threshold', 'daily_summary']).optional(),
  isException: z.boolean().optional(),
  exceptionNote: z.string().trim().max(255).nullable().optional(),
  startsAt: z.string().trim().max(40).optional(),
  endsAt: z.string().trim().max(40).nullable().optional(),
  timezone: z.string().trim().max(60).optional(),
  status: z.enum(['active', 'inactive']).optional(),
  reason: z.string().trim().max(255).optional()
});

const updateBudgetSchema = budgetPayloadSchema.omit({ scopeType: true, scopeId: true }).partial();

const createRequestSchema = z.object({
  requestType: z.enum(['temporary_extension', 'permanent_increase']).optional().default('temporary_extension'),
  requestedTokens: z.coerce.number().int().min(100).max(100000000).nullable().optional(),
  requestedCostUsd: z.coerce.number().min(0.01).max(10000).nullable().optional(),
  reason: z.string().trim().min(5, 'Explica brevemente por qué necesitas ampliar tu presupuesto.').max(600)
});

const approveRequestSchema = z.object({
  requestType: z.enum(['temporary_extension', 'permanent_increase']).optional(),
  grantedTokens: z.coerce.number().int().min(1).max(100000000).nullable().optional(),
  grantedCostUsd: z.coerce.number().min(0).max(100000).nullable().optional(),
  expiresAt: z.string().trim().max(40).nullable().optional(),
  reviewNotes: z.string().trim().max(255).optional()
});

const rejectRequestSchema = z.object({
  reviewNotes: z.string().trim().min(3, 'Indica el motivo del rechazo.').max(255).optional()
});

async function listBudgets(req, res, next) {
  try {
    const data = await aiBudgetService.listBudgets(req.tenantId);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function createBudget(req, res, next) {
  try {
    const data = await aiBudgetService.createBudget(req.tenantId, req.user, req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function updateBudget(req, res, next) {
  try {
    const data = await aiBudgetService.updateBudget(req.tenantId, req.user, req.params.id, req.body);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getUsersBudgets(req, res, next) {
  try {
    const data = await aiBudgetService.getUsersBudgetOverview(req.tenantId);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getRolesBudgets(req, res, next) {
  try {
    const data = await aiBudgetService.getRolesBudgetOverview(req.tenantId);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getMyBudget(req, res, next) {
  try {
    const data = await aiBudgetService.getMyBudgetStatus(req.tenantId, req.user);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getBudgetHistory(req, res, next) {
  try {
    const data = await aiBudgetService.getBudgetChangeHistory(req.tenantId, req.params.id);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function listAlerts(req, res, next) {
  try {
    const data = await aiAlertService.listAlerts(req.tenantId, req.user, req.query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function markAlertRead(req, res, next) {
  try {
    const data = await aiAlertService.markAlertRead(req.tenantId, req.user, req.params.id);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function createBudgetRequest(req, res, next) {
  try {
    const data = await aiBudgetService.createBudgetRequest(req.tenantId, req.user, req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function listBudgetRequests(req, res, next) {
  try {
    const data = await aiBudgetService.listBudgetRequests(req.tenantId, req.user, req.query);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function approveBudgetRequest(req, res, next) {
  try {
    const data = await aiBudgetService.approveBudgetRequest(req.tenantId, req.user, req.params.id, req.body);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function rejectBudgetRequest(req, res, next) {
  try {
    const data = await aiBudgetService.rejectBudgetRequest(req.tenantId, req.user, req.params.id, req.body);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  budgetPayloadSchema,
  updateBudgetSchema,
  createRequestSchema,
  approveRequestSchema,
  rejectRequestSchema,
  listBudgets,
  createBudget,
  updateBudget,
  getUsersBudgets,
  getRolesBudgets,
  getMyBudget,
  getBudgetHistory,
  listAlerts,
  markAlertRead,
  createBudgetRequest,
  listBudgetRequests,
  approveBudgetRequest,
  rejectBudgetRequest
};
