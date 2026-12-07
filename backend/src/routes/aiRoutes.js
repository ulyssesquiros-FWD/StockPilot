const express = require('express');
const authenticate = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const { aiRateLimiter, reportRateLimiter } = require('../middlewares/rateLimiter');
const validate = require('../middlewares/validate');
const controller = require('../controllers/aiController');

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

module.exports = router;
