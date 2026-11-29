const express = require('express');
const authenticate = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/inventoryController');
const { scanResolveSchema } = require('../validators/inventoryValidator');

const router = express.Router();
router.use(authenticate);

router.post('/resolve', requirePermission('products:read'), validate(scanResolveSchema), controller.resolveScan);

module.exports = router;
