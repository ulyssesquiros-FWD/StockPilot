const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('Alert', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    product_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    device_event_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    alert_type: { type: DataTypes.STRING(35), allowNull: false },
    severity: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'warning' },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'active' },
    rule_description: { type: DataTypes.STRING(150), allowNull: true },
    message: { type: DataTypes.STRING(500), allowNull: false },
    resolved_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    resolved_at: { type: DataTypes.DATE, allowNull: true }
  }, {
    tableName: 'alerts'
  });
};
