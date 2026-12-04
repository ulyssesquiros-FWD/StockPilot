const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('UserInvitation', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    email: { type: DataTypes.STRING(180), allowNull: false },
    role_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    invited_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    token_hash: { type: DataTypes.STRING(128), allowNull: false, unique: true },
    member_display_name: { type: DataTypes.STRING(120), allowNull: true },
    member_phone: { type: DataTypes.STRING(40), allowNull: true },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'pending' },
    expires_at: { type: DataTypes.DATE, allowNull: false },
    accepted_at: { type: DataTypes.DATE, allowNull: true },
    revoked_at: { type: DataTypes.DATE, allowNull: true }
  }, {
    tableName: 'user_invitations'
  });
};
