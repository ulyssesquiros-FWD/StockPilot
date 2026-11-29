const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('RolePermission', {
    role_id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true },
    permission_id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true }
  }, {
    tableName: 'role_permissions',
    timestamps: false
  });
};
