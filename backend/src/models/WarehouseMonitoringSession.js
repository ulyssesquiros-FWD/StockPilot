const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('WarehouseMonitoringSession', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    warehouse_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    operating_mode: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'simulation' },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'active' },
    started_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    stopped_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    started_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    stopped_at: { type: DataTypes.DATE, allowNull: true },
    duration_seconds: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    cycles_executed: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    movements_detected: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    discrepancies_detected: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    alerts_generated: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    stop_reason: { type: DataTypes.STRING(255), allowNull: true }
  }, {
    tableName: 'warehouse_monitoring_sessions',
    indexes: [
      { fields: ['business_id', 'warehouse_id', 'started_at'], name: 'idx_wh_sessions_biz_wh' }
    ]
  });
};
