const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('KnowledgeChunk', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    document_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    chunk_index: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    section_title: { type: DataTypes.STRING(200), allowNull: true },
    content: { type: DataTypes.TEXT, allowNull: false },
    token_estimate: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    embedding_model: {
      type: DataTypes.STRING(80),
      allowNull: false,
      defaultValue: 'local-hybrid-vec256-bm25-v1'
    },
    embedding_json: { type: DataTypes.TEXT, allowNull: false },
    embedding_norm: { type: DataTypes.FLOAT, allowNull: false, defaultValue: 1.0 },
    keywords_text: { type: DataTypes.TEXT, allowNull: true }
  }, {
    tableName: 'knowledge_chunks'
  });
};
