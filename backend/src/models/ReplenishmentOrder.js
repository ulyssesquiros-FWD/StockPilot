const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('ReplenishmentOrder', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    supplier_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    requested_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    approved_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    order_code: { type: DataTypes.STRING(40), allowNull: false },
    status: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'pending_approval' },
    source: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'manual' },
    estimated_total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0.00 },
    notes: { type: DataTypes.TEXT, allowNull: true },
    approved_at: { type: DataTypes.DATE, allowNull: true },
    received_at: { type: DataTypes.DATE, allowNull: true }
  }, {
    tableName: 'replenishment_orders'
  });
};
