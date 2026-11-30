const express = require('express');
const authenticate = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const controller = require('../controllers/operationsController');

const router = express.Router();
router.use(authenticate);

router.get('/summary', requirePermission('dashboard:read'), controller.getDashboardSummary);

module.exports = router;
