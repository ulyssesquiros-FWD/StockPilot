const express = require('express');
const authenticate = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const controller = require('../controllers/userSettingsController');

const router = express.Router();

router.use(authenticate);
router.get('/', requirePermission('users:read'), controller.getRoles);

module.exports = router;
