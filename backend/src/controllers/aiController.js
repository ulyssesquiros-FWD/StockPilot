const { z } = require('zod');
const agentOrchestrator = require('../services/agents/agentOrchestrator');
const { listAuthorizedToolsForUser, confirmPendingAction } = require('../services/agents/agentToolkit');
const welcomeBriefingService = require('../services/agents/welcomeBriefingService');
const reportOrchestrator = require('../services/reports/reportOrchestrator');

const chatSchema = z.object({
  message: z.string().trim().min(2, 'Escribe una consulta de al menos 2 caracteres.').max(800),
  conversationId: z.coerce.number().int().positive().nullable().optional(),
  agentCode: z.string().trim().max(20).nullable().optional(),
  format: z.enum(['pdf', 'xlsx', 'csv']).nullable().optional()
});

const generateReportSchema = z.object({
  reportType: z.string().trim().min(3).max(60),
  format: z.enum(['pdf', 'xlsx', 'csv']).optional(),
  period: z.enum(['today', '72h', '7d', '30d']).optional().default('30d'),
  filters: z.object({
    categoryId: z.coerce.number().int().positive().optional(),
    locationId: z.coerce.number().int().positive().optional(),
    status: z.string().trim().max(30).optional(),
    startDate: z.string().trim().max(30).optional(),
    endDate: z.string().trim().max(30).optional()
  }).optional().default({}),
  conversationId: z.coerce.number().int().positive().nullable().optional()
});

const briefingRefreshSchema = z.object({
  sessionKey: z.string().trim().max(120).optional()
});

async function postChat(req, res, next) {
  try {
    const result = await agentOrchestrator.sendChatMessage({
      businessId: req.tenantId,
      user: req.user,
      message: req.body.message,
      conversationId: req.body.conversationId || null,
      preferredAgentCode: req.body.agentCode || null,
      format: req.body.format || null
    });
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function getConversations(req, res, next) {
  try {
    const data = await agentOrchestrator.listConversations(req.tenantId, req.user, req.query.limit);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getConversationDetail(req, res, next) {
  try {
    const data = await agentOrchestrator.getConversationWithMessages(req.tenantId, req.user, req.params.id);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function deleteConversation(req, res, next) {
  try {
    const data = await agentOrchestrator.archiveConversation(req.tenantId, req.user, req.params.id);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getToolkit(req, res, next) {
  try {
    const data = listAuthorizedToolsForUser(req.user);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function postConfirmAction(req, res, next) {
  try {
    const data = await confirmPendingAction(req.params.actionId, req.tenantId, req.user);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getReportCatalog(req, res, next) {
  try {
    const data = reportOrchestrator.getAuthorizedCatalogForUser(req.user);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getReportsHistory(req, res, next) {
  try {
    const data = await reportOrchestrator.listReportHistory(req.tenantId, req.user, req.query.limit);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function postGenerateReport(req, res, next) {
  try {
    const data = await reportOrchestrator.generateReport({
      businessId: req.tenantId,
      user: req.user,
      reportType: req.body.reportType,
      format: req.body.format,
      period: req.body.period,
      filters: req.body.filters,
      conversationId: req.body.conversationId || null
    });
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getReportDetail(req, res, next) {
  try {
    const data = await reportOrchestrator.getReportMetadata(req.tenantId, req.user, req.params.id);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function downloadReport(req, res, next) {
  try {
    const { buffer, fileName, mimeType } = await reportOrchestrator.downloadReportFile(
      req.tenantId,
      req.user,
      req.params.id
    );
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(200).send(buffer);
  } catch (err) {
    next(err);
  }
}

async function getBriefing(req, res, next) {
  try {
    const data = await welcomeBriefingService.getWelcomeBriefing(req.tenantId, req.user, {
      sessionKey: req.query.sessionKey ? String(req.query.sessionKey).slice(0, 120) : null,
      forceRefresh: false
    });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function postBriefingRefresh(req, res, next) {
  try {
    const data = await welcomeBriefingService.getWelcomeBriefing(req.tenantId, req.user, {
      sessionKey: req.body?.sessionKey || null,
      forceRefresh: true
    });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getBriefingHistory(req, res, next) {
  try {
    const data = await welcomeBriefingService.listWelcomeBriefings(req.tenantId, req.user, req.query.limit);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getMetrics(req, res, next) {
  try {
    const data = await agentOrchestrator.getAiObservabilityMetrics(req.tenantId, req.user);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  chatSchema,
  generateReportSchema,
  briefingRefreshSchema,
  postChat,
  getConversations,
  getConversationDetail,
  deleteConversation,
  getToolkit,
  postConfirmAction,
  getReportCatalog,
  getReportsHistory,
  postGenerateReport,
  getReportDetail,
  downloadReport,
  getBriefing,
  postBriefingRefresh,
  getBriefingHistory,
  getMetrics
};
