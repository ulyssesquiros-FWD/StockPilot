'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const existingTables = new Set(
      (await queryInterface.showAllTables()).map((t) =>
        typeof t === 'string' ? t.toLowerCase() : String(t.tableName || '').toLowerCase()
      )
    );

    if (!existingTables.has('ai_model_pricing')) {
      await queryInterface.createTable('ai_model_pricing', {
        id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
        business_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'businesses', key: 'id' },
          onDelete: 'CASCADE'
        },
        provider: { type: Sequelize.STRING(60), allowNull: false },
        model: { type: Sequelize.STRING(120), allowNull: false },
        pricing_version: { type: Sequelize.STRING(80), allowNull: false },
        input_price_per_million: { type: Sequelize.DECIMAL(14, 6), allowNull: false },
        output_price_per_million: { type: Sequelize.DECIMAL(14, 6), allowNull: false },
        cached_input_price_per_million: { type: Sequelize.DECIMAL(14, 6), allowNull: true },
        reasoning_price_per_million: { type: Sequelize.DECIMAL(14, 6), allowNull: true },
        other_price_notes: { type: Sequelize.STRING(255), allowNull: true },
        currency: { type: Sequelize.STRING(10), allowNull: false, defaultValue: 'USD' },
        effective_from: { type: Sequelize.DATE, allowNull: false },
        effective_to: { type: Sequelize.DATE, allowNull: true },
        is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        source: { type: Sequelize.STRING(255), allowNull: false },
        verified_at: { type: Sequelize.DATE, allowNull: true },
        created_by: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        updated_by: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      });

      await queryInterface.addIndex('ai_model_pricing', ['business_id', 'provider', 'model', 'is_active'], {
        name: 'idx_ai_model_pricing_lookup'
      });
      await queryInterface.addIndex('ai_model_pricing', ['provider', 'model', 'effective_from'], {
        name: 'idx_ai_model_pricing_effective'
      });
    }

    if (!existingTables.has('ai_usage_logs')) {
      await queryInterface.createTable('ai_usage_logs', {
        id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
        business_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'businesses', key: 'id' },
          onDelete: 'CASCADE'
        },
        user_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'users', key: 'id' },
          onDelete: 'SET NULL'
        },
        conversation_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'ai_conversations', key: 'id' },
          onDelete: 'SET NULL'
        },
        message_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        request_id: { type: Sequelize.STRING(100), allowNull: false, unique: true },
        parent_request_id: { type: Sequelize.STRING(100), allowNull: true },
        agent_id: { type: Sequelize.STRING(20), allowNull: true },
        feature: { type: Sequelize.STRING(50), allowNull: false, defaultValue: 'assistant_chat' },
        execution_type: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'direct_agent' },
        provider: { type: Sequelize.STRING(60), allowNull: false },
        model: { type: Sequelize.STRING(120), allowNull: false },
        attempt_number: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 1 },
        is_retry: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        input_tokens: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
        output_tokens: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
        cached_input_tokens: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
        reasoning_tokens: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
        total_tokens: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
        input_cost: { type: Sequelize.DECIMAL(16, 8), allowNull: true },
        output_cost: { type: Sequelize.DECIMAL(16, 8), allowNull: true },
        cache_cost: { type: Sequelize.DECIMAL(16, 8), allowNull: true },
        reasoning_cost: { type: Sequelize.DECIMAL(16, 8), allowNull: true },
        total_cost: { type: Sequelize.DECIMAL(16, 8), allowNull: true },
        currency: { type: Sequelize.STRING(10), allowNull: false, defaultValue: 'USD' },
        pricing_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'ai_model_pricing', key: 'id' },
          onDelete: 'SET NULL'
        },
        pricing_version: { type: Sequelize.STRING(80), allowNull: true },
        pricing_status: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'configured' },
        input_price_snapshot: { type: Sequelize.DECIMAL(14, 6), allowNull: true },
        output_price_snapshot: { type: Sequelize.DECIMAL(14, 6), allowNull: true },
        cached_input_price_snapshot: { type: Sequelize.DECIMAL(14, 6), allowNull: true },
        reasoning_price_snapshot: { type: Sequelize.DECIMAL(14, 6), allowNull: true },
        usage_source: { type: Sequelize.STRING(40), allowNull: false, defaultValue: 'usage_unavailable' },
        status: { type: Sequelize.STRING(40), allowNull: false, defaultValue: 'usage_unavailable' },
        http_status: { type: Sequelize.INTEGER, allowNull: true },
        error_message: { type: Sequelize.STRING(255), allowNull: true },
        latency_ms: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
        started_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        completed_at: { type: Sequelize.DATE, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      });

      await queryInterface.addIndex('ai_usage_logs', ['business_id', 'created_at'], {
        name: 'idx_ai_usage_logs_tenant_date'
      });
      await queryInterface.addIndex('ai_usage_logs', ['business_id', 'conversation_id'], {
        name: 'idx_ai_usage_logs_tenant_conv'
      });
      await queryInterface.addIndex('ai_usage_logs', ['business_id', 'parent_request_id'], {
        name: 'idx_ai_usage_logs_parent_req'
      });
      await queryInterface.addIndex('ai_usage_logs', ['business_id', 'feature', 'created_at'], {
        name: 'idx_ai_usage_logs_feature'
      });
      await queryInterface.addIndex('ai_usage_logs', ['business_id', 'agent_id', 'created_at'], {
        name: 'idx_ai_usage_logs_agent'
      });
      await queryInterface.addIndex('ai_usage_logs', ['business_id', 'provider', 'model'], {
        name: 'idx_ai_usage_logs_provider_model'
      });
    }

    // Seed RBAC permissions idempotently if roles/permissions tables already exist
    if (existingTables.has('permissions') && existingTables.has('roles') && existingTables.has('role_permissions')) {
      const now = new Date();
      const newPerms = [
        {
          code: 'ai_usage:read',
          module: 'ai_usage',
          action: 'read',
          description: 'Ver resumen de consumo de IA'
        },
        {
          code: 'ai_usage:detail',
          module: 'ai_usage',
          action: 'detail',
          description: 'Consultar detalle y exportar costos de IA'
        },
        {
          code: 'ai_pricing:manage',
          module: 'ai_pricing',
          action: 'manage',
          description: 'Administrar tarifas de modelos de IA'
        }
      ];

      for (const p of newPerms) {
        const [rows] = await queryInterface.sequelize.query(
          'SELECT id FROM permissions WHERE code = ? LIMIT 1',
          { replacements: [p.code] }
        );
        if (!rows || rows.length === 0) {
          await queryInterface.bulkInsert('permissions', [{
            code: p.code,
            module: p.module,
            action: p.action,
            description: p.description,
            created_at: now,
            updated_at: now
          }]);
        }
      }

      const rolePermsMatrix = {
        admin: ['ai_usage:read', 'ai_usage:detail', 'ai_pricing:manage'],
        manager: ['ai_usage:read', 'ai_usage:detail'],
        auditor: ['ai_usage:read', 'ai_usage:detail'],
        purchasing: ['ai_usage:read'],
        operator: ['ai_usage:read']
      };

      const [roles] = await queryInterface.sequelize.query('SELECT id, code FROM roles');
      const [perms] = await queryInterface.sequelize.query(
        "SELECT id, code FROM permissions WHERE code IN ('ai_usage:read', 'ai_usage:detail', 'ai_pricing:manage')"
      );
      const permByCode = new Map(perms.map(p => [p.code, p.id]));

      for (const role of roles) {
        const codes = rolePermsMatrix[role.code] || [];
        for (const code of codes) {
          const permId = permByCode.get(code);
          if (!permId) continue;
          const [existingLink] = await queryInterface.sequelize.query(
            'SELECT role_id FROM role_permissions WHERE role_id = ? AND permission_id = ? LIMIT 1',
            { replacements: [role.id, permId] }
          );
          if (!existingLink || existingLink.length === 0) {
            await queryInterface.bulkInsert('role_permissions', [{
              role_id: role.id,
              permission_id: permId
            }]);
          }
        }
      }
    }

    // Seed verified initial global pricing catalog idempotently (business_id = NULL)
    const now = new Date();
    const defaultPricing = [
      {
        business_id: null,
        provider: 'deepseek',
        model: 'deepseek-flash',
        pricing_version: 'deepseek-flash-v2026-12-peak',
        input_price_per_million: 0.300000,
        output_price_per_million: 1.200000,
        cached_input_price_per_million: 0.006000,
        reasoning_price_per_million: null,
        other_price_notes: 'Tarifa de referencia DeepSeek Flash en bloque Peak (USD por 1M tokens).',
        currency: 'USD',
        effective_from: new Date('2026-12-01T00:00:00Z'),
        effective_to: null,
        is_active: true,
        source: 'https://api-docs.deepseek.com/quick_start/pricing',
        verified_at: new Date('2026-12-07T00:00:00Z'),
        created_at: now,
        updated_at: now
      },
      {
        business_id: null,
        provider: 'deepseek',
        model: 'deepseek-v4-pro',
        pricing_version: 'deepseek-v4-pro-v2026-12-peak',
        input_price_per_million: 1.320000,
        output_price_per_million: 3.960000,
        cached_input_price_per_million: 0.044000,
        reasoning_price_per_million: null,
        other_price_notes: 'Tarifa de referencia DeepSeek V4 Pro en bloque Peak (USD por 1M tokens).',
        currency: 'USD',
        effective_from: new Date('2026-12-01T00:00:00Z'),
        effective_to: null,
        is_active: true,
        source: 'https://api-docs.deepseek.com/quick_start/pricing',
        verified_at: new Date('2026-12-07T00:00:00Z'),
        created_at: now,
        updated_at: now
      }
    ];

    for (const item of defaultPricing) {
      const [rows] = await queryInterface.sequelize.query(
        'SELECT id FROM ai_model_pricing WHERE business_id IS NULL AND provider = ? AND model = ? AND pricing_version = ? LIMIT 1',
        { replacements: [item.provider, item.model, item.pricing_version] }
      );
      if (!rows || rows.length === 0) {
        await queryInterface.bulkInsert('ai_model_pricing', [item]);
      }
    }
  },

  async down(queryInterface) {
    await queryInterface.dropTable('ai_usage_logs');
    await queryInterface.dropTable('ai_model_pricing');
  }
};
