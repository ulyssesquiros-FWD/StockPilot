'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const existingTables = new Set(
      (await queryInterface.showAllTables()).map((t) =>
        typeof t === 'string' ? t.toLowerCase() : String(t.tableName || '').toLowerCase()
      )
    );

    if (!existingTables.has('ai_conversations')) {
      await queryInterface.createTable('ai_conversations', {
        id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
        business_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'businesses', key: 'id' },
          onDelete: 'CASCADE'
        },
        user_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'users', key: 'id' },
          onDelete: 'CASCADE'
        },
        agent_code: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'AG-01' },
        title: { type: Sequelize.STRING(180), allowNull: false, defaultValue: 'Nueva conversación' },
        status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'active' },
        summary: { type: Sequelize.TEXT, allowNull: true },
        last_message_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      });
      await queryInterface.addIndex('ai_conversations', ['business_id', 'user_id', 'last_message_at'], {
        name: 'idx_ai_conversations_tenant_user'
      });
    }

    if (!existingTables.has('ai_messages')) {
      await queryInterface.createTable('ai_messages', {
        id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
        conversation_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'ai_conversations', key: 'id' },
          onDelete: 'CASCADE'
        },
        business_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'businesses', key: 'id' },
          onDelete: 'CASCADE'
        },
        user_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'users', key: 'id' },
          onDelete: 'CASCADE'
        },
        role: { type: Sequelize.STRING(20), allowNull: false },
        agent_code: { type: Sequelize.STRING(30), allowNull: true },
        content: { type: Sequelize.TEXT, allowNull: false },
        origin: { type: Sequelize.STRING(30), allowNull: true },
        provider: { type: Sequelize.STRING(40), allowNull: true },
        model: { type: Sequelize.STRING(80), allowNull: true },
        tools_used_json: { type: Sequelize.TEXT, allowNull: true },
        cards_json: { type: Sequelize.TEXT, allowNull: true },
        tokens_used: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
        latency_ms: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      });
      await queryInterface.addIndex('ai_messages', ['conversation_id', 'created_at'], {
        name: 'idx_ai_messages_conversation'
      });
      await queryInterface.addIndex('ai_messages', ['business_id', 'user_id'], {
        name: 'idx_ai_messages_tenant_user'
      });
    }

    if (!existingTables.has('ai_generated_reports')) {
      await queryInterface.createTable('ai_generated_reports', {
        id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
        report_uuid: { type: Sequelize.STRING(64), allowNull: false, unique: true },
        business_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'businesses', key: 'id' },
          onDelete: 'CASCADE'
        },
        user_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'users', key: 'id' },
          onDelete: 'CASCADE'
        },
        conversation_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'ai_conversations', key: 'id' },
          onDelete: 'SET NULL'
        },
        report_type: { type: Sequelize.STRING(60), allowNull: false },
        title: { type: Sequelize.STRING(180), allowNull: false },
        format: { type: Sequelize.STRING(12), allowNull: false },
        status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'pending' },
        filters_json: { type: Sequelize.TEXT, allowNull: true },
        summary_json: { type: Sequelize.TEXT, allowNull: true },
        file_name: { type: Sequelize.STRING(200), allowNull: true },
        storage_path: { type: Sequelize.STRING(300), allowNull: true },
        mime_type: { type: Sequelize.STRING(120), allowNull: true },
        file_size_bytes: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
        record_count: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
        expires_at: { type: Sequelize.DATE, allowNull: true },
        download_count: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
        last_downloaded_at: { type: Sequelize.DATE, allowNull: true },
        error_message: { type: Sequelize.TEXT, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      });
      await queryInterface.addIndex('ai_generated_reports', ['business_id', 'created_at'], {
        name: 'idx_ai_reports_tenant_created'
      });
      await queryInterface.addIndex('ai_generated_reports', ['business_id', 'user_id', 'status'], {
        name: 'idx_ai_reports_tenant_user_status'
      });
    }

    if (!existingTables.has('ai_welcome_briefings')) {
      await queryInterface.createTable('ai_welcome_briefings', {
        id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
        business_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'businesses', key: 'id' },
          onDelete: 'CASCADE'
        },
        user_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'users', key: 'id' },
          onDelete: 'CASCADE'
        },
        session_key: { type: Sequelize.STRING(120), allowNull: true },
        period_start: { type: Sequelize.DATE, allowNull: false },
        period_end: { type: Sequelize.DATE, allowNull: false },
        timezone: { type: Sequelize.STRING(60), allowNull: false, defaultValue: 'America/Costa_Rica' },
        greeting: { type: Sequelize.STRING(180), allowNull: false },
        narrative: { type: Sequelize.TEXT, allowNull: false },
        highlights_json: { type: Sequelize.TEXT, allowNull: true },
        priorities_json: { type: Sequelize.TEXT, allowNull: true },
        timeline_json: { type: Sequelize.TEXT, allowNull: true },
        sources_json: { type: Sequelize.TEXT, allowNull: true },
        origin: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'rules_engine' },
        provider: { type: Sequelize.STRING(40), allowNull: false, defaultValue: 'rules_engine_demo' },
        model: { type: Sequelize.STRING(80), allowNull: false, defaultValue: 'deterministic-rules-engine' },
        status: { type: Sequelize.STRING(40), allowNull: false, defaultValue: 'completed' },
        tokens_used: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
        latency_ms: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      });
      await queryInterface.addIndex('ai_welcome_briefings', ['business_id', 'user_id', 'created_at'], {
        name: 'idx_ai_briefings_tenant_user'
      });
    }

    if (existingTables.has('ai_agent_runs')) {
      const cols = await queryInterface.describeTable('ai_agent_runs');
      if (!cols.conversation_id) {
        await queryInterface.addColumn('ai_agent_runs', 'conversation_id', {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true
        });
      }
      if (!cols.tools_used_json) {
        await queryInterface.addColumn('ai_agent_runs', 'tools_used_json', {
          type: Sequelize.TEXT,
          allowNull: true
        });
      }
      if (!cols.prompt_tokens) {
        await queryInterface.addColumn('ai_agent_runs', 'prompt_tokens', {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: true
        });
      }
      if (!cols.completion_tokens) {
        await queryInterface.addColumn('ai_agent_runs', 'completion_tokens', {
          type: Sequelize.INTEGER.UNSIGNED,
          allowNull: true
        });
      }
    }
  },

  async down(queryInterface) {
    const existingTables = new Set(
      (await queryInterface.showAllTables()).map((t) =>
        typeof t === 'string' ? t.toLowerCase() : String(t.tableName || '').toLowerCase()
      )
    );
    if (existingTables.has('ai_agent_runs')) {
      const cols = await queryInterface.describeTable('ai_agent_runs');
      if (cols.completion_tokens) await queryInterface.removeColumn('ai_agent_runs', 'completion_tokens');
      if (cols.prompt_tokens) await queryInterface.removeColumn('ai_agent_runs', 'prompt_tokens');
      if (cols.tools_used_json) await queryInterface.removeColumn('ai_agent_runs', 'tools_used_json');
      if (cols.conversation_id) await queryInterface.removeColumn('ai_agent_runs', 'conversation_id');
    }
    if (existingTables.has('ai_welcome_briefings')) await queryInterface.dropTable('ai_welcome_briefings');
    if (existingTables.has('ai_generated_reports')) await queryInterface.dropTable('ai_generated_reports');
    if (existingTables.has('ai_messages')) await queryInterface.dropTable('ai_messages');
    if (existingTables.has('ai_conversations')) await queryInterface.dropTable('ai_conversations');
  }
};
