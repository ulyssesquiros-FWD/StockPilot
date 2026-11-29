const express = require('express');
const authenticate = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const controller = require('../controllers/inventoryController');

const router = express.Router();
router.use(authenticate);

router.get('/', requirePermission('locations:read'), controller.getBalances);

module.exports = router;
