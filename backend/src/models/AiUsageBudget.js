const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('AiUsageBudget', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    scope_type: { type: DataTypes.STRING(20), allowNull: false }, // company | role | user
    scope_id: { type: DataTypes.STRING(64), allowNull: false },
    daily_token_limit: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    weekly_token_limit: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    monthly_token_limit: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    daily_cost_limit: { type: DataTypes.DECIMAL(14, 6), allowNull: true },
    monthly_cost_limit: { type: DataTypes.DECIMAL(14, 6), allowNull: true },
    warning_thresholds_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[50,75,90,100]' },
    enforcement_mode: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'monitor_only' },
    notify_targets: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'both' },
    notify_channels_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '["in_app"]' },
    reminder_frequency: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'once_per_threshold' },
    is_exception: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    exception_note: { type: DataTypes.STRING(255), allowNull: true },
    starts_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    ends_at: { type: DataTypes.DATE, allowNull: true },
    timezone: { type: DataTypes.STRING(60), allowNull: false, defaultValue: 'America/Costa_Rica' },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'active' },
    created_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    updated_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true }
  }, {
    tableName: 'ai_usage_budgets'
  });
};
