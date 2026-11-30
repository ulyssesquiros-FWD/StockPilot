const express = require('express');
const authenticate = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/inventoryController');
const { movementSchema, batchMovementSchema } = require('../validators/inventoryValidator');

const router = express.Router();
router.use(authenticate);

router.get('/', requirePermission('movements:read'), controller.getMovements);
router.post('/batch', requirePermission('movements:create'), validate(batchMovementSchema), controller.createBatchMovements);
router.post('/', requirePermission('movements:create'), validate(movementSchema), controller.createMovement);

module.exports = router;
