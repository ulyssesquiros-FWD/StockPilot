const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('Permission', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    code: { type: DataTypes.STRING(80), allowNull: false, unique: true },
    module: { type: DataTypes.STRING(60), allowNull: false },
    action: { type: DataTypes.STRING(40), allowNull: false },
    description: { type: DataTypes.STRING(255), allowNull: true }
  }, {
    tableName: 'permissions'
  });
};
