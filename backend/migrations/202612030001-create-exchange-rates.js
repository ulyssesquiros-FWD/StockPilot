'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('exchange_rates', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      business_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'businesses', key: 'id' },
        onDelete: 'CASCADE'
      },
      base_currency: { type: Sequelize.STRING(10), allowNull: false, defaultValue: 'USD' },
      quote_currency: { type: Sequelize.STRING(10), allowNull: false, defaultValue: 'CRC' },
      buy_rate: { type: Sequelize.DECIMAL(12, 4), allowNull: true },
      sell_rate: { type: Sequelize.DECIMAL(12, 4), allowNull: true },
      reference_rate: { type: Sequelize.DECIMAL(12, 4), allowNull: true },
      source: { type: Sequelize.STRING(40), allowNull: false },
      rate_date: { type: Sequelize.STRING(10), allowNull: false },
      fetched_at: { type: Sequelize.DATE, allowNull: false },
      status: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'success' },
      is_live: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      is_stale: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      raw_metadata: { type: Sequelize.JSON, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false }
    });

    await queryInterface.addIndex('exchange_rates', ['business_id', 'fetched_at'], {
      name: 'idx_exchange_rates_business_fetched'
    });
    await queryInterface.addIndex('exchange_rates', ['business_id', 'rate_date'], {
      name: 'idx_exchange_rates_business_date'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('exchange_rates');
  }
};
