const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('UserSession', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    user_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    token_jti: { type: DataTypes.STRING(80), allowNull: false, unique: true },
    refresh_token_hash: { type: DataTypes.STRING(128), allowNull: true, unique: true },
    user_agent: { type: DataTypes.STRING(255), allowNull: true },
    ip_address: { type: DataTypes.STRING(64), allowNull: true },
    expires_at: { type: DataTypes.DATE, allowNull: false },
    last_active_at: { type: DataTypes.DATE, allowNull: true },
    revoked_at: { type: DataTypes.DATE, allowNull: true },
    revoked_reason: { type: DataTypes.STRING(80), allowNull: true }
  }, {
    tableName: 'user_sessions'
  });
};
