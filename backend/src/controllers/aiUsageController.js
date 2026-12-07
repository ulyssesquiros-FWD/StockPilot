const { z } = require('zod');
const aiUsageService = require('../services/agents/aiUsageService');
const aiPricingService = require('../services/agents/aiPricingService');
const { subscribeTenantUsage } = require('../services/agents/aiUsageEvents');
const { recordAudit } = require('../services/auditService');

const usageFilterQuerySchema = z.object({
  preset: z.enum(['today', '7d', '30d', 'this_month', 'last_month', 'custom']).optional(),
  startDate: z.string().trim().max(30).optional(),
  endDate: z.string().trim().max(30).optional(),
  provider: z.string().trim().max(60).optional(),
  model: z.string().trim().max(120).optional(),
  feature: z.string().trim().max(50).optional(),
  agentId: z.string().trim().max(20).optional(),
  status: z.string().trim().max(40).optional(),
  userId: z.coerce.number().int().positive().optional(),
  search: z.string().trim().max(120).optional(),
  sortBy: z.enum(['created_at', 'total_tokens', 'total_cost', 'model', 'feature', 'status']).optional(),
  sortDir: z.enum(['asc', 'desc', 'ASC', 'DESC']).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  format: z.enum(['csv', 'xlsx']).optional(),
  bypassCache: z.string().optional()
});

const createPricingSchema = z.object({
  provider: z.string().trim().min(2).max(60),
  model: z.string().trim().min(2).max(120),
  pricingVersion: z.string().trim().min(2).max(80).optional(),
  inputPricePerMillion: z.coerce.number().min(0).max(10000),
  outputPricePerMillion: z.coerce.number().min(0).max(10000),
  cachedInputPricePerMillion: z.coerce.number().min(0).max(10000).nullable().optional(),
  reasoningPricePerMillion: z.coerce.number().min(0).max(10000).nullable().optional(),
  otherPriceNotes: z.string().trim().max(255).nullable().optional(),
  currency: z.string().trim().min(3).max(10).optional().default('USD'),
  effectiveFrom: z.string().trim().max(40).optional(),
  effectiveTo: z.string().trim().max(40).nullable().optional(),
  isActive: z.boolean().optional().default(true),
  source: z.string().trim().min(3, 'Indique la fuente verificable de la tarifa.').max(255),
  verifiedAt: z.string().trim().max(40).optional()
});

const updatePricingSchema = z.object({
  pricingVersion: z.string().trim().min(2).max(80).optional(),
  inputPricePerMillion: z.coerce.number().min(0).max(10000).optional(),
  outputPricePerMillion: z.coerce.number().min(0).max(10000).optional(),
  cachedInputPricePerMillion: z.coerce.number().min(0).max(10000).nullable().optional(),
  reasoningPricePerMillion: z.coerce.number().min(0).max(10000).nullable().optional(),
  otherPriceNotes: z.string().trim().max(255).nullable().optional(),
  currency: z.string().trim().min(3).max(10).optional(),
  effectiveFrom: z.string().trim().max(40).optional(),
  effectiveTo: z.string().trim().max(40).nullable().optional(),
  isActive: z.boolean().optional(),
  source: z.string().trim().min(3).max(255).optional(),
  verifiedAt: z.string().trim().max(40).optional()
});

function normalizeQueryFilters(query = {}) {
  const clean = {};
  for (const [k, v] of Object.entries(query)) {
    if (v !== '' && v !== undefined && v !== null) {
      clean[k] = v;
    }
  }
  if (clean.bypassCache === 'true' || clean.bypassCache === '1') {
    clean.bypassCache = true;
  } else {
    delete clean.bypassCache;
  }
  return clean;
}

async function getUsageSummary(req, res, next) {
  try {
    const filters = normalizeQueryFilters(req.query);
    const data = await aiUsageService.getUsageSummary(req.tenantId, req.user, filters);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getUsageHistory(req, res, next) {
  try {
    const filters = normalizeQueryFilters(req.query);
    const data = await aiUsageService.getUsageHistory(req.tenantId, req.user, filters);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getUsageDetail(req, res, next) {
  try {
    const data = await aiUsageService.getUsageDetail(req.tenantId, req.user, req.params.id);
    await recordAudit({
      businessId: req.tenantId,
      userId: req.user.id,
      action: 'VIEW_AI_USAGE_DETAIL',
      entityType: 'ai_usage_logs',
      entityId: String(req.params.id),
      afterData: { model: data.record?.model, provider: data.record?.provider }
    }).catch(() => {});
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getUsageByFeature(req, res, next) {
  try {
    const filters = normalizeQueryFilters(req.query);
    const data = await aiUsageService.getUsageByFeature(req.tenantId, req.user, filters);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getUsageByAgent(req, res, next) {
  try {
    const filters = normalizeQueryFilters(req.query);
    const data = await aiUsageService.getUsageByAgent(req.tenantId, req.user, filters);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getUsageByModel(req, res, next) {
  try {
    const filters = normalizeQueryFilters(req.query);
    const data = await aiUsageService.getUsageByModel(req.tenantId, req.user, filters);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getUsageTimeline(req, res, next) {
  try {
    const filters = normalizeQueryFilters(req.query);
    const data = await aiUsageService.getUsageTimeline(req.tenantId, req.user, filters);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getSessionUsage(req, res, next) {
  try {
    const data = await aiUsageService.getSessionUsage(req.tenantId, req.user, req.params.requestId);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function exportUsage(req, res, next) {
  try {
    const filters = normalizeQueryFilters(req.query);
    const format = filters.format || 'csv';
    const { buffer, fileName, mimeType } = await aiUsageService.exportUsage(req.tenantId, req.user, filters, format);
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(200).send(buffer);
  } catch (err) {
    next(err);
  }
}

function streamUsageEvents(req, res) {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }

  const sendEvent = (event, payload) => {
    try {
      res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
    } catch {
      // Stream closed
    }
  };

  sendEvent('connected', {
    businessId: Number(req.tenantId),
    connectedAt: new Date().toISOString()
  });

  const unsubscribe = subscribeTenantUsage(req.tenantId, (eventPayload) => {
    sendEvent(eventPayload?.eventType || 'usage_updated', eventPayload);
  });

  const heartbeat = setInterval(() => {
    try {
      res.write(': keep-alive\n\n');
    } catch {
      // Ignore write error on closing socket
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    unsubscribe();
    res.end();
  });
}

async function listPricing(req, res, next) {
  try {
    const data = await aiPricingService.listPricing(req.tenantId);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function createPricing(req, res, next) {
  try {
    const data = await aiPricingService.createPricing(req.tenantId, req.user, req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function updatePricing(req, res, next) {
  try {
    const data = await aiPricingService.updatePricing(req.tenantId, req.user, req.params.id, req.body);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  usageFilterQuerySchema,
  createPricingSchema,
  updatePricingSchema,
  getUsageSummary,
  getUsageHistory,
  getUsageDetail,
  getUsageByFeature,
  getUsageByAgent,
  getUsageByModel,
  getUsageTimeline,
  getSessionUsage,
  exportUsage,
  streamUsageEvents,
  listPricing,
  createPricing,
  updatePricing
};
