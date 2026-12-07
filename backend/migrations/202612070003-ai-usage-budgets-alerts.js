'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const existingTables = new Set(
      (await queryInterface.showAllTables()).map((t) =>
        typeof t === 'string' ? t.toLowerCase() : String(t.tableName || '').toLowerCase()
      )
    );

    if (!existingTables.has('ai_usage_budgets')) {
      await queryInterface.createTable('ai_usage_budgets', {
        id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
        business_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'businesses', key: 'id' },
          onDelete: 'CASCADE'
        },
        scope_type: { type: Sequelize.STRING(20), allowNull: false },
        scope_id: { type: Sequelize.STRING(64), allowNull: false },
        daily_token_limit: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        weekly_token_limit: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        monthly_token_limit: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        daily_cost_limit: { type: Sequelize.DECIMAL(14, 6), allowNull: true },
        monthly_cost_limit: { type: Sequelize.DECIMAL(14, 6), allowNull: true },
        warning_thresholds_json: { type: Sequelize.TEXT, allowNull: false },
        enforcement_mode: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'monitor_only' },
        notify_targets: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'both' },
        notify_channels_json: { type: Sequelize.TEXT, allowNull: false },
        reminder_frequency: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'once_per_threshold' },
        is_exception: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        exception_note: { type: Sequelize.STRING(255), allowNull: true },
        starts_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        ends_at: { type: Sequelize.DATE, allowNull: true },
        timezone: { type: Sequelize.STRING(60), allowNull: false, defaultValue: 'America/Costa_Rica' },
        status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'active' },
        created_by: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        updated_by: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      });

      await queryInterface.addIndex('ai_usage_budgets', ['business_id', 'scope_type', 'scope_id', 'status'], {
        name: 'idx_ai_usage_budgets_scope'
      });
    }

    if (!existingTables.has('ai_usage_reservations')) {
      await queryInterface.createTable('ai_usage_reservations', {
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
        role_code: { type: Sequelize.STRING(40), allowNull: true },
        request_id: { type: Sequelize.STRING(100), allowNull: false, unique: true },
        parent_request_id: { type: Sequelize.STRING(100), allowNull: true },
        reserved_tokens: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
        reserved_cost_usd: { type: Sequelize.DECIMAL(16, 8), allowNull: true },
        actual_tokens: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
        actual_cost_usd: { type: Sequelize.DECIMAL(16, 8), allowNull: true },
        conservative_tokens: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
        reservation_status: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'reserved' },
        expires_at: { type: Sequelize.DATE, allowNull: false },
        reconciled_at: { type: Sequelize.DATE, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      });

      await queryInterface.addIndex('ai_usage_reservations', ['business_id', 'reservation_status', 'expires_at'], {
        name: 'idx_ai_usage_res_active'
      });
      await queryInterface.addIndex('ai_usage_reservations', ['business_id', 'user_id', 'created_at'], {
        name: 'idx_ai_usage_res_user'
      });
    }

    if (!existingTables.has('ai_usage_alerts')) {
      await queryInterface.createTable('ai_usage_alerts', {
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
        budget_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'ai_usage_budgets', key: 'id' },
          onDelete: 'SET NULL'
        },
        scope_type: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'company' },
        alert_type: { type: Sequelize.STRING(40), allowNull: false },
        severity: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'warning' },
        threshold: { type: Sequelize.INTEGER, allowNull: true },
        period_type: { type: Sequelize.STRING(20), allowNull: true },
        period_key: { type: Sequelize.STRING(50), allowNull: true },
        dedup_key: { type: Sequelize.STRING(160), allowNull: true, unique: true },
        consumed_tokens: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        limit_tokens: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        remaining_tokens: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        utilization_pct: { type: Sequelize.DECIMAL(6, 2), allowNull: true },
        consumed_cost: { type: Sequelize.DECIMAL(16, 8), allowNull: true },
        limit_cost: { type: Sequelize.DECIMAL(14, 6), allowNull: true },
        message: { type: Sequelize.TEXT, allowNull: false },
        recommended_action: { type: Sequelize.STRING(255), allowNull: true },
        status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'active' },
        notification_status: { type: Sequelize.STRING(40), allowNull: false, defaultValue: 'delivered_in_app' },
        read_at: { type: Sequelize.DATE, allowNull: true },
        resolved_at: { type: Sequelize.DATE, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      });

      await queryInterface.addIndex('ai_usage_alerts', ['business_id', 'status', 'created_at'], {
        name: 'idx_ai_usage_alerts_tenant'
      });
      await queryInterface.addIndex('ai_usage_alerts', ['business_id', 'user_id', 'read_at'], {
        name: 'idx_ai_usage_alerts_user_read'
      });
    }

    if (!existingTables.has('ai_budget_change_logs')) {
      await queryInterface.createTable('ai_budget_change_logs', {
        id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
        business_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'businesses', key: 'id' },
          onDelete: 'CASCADE'
        },
        budget_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'ai_usage_budgets', key: 'id' },
          onDelete: 'SET NULL'
        },
        target_user_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        changed_by: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'users', key: 'id' },
          onDelete: 'CASCADE'
        },
        action_type: { type: Sequelize.STRING(40), allowNull: false },
        previous_values_json: { type: Sequelize.TEXT, allowNull: true },
        new_values_json: { type: Sequelize.TEXT, allowNull: false },
        reason: { type: Sequelize.STRING(255), allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      });

      await queryInterface.addIndex('ai_budget_change_logs', ['business_id', 'budget_id', 'created_at'], {
        name: 'idx_ai_budget_change_logs_budget'
      });
    }

    if (!existingTables.has('ai_budget_requests')) {
      await queryInterface.createTable('ai_budget_requests', {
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
        budget_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'ai_usage_budgets', key: 'id' },
          onDelete: 'SET NULL'
        },
        request_type: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'temporary_extension' },
        requested_tokens: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        requested_cost_usd: { type: Sequelize.DECIMAL(14, 6), allowNull: true },
        granted_tokens: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        granted_cost_usd: { type: Sequelize.DECIMAL(14, 6), allowNull: true },
        reason: { type: Sequelize.TEXT, allowNull: false },
        status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'pending' },
        reviewed_by: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'users', key: 'id' },
          onDelete: 'SET NULL'
        },
        reviewed_at: { type: Sequelize.DATE, allowNull: true },
        review_notes: { type: Sequelize.STRING(255), allowNull: true },
        expires_at: { type: Sequelize.DATE, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      });

      await queryInterface.addIndex('ai_budget_requests', ['business_id', 'status', 'created_at'], {
        name: 'idx_ai_budget_requests_status'
      });
      await queryInterface.addIndex('ai_budget_requests', ['business_id', 'user_id', 'status'], {
        name: 'idx_ai_budget_requests_user'
      });
    }

    // Seed 6 new granular RBAC permissions idempotently
    if (existingTables.has('permissions') && existingTables.has('roles') && existingTables.has('role_permissions')) {
      const now = new Date();
      const newPerms = [
        { code: 'ai_budget:read', module: 'ai_budget', action: 'read', description: 'Consultar estado de presupuesto de IA asignado' },
        { code: 'ai_budget:manage', module: 'ai_budget', action: 'manage', description: 'Configurar presupuestos y límites de IA' },
        { code: 'ai_alert:read', module: 'ai_alert', action: 'read', description: 'Consultar alertas de consumo de IA' },
        { code: 'ai_alert:manage', module: 'ai_alert', action: 'manage', description: 'Gestionar alertas globales de consumo de IA' },
        { code: 'ai_budget_request:create', module: 'ai_budget_request', action: 'create', description: 'Solicitar ampliación de presupuesto de IA' },
        { code: 'ai_budget_request:approve', module: 'ai_budget_request', action: 'approve', description: 'Aprobar o rechazar ampliaciones de presupuesto de IA' }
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
        admin: [
          'ai_budget:read',
          'ai_budget:manage',
          'ai_alert:read',
          'ai_alert:manage',
          'ai_budget_request:create',
          'ai_budget_request:approve'
        ],
        manager: ['ai_budget:read', 'ai_alert:read', 'ai_alert:manage', 'ai_budget_request:create'],
        auditor: ['ai_budget:read', 'ai_alert:read', 'ai_budget_request:create'],
        purchasing: ['ai_budget:read', 'ai_alert:read', 'ai_budget_request:create'],
        operator: ['ai_budget:read', 'ai_alert:read', 'ai_budget_request:create']
      };

      const [roles] = await queryInterface.sequelize.query('SELECT id, code FROM roles');
      const [perms] = await queryInterface.sequelize.query(
        "SELECT id, code FROM permissions WHERE code IN ('ai_budget:read','ai_budget:manage','ai_alert:read','ai_alert:manage','ai_budget_request:create','ai_budget_request:approve')"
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
  },

  async down(queryInterface) {
    await queryInterface.dropTable('ai_budget_requests');
    await queryInterface.dropTable('ai_budget_change_logs');
    await queryInterface.dropTable('ai_usage_alerts');
    await queryInterface.dropTable('ai_usage_reservations');
    await queryInterface.dropTable('ai_usage_budgets');
  }
};
