const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('IotDevice', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    location_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    product_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    device_code: { type: DataTypes.STRING(80), allowNull: false },
    device_type: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'esp32_hx711' },
    camera_code: { type: DataTypes.STRING(60), allowNull: true },
    sensor_capacity_kg: { type: DataTypes.DECIMAL(10, 3), allowNull: false, defaultValue: 5.000 },
    api_key_hash: { type: DataTypes.STRING(128), allowNull: false },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'online' },
    last_seen_at: { type: DataTypes.DATE, allowNull: true }
  }, {
    tableName: 'iot_devices'
  });
};
