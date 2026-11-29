const express = require('express');
const { testDatabaseConnection } = require('../config/database');
const authRoutes = require('./authRoutes');

const router = express.Router();

router.get('/health', async (req, res) => {
  let dbStatus = { connected: false, dialect: null };
  try {
    dbStatus = await testDatabaseConnection();
  } catch (err) {
    dbStatus = { connected: false, error: err.message };
  }

  const httpStatus = dbStatus.connected ? 200 : 503;
  res.status(httpStatus).json({
    success: dbStatus.connected,
    service: 'stockpilot-api',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    database: dbStatus,
    requestId: req.requestId
  });
});

router.use('/auth', authRoutes);

module.exports = router;
