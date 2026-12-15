const env = require('./config/env');
const { sequelize, testDatabaseConnection } = require('./config/database');
const logger = require('./utils/logger');
const createApp = require('./app');
const { stopAllSchedulers } = require('./services/iot/WarehouseMonitoringService');

let activeServer = null;
let shuttingDown = false;

async function shutdownGracefully(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`Received ${signal}; shutting down StockPilot API gracefully.`);

  const forceTimer = setTimeout(() => {
    logger.error('Graceful shutdown timed out; forcing exit.');
    process.exit(1);
  }, 10000);
  forceTimer.unref();

  try {
    stopAllSchedulers();
    if (activeServer) {
      await new Promise((resolve) => activeServer.close(resolve));
    }
    await sequelize.close();
    logger.info('HTTP server and database connections closed.');
    process.exit(0);
  } catch (err) {
    logger.error('Error during graceful shutdown', { error: err.message });
    process.exit(1);
  }
}

async function startServer() {
  env.assertProductionSecurity();
  const app = createApp();

  // Fail-fast on startup if database is unreachable
  const db = await testDatabaseConnection();
  logger.info('Database connection established', db);

  activeServer = app.listen(env.port, () => {
    logger.info('StockPilot API server listening', {
      port: env.port,
      env: env.nodeEnv
    });
  });

  process.once('SIGTERM', () => shutdownGracefully('SIGTERM'));
  process.once('SIGINT', () => shutdownGracefully('SIGINT'));

  return activeServer;
}

if (require.main === module) {
  startServer().catch((err) => {
    logger.error('Fatal startup error: database unreachable or invalid security configuration', {
      error: err.message
    });
    process.exit(1);
  });
}

module.exports = { startServer, shutdownGracefully };
