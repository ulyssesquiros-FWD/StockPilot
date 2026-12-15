const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('WarehouseSensorReading', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    warehouse_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    session_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    location_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    device_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    product_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    event_uid: { type: DataTypes.STRING(100), allowNull: false },
    correlation_id: { type: DataTypes.STRING(100), allowNull: false },
    reading_type: { type: DataTypes.STRING(20), allowNull: false },
    source: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'simulation' },
    scenario_code: { type: DataTypes.STRING(60), allowNull: true },
    sensor_code: { type: DataTypes.STRING(80), allowNull: false },
    device_status: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'online' },
    weight_before_kg: { type: DataTypes.DECIMAL(12, 4), allowNull: true },
    weight_current_kg: { type: DataTypes.DECIMAL(12, 4), allowNull: true },
    weight_delta_kg: { type: DataTypes.DECIMAL(12, 4), allowNull: true },
    unit_weight_kg: { type: DataTypes.DECIMAL(10, 4), allowNull: true },
    estimated_units: { type: DataTypes.DECIMAL(12, 3), allowNull: true },
    weight_ambiguous: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    detected_sku: { type: DataTypes.STRING(80), allowNull: true },
    detected_code: { type: DataTypes.STRING(120), allowNull: true },
    camera_direction: { type: DataTypes.STRING(20), allowNull: true },
    camera_units: { type: DataTypes.INTEGER, allowNull: true },
    calibration_status: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'calibrated' },
    confidence: { type: DataTypes.DECIMAL(5, 4), allowNull: false, defaultValue: 1.0000 },
    quality_label: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'high' },
    payload_json: { type: DataTypes.TEXT, allowNull: true },
    captured_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW }
  }, {
    tableName: 'warehouse_sensor_readings',
    indexes: [
      { unique: true, fields: ['business_id', 'event_uid'], name: 'uq_wh_sensor_reading_uid' },
      { fields: ['business_id', 'warehouse_id', 'correlation_id'], name: 'idx_wh_sensor_corr' },
      { fields: ['business_id', 'warehouse_id', 'captured_at'], name: 'idx_wh_sensor_captured' }
    ]
  });
};
