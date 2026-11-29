const express = require('express');
const authenticate = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/operationsController');
const { supplierSchema } = require('../validators/operationsValidator');

const router = express.Router();
router.use(authenticate);

router.get('/', requirePermission('suppliers:read'), controller.getSuppliers);
router.post('/', requirePermission('suppliers:write'), validate(supplierSchema), controller.createSupplier);
router.patch('/:id', requirePermission('suppliers:write'), validate(supplierSchema.partial()), controller.updateSupplier);
router.delete('/:id', requirePermission('suppliers:write'), controller.deleteSupplier);

module.exports = router;
