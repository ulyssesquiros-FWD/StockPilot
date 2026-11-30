const express = require('express');
const authenticate = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/governanceController');

const router = express.Router();

// Public legal documents
router.get('/privacy', controller.getPrivacyPolicy);
router.get('/terms', controller.getTerms);

// Authenticated governance routes
router.use(authenticate);

router.get('/consents', requirePermission('governance:read'), controller.getConsents);
router.post('/consents', requirePermission('governance:read'), validate(controller.consentSchema), controller.postConsent);
router.get('/deletion-requests', requirePermission('governance:read'), controller.getDeletionRequests);
router.post('/deletion-requests', requirePermission('governance:read'), validate(controller.deletionRequestSchema), controller.createDeletionRequest);
router.post('/deletion-requests/:id/process', requirePermission('governance:manage'), controller.processDeletionRequest);

module.exports = router;
