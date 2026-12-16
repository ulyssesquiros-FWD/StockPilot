const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('KnowledgeDocument', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    title: { type: DataTypes.STRING(200), allowNull: false },
    source_type: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'markdown' },
    source_ref: { type: DataTypes.STRING(255), allowNull: false },
    category: { type: DataTypes.STRING(60), allowNull: false, defaultValue: 'operations' },
    content_sha256: { type: DataTypes.STRING(64), allowNull: false },
    chunk_count: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    embedding_model: {
      type: DataTypes.STRING(80),
      allowNull: false,
      defaultValue: 'local-hybrid-vec256-bm25-v1'
    },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'indexed' },
    ingested_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    ingested_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW }
  }, {
    tableName: 'knowledge_documents'
  });
};
