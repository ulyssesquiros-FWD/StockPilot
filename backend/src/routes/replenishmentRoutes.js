const express = require('express');
const authenticate = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/operationsController');
const { replenishmentOrderSchema, receiveOrderSchema } = require('../validators/operationsValidator');

const router = express.Router();
router.use(authenticate);

router.get('/', requirePermission('replenishment:read'), controller.getReplenishmentOrders);
router.post('/', requirePermission('replenishment:create'), validate(replenishmentOrderSchema), controller.createReplenishmentOrder);
router.post('/:id/approve', requirePermission('replenishment:approve'), controller.approveReplenishmentOrder);
router.post('/:id/reject', requirePermission('replenishment:approve'), controller.rejectReplenishmentOrder);
router.post('/:id/receive', requirePermission('movements:create'), validate(receiveOrderSchema), controller.receiveReplenishmentOrder);

module.exports = router;
