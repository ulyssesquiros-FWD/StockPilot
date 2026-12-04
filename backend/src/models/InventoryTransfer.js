const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define(
    'InventoryTransfer',
    {
      id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
      transfer_number: { type: DataTypes.STRING(40), allowNull: false },
      product_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
      origin_location_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
      destination_location_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
      quantity: { type: DataTypes.DECIMAL(14, 3), allowNull: false },
      status: { type: DataTypes.STRING(25), allowNull: false, defaultValue: 'completed' },
      reason: { type: DataTypes.STRING(255), allowNull: true },
      notes: { type: DataTypes.TEXT, allowNull: true },
      created_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false }
    },
    {
      tableName: 'inventory_transfers',
      indexes: [
        {
          unique: true,
          fields: ['business_id', 'transfer_number'],
          name: 'uq_inventory_transfers_business_number'
        }
      ]
    }
  );
};
