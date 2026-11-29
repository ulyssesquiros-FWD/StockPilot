const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('LegalDocumentVersion', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    document_type: { type: DataTypes.STRING(30), allowNull: false },
    version: { type: DataTypes.STRING(30), allowNull: false },
    title: { type: DataTypes.STRING(160), allowNull: false },
    content_markdown: { type: DataTypes.TEXT, allowNull: false },
    published_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true }
  }, {
    tableName: 'legal_document_versions'
  });
};
