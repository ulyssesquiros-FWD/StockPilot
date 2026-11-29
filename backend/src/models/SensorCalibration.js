const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('SensorCalibration', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    device_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    product_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    reference_weight: { type: DataTypes.DECIMAL(12, 3), allowNull: false },
    unit_weight_kg: { type: DataTypes.DECIMAL(10, 4), allowNull: false },
    min_change_threshold_kg: { type: DataTypes.DECIMAL(10, 4), allowNull: false, defaultValue: 0.0800 },
    raw_value: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0.0000 },
    factor: { type: DataTypes.DECIMAL(14, 6), allowNull: false, defaultValue: 1.000000 },
    active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    calibrated_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    calibrated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW }
  }, {
    tableName: 'sensor_calibrations'
  });
};
