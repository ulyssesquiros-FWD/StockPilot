const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('InventoryMovement', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    product_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    location_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    user_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    movement_type: { type: DataTypes.STRING(25), allowNull: false },
    quantity: { type: DataTypes.DECIMAL(14, 3), allowNull: false },
    stock_before: { type: DataTypes.DECIMAL(14, 3), allowNull: false },
    stock_after: { type: DataTypes.DECIMAL(14, 3), allowNull: false },
    source: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'manual' },
    reason: { type: DataTypes.STRING(255), allowNull: true },
    reference_code: { type: DataTypes.STRING(80), allowNull: true },
    notes: { type: DataTypes.TEXT, allowNull: true },
    transfer_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    idempotency_key: { type: DataTypes.STRING(100), allowNull: false }
  }, {
    tableName: 'inventory_movements',
    indexes: [
      {
        unique: true,
        fields: ['business_id', 'idempotency_key'],
        name: 'uq_inventory_movements_business_idempotency'
      }
    ]
  });
};
