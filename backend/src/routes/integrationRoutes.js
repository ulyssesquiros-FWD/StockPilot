const express = require('express');
const authenticate = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const { exchangeRateLimiter, n8nWebhookRateLimiter } = require('../middlewares/rateLimiter');
const controller = require('../controllers/integrationController');

const router = express.Router();

// Fail-closed n8n webhook log callback (requires N8N_WEBHOOK_SECRET + rate limit + replay checks inside controller)
router.post('/n8n-log', n8nWebhookRateLimiter, controller.recordN8nWorkflowLog);

router.use(authenticate);

router.get('/status', requirePermission('integrations:read'), controller.getStatus);
router.get('/logs', requirePermission('integrations:read'), controller.getLogs);

// Multi-provider USD/CRC Exchange Rate endpoints
router.get('/exchange-rates', requirePermission('integrations:read'), controller.getExchangeRates);
router.post('/exchange-rates/refresh', exchangeRateLimiter, requirePermission('integrations:execute'), controller.refreshExchangeRates);
router.get('/exchange-rates/status', requirePermission('integrations:read'), controller.getExchangeRateStatus);
router.get('/exchange-rates/history', requirePermission('integrations:read'), controller.getExchangeRateHistory);
router.get('/exchange-rates/historical/:date', requirePermission('integrations:read'), controller.getHistoricalExchangeRate);

// Preserved legacy routes for backward compatibility (delegated to unified exchangeRateService)
router.get('/bccr', requirePermission('integrations:read'), controller.getBccr);
router.post('/bccr/refresh', exchangeRateLimiter, requirePermission('integrations:execute'), controller.refreshBccr);

router.get('/open-food-facts/:barcode', requirePermission('products:read'), controller.lookupOpenFoodFacts);

module.exports = router;
