const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('Business', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING(120), allowNull: false },
    legal_name: { type: DataTypes.STRING(160), allowNull: true },
    industry: { type: DataTypes.STRING(80), allowNull: true, defaultValue: 'General' },
    currency: { type: DataTypes.CHAR(3), allowNull: false, defaultValue: 'CRC' },
    timezone: { type: DataTypes.STRING(60), allowNull: false, defaultValue: 'America/Costa_Rica' },
    plan: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'Profesional' },
    settings_json: { type: DataTypes.JSON, allowNull: true },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'active' }
  }, {
    tableName: 'businesses'
  });
};
