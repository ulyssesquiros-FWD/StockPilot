const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('WarehouseMonitoringConfig', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    warehouse_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    is_paused: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    operating_mode: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'simulation' },
    monitoring_interval_sec: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 15 },
    notification_interval_min: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 5 },
    weight_tolerance_pct: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 12.00 },
    enabled_agents_json: { type: DataTypes.TEXT, allowNull: false },
    sensors_config_json: { type: DataTypes.TEXT, allowNull: true },
    cameras_config_json: { type: DataTypes.TEXT, allowNull: true },
    email_notifications_enabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    last_cycle_at: { type: DataTypes.DATE, allowNull: true },
    next_cycle_at: { type: DataTypes.DATE, allowNull: true },
    last_agent_inspection_at: { type: DataTypes.DATE, allowNull: true },
    last_notification_at: { type: DataTypes.DATE, allowNull: true },
    last_notified_event_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, defaultValue: 0 },
    next_notification_at: { type: DataTypes.DATE, allowNull: true },
    activated_at: { type: DataTypes.DATE, allowNull: true },
    activated_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    active_session_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true }
  }, {
    tableName: 'warehouse_monitoring_configs',
    indexes: [
      { unique: true, fields: ['business_id', 'warehouse_id'], name: 'uq_wh_monitoring_cfg_biz_wh' }
    ]
  });
};
