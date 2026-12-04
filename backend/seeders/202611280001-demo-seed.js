'use strict';

const { seedDemoData } = require('../src/seeders/seedDemoData');

module.exports = {
  async up() {
    if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_SEED !== 'true') {
      throw new Error(
        'Seguridad: La semilla de cuentas demo está bloqueada en NODE_ENV=production. Use ALLOW_DEMO_SEED=true únicamente si autoriza explícitamente datos de demostración.'
      );
    }
    await seedDemoData();
  },

  async down(queryInterface, Sequelize) {
    const Op = Sequelize.Op;
    const demoEmails = [
      'admin@stockpilot.com',
      'manager@stockpilot.com',
      'operator@stockpilot.com',
      'employee@stockpilot.com',
      'compras@stockpilot.com',
      'auditor@stockpilot.com',
      'admin@elroble.cr'
    ];
    const demoBusinesses = ['StockPilot Demo S.A.', 'Ferretería El Roble S.A.'];

    const [businesses] = await queryInterface.sequelize.query(
      'SELECT id FROM businesses WHERE name IN (:names)',
      { replacements: { names: demoBusinesses } }
    );
    const bizIds = businesses.map((b) => b.id);

    if (bizIds.length > 0) {
      await queryInterface.bulkDelete('audit_logs', { business_id: { [Op.in]: bizIds } });
      await queryInterface.bulkDelete('device_events', { business_id: { [Op.in]: bizIds } });
      await queryInterface.bulkDelete('sensor_calibrations', { business_id: { [Op.in]: bizIds } });
      await queryInterface.bulkDelete('iot_devices', { business_id: { [Op.in]: bizIds } });
      await queryInterface.bulkDelete('alerts', { business_id: { [Op.in]: bizIds } });
      await queryInterface.bulkDelete('inventory_movements', { business_id: { [Op.in]: bizIds } });
      await queryInterface.bulkDelete('inventory_balances', { business_id: { [Op.in]: bizIds } });
      await queryInterface.bulkDelete('products', { business_id: { [Op.in]: bizIds } });
      await queryInterface.bulkDelete('locations', { business_id: { [Op.in]: bizIds } });
      await queryInterface.bulkDelete('suppliers', { business_id: { [Op.in]: bizIds } });
      await queryInterface.bulkDelete('categories', { business_id: { [Op.in]: bizIds } });
      await queryInterface.bulkDelete('consent_records', { business_id: { [Op.in]: bizIds } });
      await queryInterface.bulkDelete('business_user_roles', { business_id: { [Op.in]: bizIds } });
      await queryInterface.bulkDelete('businesses', { id: { [Op.in]: bizIds } });
    }
    await queryInterface.bulkDelete('users', { email: { [Op.in]: demoEmails } });
  }
};
