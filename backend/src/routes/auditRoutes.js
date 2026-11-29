const express = require('express');
const authenticate = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const controller = require('../controllers/governanceController');

const router = express.Router();
router.use(authenticate);

router.get('/', requirePermission('audit:read'), controller.getAuditLogs);

module.exports = router;
