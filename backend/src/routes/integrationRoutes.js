const express = require('express');
const authenticate = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const controller = require('../controllers/integrationController');

const router = express.Router();

// Optional webhook log callback for n8n workflows (protected by optional shared secret)
router.post('/n8n-log', controller.recordN8nWorkflowLog);

router.use(authenticate);

router.get('/status', requirePermission('integrations:read'), controller.getStatus);
router.get('/logs', requirePermission('integrations:read'), controller.getLogs);
router.get('/bccr', requirePermission('integrations:read'), controller.getBccr);
router.post('/bccr/refresh', requirePermission('integrations:execute'), controller.refreshBccr);
router.get('/open-food-facts/:barcode', requirePermission('products:read'), controller.lookupOpenFoodFacts);

module.exports = router;
