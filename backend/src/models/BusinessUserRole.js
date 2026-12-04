const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('BusinessUserRole', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    user_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    role_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    member_display_name: { type: DataTypes.STRING(120), allowNull: true },
    member_phone: { type: DataTypes.STRING(40), allowNull: true },
    invited_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'active' },
    assigned_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW }
  }, {
    tableName: 'business_user_roles'
  });
};
