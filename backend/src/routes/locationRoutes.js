const express = require('express');
const authenticate = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/inventoryController');
const { locationSchema } = require('../validators/inventoryValidator');

const router = express.Router();
router.use(authenticate);

router.get('/', requirePermission('locations:read'), controller.getLocations);
router.post('/', requirePermission('locations:write'), validate(locationSchema), controller.createLocation);

module.exports = router;
