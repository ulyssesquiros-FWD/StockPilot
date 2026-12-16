'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const existingTables = new Set(
      (await queryInterface.showAllTables()).map((t) =>
        typeof t === 'string' ? t.toLowerCase() : String(t.tableName || '').toLowerCase()
      )
    );

    if (!existingTables.has('knowledge_documents')) {
      await queryInterface.createTable('knowledge_documents', {
        id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
        business_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'businesses', key: 'id' },
          onDelete: 'CASCADE'
        },
        title: { type: Sequelize.STRING(200), allowNull: false },
        source_type: { type: Sequelize.STRING(40), allowNull: false, defaultValue: 'markdown' },
        source_ref: { type: Sequelize.STRING(255), allowNull: false },
        category: { type: Sequelize.STRING(60), allowNull: false, defaultValue: 'operations' },
        content_sha256: { type: Sequelize.STRING(64), allowNull: false },
        chunk_count: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
        embedding_model: {
          type: Sequelize.STRING(80),
          allowNull: false,
          defaultValue: 'local-hybrid-vec256-bm25-v1'
        },
        status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'indexed' },
        ingested_by: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'users', key: 'id' },
          onDelete: 'SET NULL'
        },
        ingested_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
        },
        created_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
        },
        updated_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
        }
      });

      await queryInterface.addIndex('knowledge_documents', ['business_id', 'source_ref'], {
        unique: true,
        name: 'uq_knowledge_docs_biz_source'
      });
      await queryInterface.addIndex('knowledge_documents', ['business_id', 'status'], {
        name: 'idx_knowledge_docs_biz_status'
      });
    }

    if (!existingTables.has('knowledge_chunks')) {
      const dialect = queryInterface.sequelize.getDialect();
      const longTextType = dialect === 'mysql' ? Sequelize.TEXT('long') : Sequelize.TEXT;

      await queryInterface.createTable('knowledge_chunks', {
        id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
        business_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'businesses', key: 'id' },
          onDelete: 'CASCADE'
        },
        document_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'knowledge_documents', key: 'id' },
          onDelete: 'CASCADE'
        },
        chunk_index: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false },
        section_title: { type: Sequelize.STRING(200), allowNull: true },
        content: { type: Sequelize.TEXT, allowNull: false },
        token_estimate: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
        embedding_model: {
          type: Sequelize.STRING(80),
          allowNull: false,
          defaultValue: 'local-hybrid-vec256-bm25-v1'
        },
        embedding_json: { type: longTextType, allowNull: false },
        embedding_norm: { type: Sequelize.FLOAT, allowNull: false, defaultValue: 1.0 },
        keywords_text: { type: Sequelize.TEXT, allowNull: true },
        created_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
        },
        updated_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
        }
      });

      await queryInterface.addIndex('knowledge_chunks', ['business_id', 'document_id'], {
        name: 'idx_knowledge_chunks_biz_doc'
      });
      await queryInterface.addIndex('knowledge_chunks', ['business_id', 'chunk_index'], {
        name: 'idx_knowledge_chunks_biz_idx'
      });
    }
  },

  async down(queryInterface) {
    await queryInterface.dropTable('knowledge_chunks');
    await queryInterface.dropTable('knowledge_documents');
  }
};
