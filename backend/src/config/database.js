const { Sequelize } = require('sequelize');
const env = require('./env');
const dbConfigs = require('./database.cjs');

const activeConfig = dbConfigs[env.nodeEnv] || dbConfigs.development;

const sequelize =
  activeConfig.dialect === 'sqlite'
    ? new Sequelize({
        dialect: 'sqlite',
        storage: activeConfig.storage,
        logging: activeConfig.logging,
        define: activeConfig.define
      })
    : new Sequelize(
        activeConfig.database,
        activeConfig.username,
        activeConfig.password,
        activeConfig
      );

async function testDatabaseConnection() {
  await sequelize.authenticate();
  return {
    connected: true,
    dialect: sequelize.getDialect(),
    database: activeConfig.dialect === 'sqlite' ? activeConfig.storage : activeConfig.database
  };
}

module.exports = {
  sequelize,
  Sequelize,
  testDatabaseConnection
};
