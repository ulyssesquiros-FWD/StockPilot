const express = require('express');
const pkg = require('../../package.json');
const { testDatabaseConnection } = require('../config/database');
const authRoutes = require('./authRoutes');
const userRoutes = require('./userRoutes');
const roleRoutes = require('./roleRoutes');
const settingsRoutes = require('./settingsRoutes');
const categoryRoutes = require('./categoryRoutes');
const locationRoutes = require('./locationRoutes');
const productRoutes = require('./productRoutes');
const balanceRoutes = require('./balanceRoutes');
const movementRoutes = require('./movementRoutes');
const scanRoutes = require('./scanRoutes');
const supplierRoutes = require('./supplierRoutes');
const replenishmentRoutes = require('./replenishmentRoutes');
const alertRoutes = require('./alertRoutes');
const dashboardRoutes = require('./dashboardRoutes');
const reportRoutes = require('./reportRoutes');
const integrationRoutes = require('./integrationRoutes');
const agentRoutes = require('./agentRoutes');
const aiRoutes = require('./aiRoutes');
const iotRoutes = require('./iotRoutes');
const governanceRoutes = require('./governanceRoutes');
const auditRoutes = require('./auditRoutes');

const router = express.Router();

router.get('/health/live', (req, res) => {
  res.status(200).json({
    success: true,
    status: 'alive',
    service: 'stockpilot-api',
    version: pkg.version,
    timestamp: new Date().toISOString(),
    requestId: req.requestId
  });
});

async function handleReadinessCheck(req, res) {
  let dbStatus = { connected: false, dialect: null };
  try {
    dbStatus = await testDatabaseConnection();
  } catch (err) {
    dbStatus = { connected: false, error: err.message };
  }

  const httpStatus = dbStatus.connected ? 200 : 503;
  res.status(httpStatus).json({
    success: dbStatus.connected,
    status: dbStatus.connected ? 'ready' : 'unavailable',
    service: 'stockpilot-api',
    version: pkg.version,
    timestamp: new Date().toISOString(),
    database: dbStatus,
    requestId: req.requestId
  });
}

router.get('/health/ready', handleReadinessCheck);
router.get('/health', handleReadinessCheck);

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/roles', roleRoutes);
router.use('/settings', settingsRoutes);
router.use('/categories', categoryRoutes);
router.use('/locations', locationRoutes);
router.use('/products', productRoutes);
router.use('/balances', balanceRoutes);
router.use('/movements', movementRoutes);
router.use('/scan', scanRoutes);
router.use('/suppliers', supplierRoutes);
router.use('/replenishment-orders', replenishmentRoutes);
router.use('/alerts', alertRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/reports', reportRoutes);
router.use('/integrations', integrationRoutes);
router.use('/agents', agentRoutes);
router.use('/ai', aiRoutes);
router.use('/iot', iotRoutes);
router.use('/governance', governanceRoutes);
router.use('/audit-logs', auditRoutes);

module.exports = router;
