const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define(
    'StockReservation',
    {
      id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
      product_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
      location_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
      quantity: { type: DataTypes.DECIMAL(14, 3), allowNull: false },
      status: { type: DataTypes.STRING(25), allowNull: false, defaultValue: 'active' },
      reference_type: { type: DataTypes.STRING(40), allowNull: true },
      reference_code: { type: DataTypes.STRING(80), allowNull: true },
      expires_at: { type: DataTypes.DATE, allowNull: true },
      created_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false }
    },
    {
      tableName: 'stock_reservations',
      indexes: [
        {
          fields: ['business_id', 'product_id', 'location_id', 'status'],
          name: 'idx_stock_reservations_lookup'
        }
      ]
    }
  );
};
