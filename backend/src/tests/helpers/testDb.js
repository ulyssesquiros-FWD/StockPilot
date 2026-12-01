const { sequelize } = require('../../models');
const { seedDemoData } = require('../../seeders/seedDemoData');

async function resetAndSeedTestDatabase() {
  if (sequelize.getDialect() === 'mysql') {
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 0');
    try {
      await sequelize.sync({ force: true });
    } finally {
      await sequelize.query('SET FOREIGN_KEY_CHECKS = 1');
    }
  } else {
    await sequelize.sync({ force: true });
  }
  return await seedDemoData();
}

module.exports = {
  resetAndSeedTestDatabase,
  sequelize
};
