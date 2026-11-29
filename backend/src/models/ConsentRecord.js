const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('ConsentRecord', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    user_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    document_version_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    consent_type: { type: DataTypes.STRING(30), allowNull: false },
    accepted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    accepted_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW }
  }, {
    tableName: 'consent_records'
  });
};
