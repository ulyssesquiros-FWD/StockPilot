const express = require('express');
const authenticate = require('../middlewares/authenticate');
const { authorize, requirePermission } = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/inventoryController');
const { movementSchema, batchMovementSchema, transferSchema } = require('../validators/inventoryValidator');

const router = express.Router();
router.use(authenticate);

router.get('/', requirePermission('movements:read'), controller.getMovements);
router.get('/transfers', requirePermission('movements:read'), controller.getTransfers);
router.post('/transfer', authorize({ permissions: ['inventory:transfer', 'movements:create'] }), validate(transferSchema), controller.createTransfer);
router.post('/batch', requirePermission('movements:create'), validate(batchMovementSchema), controller.createBatchMovements);
router.post('/', requirePermission('movements:create'), validate(movementSchema), controller.createMovement);

module.exports = router;
