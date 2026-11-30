const express = require('express');
const authenticate = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const { iotRateLimiter } = require('../middlewares/rateLimiter');
const controller = require('../controllers/iotController');
const {
  createDeviceSchema,
  calibrationSchema,
  ingestEventSchema,
  reviewEventSchema
} = require('../validators/iotValidator');

const router = express.Router();

// Hardware ingestion accepts X-Device-Key directly OR authenticated pilot user
router.post('/events', iotRateLimiter, validate(ingestEventSchema), controller.ingestEvent);

router.use(authenticate);

router.get('/overview', requirePermission('iot:read'), controller.getOverview);
router.get('/devices', requirePermission('iot:read'), controller.getDevices);
router.post('/devices', requirePermission('iot:manage'), validate(createDeviceSchema), controller.createDevice);
router.get('/devices/:id/calibrations', requirePermission('iot:read'), controller.getCalibrations);
router.post('/devices/:id/calibrations', requirePermission('iot:manage'), validate(calibrationSchema), controller.createCalibration);

router.get('/events', requirePermission('iot:read'), controller.getEvents);
router.post('/events/:id/review', requirePermission('iot:review'), validate(reviewEventSchema), controller.reviewEvent);

module.exports = router;
