const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('AiBudgetRequest', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    user_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    budget_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    request_type: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'temporary_extension' },
    requested_tokens: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    requested_cost_usd: { type: DataTypes.DECIMAL(14, 6), allowNull: true },
    granted_tokens: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    granted_cost_usd: { type: DataTypes.DECIMAL(14, 6), allowNull: true },
    reason: { type: DataTypes.TEXT, allowNull: false },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'pending' },
    reviewed_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    reviewed_at: { type: DataTypes.DATE, allowNull: true },
    review_notes: { type: DataTypes.STRING(255), allowNull: true },
    expires_at: { type: DataTypes.DATE, allowNull: true }
  }, {
    tableName: 'ai_budget_requests'
  });
};
