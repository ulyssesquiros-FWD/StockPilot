const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('ExternalApiLog', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    provider: { type: DataTypes.STRING(40), allowNull: false },
    endpoint_code: { type: DataTypes.STRING(80), allowNull: false },
    status_code: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 200 },
    duration_ms: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    outcome: { type: DataTypes.STRING(30), allowNull: false },
    summary: { type: DataTypes.STRING(255), allowNull: true }
  }, {
    tableName: 'external_api_logs'
  });
};
