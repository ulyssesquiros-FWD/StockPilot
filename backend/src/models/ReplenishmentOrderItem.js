const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('ReplenishmentOrderItem', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    order_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    product_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    quantity: { type: DataTypes.DECIMAL(12, 3), allowNull: false },
    unit_cost: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0.00 },
    subtotal: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0.00 }
  }, {
    tableName: 'replenishment_order_items'
  });
};
