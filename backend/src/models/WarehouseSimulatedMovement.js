const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('WarehouseSimulatedMovement', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    warehouse_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    session_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    location_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    product_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    movement_code: { type: DataTypes.STRING(40), allowNull: false },
    correlation_id: { type: DataTypes.STRING(100), allowNull: false },
    source: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'simulation' },
    movement_type: { type: DataTypes.STRING(25), allowNull: false },
    quantity_before: { type: DataTypes.DECIMAL(12, 3), allowNull: true },
    quantity_delta: { type: DataTypes.DECIMAL(12, 3), allowNull: false, defaultValue: 0.000 },
    quantity_after: { type: DataTypes.DECIMAL(12, 3), allowNull: true },
    weight_reading_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    camera_reading_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    weight_before_kg: { type: DataTypes.DECIMAL(12, 4), allowNull: true },
    weight_after_kg: { type: DataTypes.DECIMAL(12, 4), allowNull: true },
    weight_delta_kg: { type: DataTypes.DECIMAL(12, 4), allowNull: true },
    weight_estimated_units: { type: DataTypes.DECIMAL(12, 3), allowNull: true },
    camera_code: { type: DataTypes.STRING(80), allowNull: true },
    camera_detected_sku: { type: DataTypes.STRING(80), allowNull: true },
    camera_estimated_units: { type: DataTypes.INTEGER, allowNull: true },
    validation_status: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'verified' },
    agent_conclusion: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'correcta' },
    agent_confidence: { type: DataTypes.DECIMAL(5, 4), allowNull: false, defaultValue: 1.0000 },
    agent_summary: { type: DataTypes.TEXT, allowNull: true },
    scenario_code: { type: DataTypes.STRING(60), allowNull: true },
    notified_in_batch_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    detected_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW }
  }, {
    tableName: 'warehouse_simulated_movements',
    indexes: [
      { unique: true, fields: ['business_id', 'correlation_id'], name: 'uq_wh_sim_mov_corr' },
      { fields: ['business_id', 'warehouse_id', 'detected_at'], name: 'idx_wh_sim_mov_wh_date' },
      { fields: ['business_id', 'warehouse_id', 'validation_status'], name: 'idx_wh_sim_mov_status' }
    ]
  });
};
