const { z } = require('zod');
const agentOrchestrator = require('../services/agents/agentOrchestrator');
const { listAuthorizedToolsForUser, confirmPendingAction } = require('../services/agents/agentToolkit');
const welcomeBriefingService = require('../services/agents/welcomeBriefingService');
const reportOrchestrator = require('../services/reports/reportOrchestrator');
const ragKnowledgeService = require('../services/rag/ragKnowledgeService');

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

const ingestKnowledgeSchema = z.object({
  title: z.string().trim().min(3).max(200),
  sourceRef: z.string().trim().min(2).max(255),
  sourceType: z.enum(['markdown', 'text', 'policy', 'manual']).optional().default('markdown'),
  category: z.string().trim().min(2).max(60).optional().default('operations'),
  content: z.string().trim().min(20).max(120000)
});

const searchKnowledgeSchema = z.object({
  query: z.string().trim().min(2).max(500),
  topK: z.coerce.number().int().min(1).max(8).optional().default(4)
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

async function listKnowledgeDocuments(req, res, next) {
  try {
    const documents = await ragKnowledgeService.listDocuments(req.tenantId);
    res.status(200).json({
      success: true,
      data: {
        embeddingModel: ragKnowledgeService.EMBEDDING_MODEL,
        totalDocuments: documents.length,
        totalChunks: documents.reduce((sum, d) => sum + Number(d.chunkCount || 0), 0),
        documents
      }
    });
  } catch (err) {
    next(err);
  }
}

async function postKnowledgeDocument(req, res, next) {
  try {
    const data = await ragKnowledgeService.ingestDocument({
      businessId: req.tenantId,
      userId: req.user.id,
      ...req.body
    });
    res.status(data.skippedUnchanged ? 200 : 201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function postKnowledgeSearch(req, res, next) {
  try {
    const data = await ragKnowledgeService.retrieveRelevantChunks({
      businessId: req.tenantId,
      query: req.body.query,
      topK: req.body.topK
    });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function deleteKnowledgeDocument(req, res, next) {
  try {
    const data = await ragKnowledgeService.deleteDocument(req.tenantId, req.params.id);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  chatSchema,
  generateReportSchema,
  briefingRefreshSchema,
  ingestKnowledgeSchema,
  searchKnowledgeSchema,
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
  getMetrics,
  listKnowledgeDocuments,
  postKnowledgeDocument,
  postKnowledgeSearch,
  deleteKnowledgeDocument
};
