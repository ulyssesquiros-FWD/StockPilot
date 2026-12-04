const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('AccountDeletionRequest', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    user_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    status: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'identity_verified' },
    current_step: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 2 },
    scope: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'tenant' },
    resolution_type: { type: DataTypes.STRING(40), allowNull: true },
    reason: { type: DataTypes.STRING(255), allowNull: true },
    identity_verified_at: { type: DataTypes.DATE, allowNull: true },
    retention_reason: { type: DataTypes.TEXT, allowNull: true },
    resolved_at: { type: DataTypes.DATE, allowNull: true }
  }, {
    tableName: 'account_deletion_requests'
  });
};
