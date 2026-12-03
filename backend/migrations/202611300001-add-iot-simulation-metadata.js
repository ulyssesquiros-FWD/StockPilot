'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable('device_events');

    if (!table.event_origin) {
      await queryInterface.addColumn('device_events', 'event_origin', {
        type: Sequelize.STRING(20),
        allowNull: false,
        defaultValue: 'simulation'
      });
    }

    if (!table.simulation_scenario) {
      await queryInterface.addColumn('device_events', 'simulation_scenario', {
        type: Sequelize.STRING(40),
        allowNull: true
      });
    }
  },

  async down(queryInterface) {
    const table = await queryInterface.describeTable('device_events');
    if (table.simulation_scenario) {
      await queryInterface.removeColumn('device_events', 'simulation_scenario');
    }
    if (table.event_origin) {
      await queryInterface.removeColumn('device_events', 'event_origin');
    }
  }
};
