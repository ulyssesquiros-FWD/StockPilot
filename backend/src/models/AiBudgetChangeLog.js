const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('AiBudgetChangeLog', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    budget_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    target_user_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    changed_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    action_type: { type: DataTypes.STRING(40), allowNull: false },
    previous_values_json: { type: DataTypes.TEXT, allowNull: true },
    new_values_json: { type: DataTypes.TEXT, allowNull: false },
    reason: { type: DataTypes.STRING(255), allowNull: true }
  }, {
    tableName: 'ai_budget_change_logs'
  });
};
