const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('WarehouseSimulatedBalance', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    warehouse_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    location_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    product_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    baseline_quantity: { type: DataTypes.DECIMAL(12, 3), allowNull: false, defaultValue: 0.000 },
    simulated_quantity: { type: DataTypes.DECIMAL(12, 3), allowNull: false, defaultValue: 0.000 },
    last_weight_kg: { type: DataTypes.DECIMAL(12, 4), allowNull: true },
    source: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'simulation' },
    last_movement_at: { type: DataTypes.DATE, allowNull: true }
  }, {
    tableName: 'warehouse_simulated_balances',
    indexes: [
      {
        unique: true,
        fields: ['business_id', 'warehouse_id', 'location_id', 'product_id'],
        name: 'uq_wh_sim_balance_key'
      }
    ]
  });
};
