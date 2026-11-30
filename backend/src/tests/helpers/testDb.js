const { sequelize } = require('../../models');
const { seedDemoData } = require('../../seeders/seedDemoData');

async function resetAndSeedTestDatabase() {
  await sequelize.sync({ force: true });
  return await seedDemoData();
}

module.exports = {
  resetAndSeedTestDatabase,
  sequelize
};
