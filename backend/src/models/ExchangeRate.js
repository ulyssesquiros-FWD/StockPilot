const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('ExchangeRate', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    base_currency: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'USD' },
    quote_currency: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'CRC' },
    buy_rate: { type: DataTypes.DECIMAL(12, 4), allowNull: true },
    sell_rate: { type: DataTypes.DECIMAL(12, 4), allowNull: true },
    reference_rate: { type: DataTypes.DECIMAL(12, 4), allowNull: true },
    source: { type: DataTypes.STRING(40), allowNull: false },
    rate_date: { type: DataTypes.STRING(10), allowNull: false },
    fetched_at: { type: DataTypes.DATE, allowNull: false },
    status: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'success' },
    is_live: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    is_stale: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    raw_metadata: { type: DataTypes.JSON, allowNull: true }
  }, {
    tableName: 'exchange_rates'
  });
};
