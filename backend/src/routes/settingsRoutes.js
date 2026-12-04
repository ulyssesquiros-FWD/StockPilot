const express = require('express');
const authenticate = require('../middlewares/authenticate');
const { authorize, requirePermission } = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/userSettingsController');
const { updateSettingsSchema } = require('../validators/userSettingsValidator');

const router = express.Router();

router.use(authenticate);
router.get('/', requirePermission('settings:read'), controller.getSettings);
router.patch('/', authorize({ permissions: ['company:manage'] }), validate(updateSettingsSchema), controller.updateSettings);

module.exports = router;
