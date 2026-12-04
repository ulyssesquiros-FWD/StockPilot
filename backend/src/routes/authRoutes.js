const express = require('express');
const authenticate = require('../middlewares/authenticate');
const validate = require('../middlewares/validate');
const { authRateLimiter } = require('../middlewares/rateLimiter');
const authController = require('../controllers/authController');
const {
  registerSchema,
  loginSchema,
  refreshSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  updateProfileSchema,
  switchBusinessSchema,
  acceptInvitationSchema
} = require('../validators/authValidator');

const router = express.Router();

router.post('/register', authRateLimiter, validate(registerSchema), authController.register);
router.post('/login', authRateLimiter, validate(loginSchema), authController.login);
router.post('/refresh', authRateLimiter, validate(refreshSchema), authController.refresh);
router.post('/forgot-password', authRateLimiter, validate(forgotPasswordSchema), authController.forgotPassword);
router.get('/validate-reset-token', authRateLimiter, authController.validateResetToken);
router.post('/reset-password', authRateLimiter, validate(resetPasswordSchema), authController.resetPassword);
router.get('/invitations/validate', authRateLimiter, authController.validateInvitation);
router.post('/invitations/accept', authRateLimiter, validate(acceptInvitationSchema), authController.acceptInvitation);

router.post('/logout', authenticate, authController.logout);
router.get('/me', authenticate, authController.me);
router.patch('/profile', authenticate, validate(updateProfileSchema), authController.updateProfile);
router.post('/change-password', authenticate, validate(changePasswordSchema), authController.changePassword);
router.post('/switch-business', authenticate, validate(switchBusinessSchema), authController.switchBusiness);
router.get('/sessions', authenticate, authController.sessions);
router.delete('/sessions/:id', authenticate, authController.revokeSession);
router.post('/sessions/revoke-all', authenticate, authController.revokeAllSessions);

module.exports = router;
