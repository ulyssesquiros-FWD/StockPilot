const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('Supplier', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    name: { type: DataTypes.STRING(150), allowNull: false },
    company: { type: DataTypes.STRING(160), allowNull: true },
    email: { type: DataTypes.STRING(180), allowNull: true },
    phone: { type: DataTypes.STRING(40), allowNull: true },
    address: { type: DataTypes.STRING(255), allowNull: true },
    lead_time_days: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 3 },
    on_time_rate: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 95.00 },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'active' }
  }, {
    tableName: 'suppliers'
  });
};
