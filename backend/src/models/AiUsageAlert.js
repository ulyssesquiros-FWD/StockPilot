const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('AiUsageAlert', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    user_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    budget_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    scope_type: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'company' },
    alert_type: { type: DataTypes.STRING(40), allowNull: false },
    severity: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'warning' },
    threshold: { type: DataTypes.INTEGER, allowNull: true },
    period_type: { type: DataTypes.STRING(20), allowNull: true },
    period_key: { type: DataTypes.STRING(50), allowNull: true },
    dedup_key: { type: DataTypes.STRING(160), allowNull: true, unique: true },
    consumed_tokens: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    limit_tokens: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    remaining_tokens: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    utilization_pct: { type: DataTypes.DECIMAL(6, 2), allowNull: true },
    consumed_cost: { type: DataTypes.DECIMAL(16, 8), allowNull: true },
    limit_cost: { type: DataTypes.DECIMAL(14, 6), allowNull: true },
    message: { type: DataTypes.TEXT, allowNull: false },
    recommended_action: { type: DataTypes.STRING(255), allowNull: true },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'active' },
    notification_status: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'delivered_in_app' },
    read_at: { type: DataTypes.DATE, allowNull: true },
    resolved_at: { type: DataTypes.DATE, allowNull: true }
  }, {
    tableName: 'ai_usage_alerts'
  });
};
