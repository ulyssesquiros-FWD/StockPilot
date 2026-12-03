const express = require('express');
const authenticate = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const { aiRateLimiter } = require('../middlewares/rateLimiter');
const validate = require('../middlewares/validate');
const controller = require('../controllers/agentController');

const router = express.Router();
router.use(authenticate);

router.get('/', requirePermission('agents:read'), controller.getAgents);
router.get('/status', requirePermission('agents:read'), controller.getAiStatus);
router.get('/runs', requirePermission('agents:read'), controller.getAgentRuns);
router.post('/:code/run', aiRateLimiter, requirePermission('agents:run'), validate(controller.runAgentSchema), controller.runAgent);

module.exports = router;
