const express = require('express');
const authenticate = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/userSettingsController');
const { createUserSchema, updateUserSchema } = require('../validators/userSettingsValidator');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermission('users:read'), controller.getUsers);
router.post('/', requirePermission('users:manage'), validate(createUserSchema), controller.createUser);
router.get('/invitations', requirePermission('users:read'), controller.getInvitations);
router.post('/invitations', requirePermission('users:manage'), validate(createUserSchema), controller.createUser);
router.delete('/invitations/:id', requirePermission('users:manage'), controller.revokeInvitation);
router.patch('/:id', requirePermission('users:manage'), validate(updateUserSchema), controller.updateUser);

module.exports = router;
