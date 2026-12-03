const env = require('./config/env');
const { testDatabaseConnection } = require('./config/database');
const logger = require('./utils/logger');
const createApp = require('./app');

async function startServer() {
  env.assertProductionSecurity();
  const app = createApp();

  try {
    const db = await testDatabaseConnection();
    logger.info('Database connection established', db);
  } catch (err) {
    logger.warn('Database not reachable during startup', { error: err.message });
  }

  const server = app.listen(env.port, () => {
    logger.info('StockPilot API server listening', {
      port: env.port,
      env: env.nodeEnv
    });
  });

  return server;
}

if (require.main === module) {
  startServer();
}

module.exports = { startServer };
