const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('DeviceEvent', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    device_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    product_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    event_code: { type: DataTypes.STRING(40), allowNull: false },
    event_key: { type: DataTypes.STRING(100), allowNull: false },
    weight_before_kg: { type: DataTypes.DECIMAL(12, 3), allowNull: true },
    weight_value_kg: { type: DataTypes.DECIMAL(12, 3), allowNull: false },
    weight_delta_kg: { type: DataTypes.DECIMAL(12, 3), allowNull: true },
    estimated_units: { type: DataTypes.INTEGER, allowNull: true },
    barcode: { type: DataTypes.STRING(80), allowNull: true },
    qr_detected: { type: DataTypes.STRING(120), allowNull: true },
    camera_evidence_note: { type: DataTypes.STRING(255), allowNull: true },
    event_origin: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'simulation' },
    simulation_scenario: { type: DataTypes.STRING(40), allowNull: true },
    confidence: { type: DataTypes.DECIMAL(5, 4), allowNull: false, defaultValue: 0.0000 },
    status: { type: DataTypes.STRING(25), allowNull: false, defaultValue: 'pending_review' },
    captured_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    reviewed_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    reviewed_at: { type: DataTypes.DATE, allowNull: true },
    movement_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true }
  }, {
    tableName: 'device_events',
    indexes: [
      {
        unique: true,
        fields: ['business_id', 'event_key'],
        name: 'uq_device_events_business_event_key'
      }
    ]
  });
};
