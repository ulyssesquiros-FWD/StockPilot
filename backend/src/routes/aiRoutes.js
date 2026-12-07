const express = require('express');
const authenticate = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const { aiRateLimiter, reportRateLimiter } = require('../middlewares/rateLimiter');
const validate = require('../middlewares/validate');
const controller = require('../controllers/aiController');
const usageController = require('../controllers/aiUsageController');

const router = express.Router();
router.use(authenticate);

// Conversational Assistant & Orchestrator
router.post('/chat', aiRateLimiter, requirePermission('agents:run'), validate(controller.chatSchema), controller.postChat);
router.get('/conversations', requirePermission('agents:read'), controller.getConversations);
router.get('/conversations/:id', requirePermission('agents:read'), controller.getConversationDetail);
router.delete('/conversations/:id', requirePermission('agents:run'), controller.deleteConversation);

// Authorized Toolkit & Human-Confirmed Actions
router.get('/toolkit', requirePermission('agents:read'), controller.getToolkit);
router.post('/actions/:actionId/confirm', aiRateLimiter, requirePermission('agents:run'), controller.postConfirmAction);

// Private AI Report Generation & Authenticated Downloads
router.get('/reports/catalog', requirePermission('reports:read'), controller.getReportCatalog);
router.get('/reports/history', requirePermission('reports:read'), controller.getReportsHistory);
router.post('/reports', reportRateLimiter, requirePermission('reports:read'), validate(controller.generateReportSchema), controller.postGenerateReport);
router.get('/reports/:id/download', requirePermission('reports:read'), controller.downloadReport);
router.get('/reports/:id', requirePermission('reports:read'), controller.getReportDetail);

// Executive Welcome Briefing (Rolling 72h)
router.get('/briefing', requirePermission('dashboard:read'), controller.getBriefing);
router.post('/briefing/refresh', aiRateLimiter, requirePermission('dashboard:read'), validate(controller.briefingRefreshSchema), controller.postBriefingRefresh);
router.get('/briefing/history', requirePermission('dashboard:read'), controller.getBriefingHistory);

// AI Observability & Telemetry
router.get('/metrics', requirePermission('agents:read'), controller.getMetrics);

// AI Usage & Token Cost Intelligence (static routes before :id)
router.get('/usage/summary', requirePermission('ai_usage:read'), validate(usageController.usageFilterQuerySchema, 'query'), usageController.getUsageSummary);
router.get('/usage/stream', requirePermission('ai_usage:read'), usageController.streamUsageEvents);
router.get('/usage/session/:requestId', requirePermission('ai_usage:read'), usageController.getSessionUsage);
router.get('/usage/history', requirePermission('ai_usage:detail'), validate(usageController.usageFilterQuerySchema, 'query'), usageController.getUsageHistory);
router.get('/usage/by-feature', requirePermission('ai_usage:detail'), validate(usageController.usageFilterQuerySchema, 'query'), usageController.getUsageByFeature);
router.get('/usage/by-agent', requirePermission('ai_usage:detail'), validate(usageController.usageFilterQuerySchema, 'query'), usageController.getUsageByAgent);
router.get('/usage/by-model', requirePermission('ai_usage:detail'), validate(usageController.usageFilterQuerySchema, 'query'), usageController.getUsageByModel);
router.get('/usage/timeline', requirePermission('ai_usage:detail'), validate(usageController.usageFilterQuerySchema, 'query'), usageController.getUsageTimeline);
router.get('/usage/export', reportRateLimiter, requirePermission('ai_usage:detail'), validate(usageController.usageFilterQuerySchema, 'query'), usageController.exportUsage);
router.get('/usage/:id', requirePermission('ai_usage:detail'), usageController.getUsageDetail);

// Configurable AI Model Pricing Catalog
router.get('/pricing', requirePermission('ai_usage:detail', 'ai_pricing:manage'), usageController.listPricing);
router.post('/pricing', requirePermission('ai_pricing:manage'), validate(usageController.createPricingSchema), usageController.createPricing);
router.patch('/pricing/:id', requirePermission('ai_pricing:manage'), validate(usageController.updatePricingSchema), usageController.updatePricing);

module.exports = router;
