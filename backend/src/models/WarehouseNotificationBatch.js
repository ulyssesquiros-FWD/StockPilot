const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('WarehouseNotificationBatch', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    warehouse_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    session_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    notification_key: { type: DataTypes.STRING(120), allowNull: false },
    window_start: { type: DataTypes.DATE, allowNull: false },
    window_end: { type: DataTypes.DATE, allowNull: false },
    last_event_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, defaultValue: 0 },
    movements_count: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    entries_units: { type: DataTypes.DECIMAL(12, 3), allowNull: false, defaultValue: 0.000 },
    exits_units: { type: DataTypes.DECIMAL(12, 3), allowNull: false, defaultValue: 0.000 },
    discrepancies_count: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    alerts_count: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    summary_title: { type: DataTypes.STRING(180), allowNull: false },
    summary_body: { type: DataTypes.TEXT, allowNull: false },
    details_json: { type: DataTypes.TEXT, allowNull: true },
    channels_json: { type: DataTypes.TEXT, allowNull: true },
    email_sent: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    read_at: { type: DataTypes.DATE, allowNull: true }
  }, {
    tableName: 'warehouse_notification_batches',
    indexes: [
      { unique: true, fields: ['business_id', 'notification_key'], name: 'uq_wh_notif_key' },
      { fields: ['business_id', 'warehouse_id', 'created_at'], name: 'idx_wh_notif_biz_wh' }
    ]
  });
};
