const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('PasswordResetToken', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    user_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    token_hash: { type: DataTypes.STRING(128), allowNull: false, unique: true },
    expires_at: { type: DataTypes.DATE, allowNull: false },
    used_at: { type: DataTypes.DATE, allowNull: true }
  }, {
    tableName: 'password_reset_tokens'
  });
};
