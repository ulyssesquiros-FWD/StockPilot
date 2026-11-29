const express = require('express');
const authenticate = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const controller = require('../controllers/operationsController');

const router = express.Router();
router.use(authenticate);

router.get('/', requirePermission('alerts:read'), controller.getAlerts);
router.post('/:id/resolve', requirePermission('alerts:resolve'), controller.resolveAlert);

module.exports = router;
