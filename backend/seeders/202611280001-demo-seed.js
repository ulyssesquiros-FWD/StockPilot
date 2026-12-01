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

  async down(queryInterface) {
    await queryInterface.bulkDelete('audit_logs', null, {});
    await queryInterface.bulkDelete('device_events', null, {});
    await queryInterface.bulkDelete('sensor_calibrations', null, {});
    await queryInterface.bulkDelete('iot_devices', null, {});
    await queryInterface.bulkDelete('alerts', null, {});
    await queryInterface.bulkDelete('replenishment_order_items', null, {});
    await queryInterface.bulkDelete('replenishment_orders', null, {});
    await queryInterface.bulkDelete('inventory_movements', null, {});
    await queryInterface.bulkDelete('inventory_balances', null, {});
    await queryInterface.bulkDelete('products', null, {});
    await queryInterface.bulkDelete('locations', null, {});
    await queryInterface.bulkDelete('suppliers', null, {});
    await queryInterface.bulkDelete('categories', null, {});
    await queryInterface.bulkDelete('consent_records', null, {});
    await queryInterface.bulkDelete('legal_document_versions', null, {});
    await queryInterface.bulkDelete('business_user_roles', null, {});
    await queryInterface.bulkDelete('role_permissions', null, {});
    await queryInterface.bulkDelete('permissions', null, {});
    await queryInterface.bulkDelete('roles', null, {});
    await queryInterface.bulkDelete('users', null, {});
    await queryInterface.bulkDelete('businesses', null, {});
  }
};
