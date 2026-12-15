const express = require('express');
const authenticate = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const { iotRateLimiter } = require('../middlewares/rateLimiter');
const controller = require('../controllers/iotController');
const warehouseController = require('../controllers/warehouseMonitoringController');
const {
  createDeviceSchema,
  calibrationSchema,
  ingestEventSchema,
  reviewEventSchema
} = require('../validators/iotValidator');
const {
  toggleSchema,
  updateConfigSchema,
  runCycleSchema,
  simulateScenarioSchema,
  resetSimulationSchema,
  generateReportSchema
} = require('../validators/warehouseMonitoringValidator');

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

// Smart Warehouse Simulation & Intelligent Monitoring Routes
router.get('/warehouses', requirePermission('warehouse_monitoring:read'), warehouseController.listWarehouses);
router.get('/warehouses/stream', requirePermission('warehouse_monitoring:read'), warehouseController.streamWarehouseEvents);
router.get('/warehouses/notifications', requirePermission('warehouse_monitoring:read'), warehouseController.listNotifications);
router.get('/warehouses/:warehouseId/dashboard', requirePermission('warehouse_monitoring:read'), warehouseController.getDashboard);
router.get('/warehouses/:warehouseId/sessions', requirePermission('warehouse_monitoring:read'), warehouseController.listSessions);
router.get('/warehouses/:warehouseId/notifications', requirePermission('warehouse_monitoring:read'), warehouseController.listNotifications);
router.patch('/warehouses/:warehouseId/notifications/:notificationId/read', requirePermission('warehouse_monitoring:read'), warehouseController.markNotificationRead);

router.post('/warehouses/:warehouseId/activate', requirePermission('warehouse_monitoring:manage'), validate(toggleSchema), warehouseController.activateMonitoring);
router.post('/warehouses/:warehouseId/deactivate', requirePermission('warehouse_monitoring:manage'), validate(toggleSchema), warehouseController.deactivateMonitoring);
router.post('/warehouses/:warehouseId/pause', requirePermission('warehouse_monitoring:manage'), warehouseController.pauseMonitoring);
router.post('/warehouses/:warehouseId/resume', requirePermission('warehouse_monitoring:manage'), warehouseController.resumeMonitoring);
router.patch('/warehouses/:warehouseId/config', requirePermission('warehouse_monitoring:manage'), validate(updateConfigSchema), warehouseController.updateConfig);

router.post('/warehouses/:warehouseId/cycle', requirePermission('warehouse_monitoring:simulate'), validate(runCycleSchema), warehouseController.triggerCycle);
router.post('/warehouses/:warehouseId/simulate-scenario', requirePermission('warehouse_monitoring:simulate'), validate(simulateScenarioSchema), warehouseController.simulateScenario);
router.post('/warehouses/:warehouseId/notifications/dispatch', requirePermission('warehouse_monitoring:manage'), warehouseController.dispatchNotifications);
router.post('/warehouses/:warehouseId/reset', requirePermission('warehouse_monitoring:simulate'), validate(resetSimulationSchema), warehouseController.resetSimulation);

router.post('/warehouses/:warehouseId/reports', requirePermission('warehouse_monitoring:read'), requirePermission('reports:read'), validate(generateReportSchema), warehouseController.generateReport);
router.get('/warehouses/:warehouseId/reports', requirePermission('warehouse_monitoring:read'), requirePermission('reports:read'), warehouseController.listReports);
router.get('/warehouses/:warehouseId/reports/:reportId/download', requirePermission('warehouse_monitoring:read'), requirePermission('reports:read'), warehouseController.downloadReport);

module.exports = router;
