'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const existingTables = new Set(
      (await queryInterface.showAllTables()).map((t) =>
        typeof t === 'string' ? t.toLowerCase() : String(t.tableName || '').toLowerCase()
      )
    );

    if (!existingTables.has('warehouse_monitoring_configs')) {
      await queryInterface.createTable('warehouse_monitoring_configs', {
        id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
        business_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'businesses', key: 'id' },
          onDelete: 'CASCADE'
        },
        warehouse_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'locations', key: 'id' },
          onDelete: 'CASCADE'
        },
        is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        is_paused: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        operating_mode: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'simulation' },
        monitoring_interval_sec: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 15 },
        notification_interval_min: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 5 },
        weight_tolerance_pct: { type: Sequelize.DECIMAL(5, 2), allowNull: false, defaultValue: 12.0 },
        enabled_agents_json: { type: Sequelize.TEXT, allowNull: false },
        sensors_config_json: { type: Sequelize.TEXT, allowNull: true },
        cameras_config_json: { type: Sequelize.TEXT, allowNull: true },
        email_notifications_enabled: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        last_cycle_at: { type: Sequelize.DATE, allowNull: true },
        next_cycle_at: { type: Sequelize.DATE, allowNull: true },
        last_agent_inspection_at: { type: Sequelize.DATE, allowNull: true },
        last_notification_at: { type: Sequelize.DATE, allowNull: true },
        last_notified_event_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: false, defaultValue: 0 },
        next_notification_at: { type: Sequelize.DATE, allowNull: true },
        activated_at: { type: Sequelize.DATE, allowNull: true },
        activated_by: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'users', key: 'id' },
          onDelete: 'SET NULL'
        },
        active_session_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      });

      await queryInterface.addIndex('warehouse_monitoring_configs', ['business_id', 'warehouse_id'], {
        unique: true,
        name: 'uq_wh_monitoring_cfg_biz_wh'
      });
    }

    if (!existingTables.has('warehouse_monitoring_sessions')) {
      await queryInterface.createTable('warehouse_monitoring_sessions', {
        id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
        business_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'businesses', key: 'id' },
          onDelete: 'CASCADE'
        },
        warehouse_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'locations', key: 'id' },
          onDelete: 'CASCADE'
        },
        operating_mode: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'simulation' },
        status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'active' },
        started_by: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'users', key: 'id' },
          onDelete: 'SET NULL'
        },
        stopped_by: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'users', key: 'id' },
          onDelete: 'SET NULL'
        },
        started_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        stopped_at: { type: Sequelize.DATE, allowNull: true },
        duration_seconds: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
        cycles_executed: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
        movements_detected: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
        discrepancies_detected: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
        alerts_generated: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
        stop_reason: { type: Sequelize.STRING(255), allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      });

      await queryInterface.addIndex('warehouse_monitoring_sessions', ['business_id', 'warehouse_id', 'started_at'], {
        name: 'idx_wh_sessions_biz_wh'
      });
    }

    if (!existingTables.has('warehouse_sensor_readings')) {
      await queryInterface.createTable('warehouse_sensor_readings', {
        id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
        business_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'businesses', key: 'id' },
          onDelete: 'CASCADE'
        },
        warehouse_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'locations', key: 'id' },
          onDelete: 'CASCADE'
        },
        session_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'warehouse_monitoring_sessions', key: 'id' },
          onDelete: 'SET NULL'
        },
        location_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'locations', key: 'id' },
          onDelete: 'SET NULL'
        },
        device_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'iot_devices', key: 'id' },
          onDelete: 'SET NULL'
        },
        product_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'products', key: 'id' },
          onDelete: 'SET NULL'
        },
        event_uid: { type: Sequelize.STRING(100), allowNull: false },
        correlation_id: { type: Sequelize.STRING(100), allowNull: false },
        reading_type: { type: Sequelize.STRING(20), allowNull: false },
        source: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'simulation' },
        scenario_code: { type: Sequelize.STRING(60), allowNull: true },
        sensor_code: { type: Sequelize.STRING(80), allowNull: false },
        device_status: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'online' },
        weight_before_kg: { type: Sequelize.DECIMAL(12, 4), allowNull: true },
        weight_current_kg: { type: Sequelize.DECIMAL(12, 4), allowNull: true },
        weight_delta_kg: { type: Sequelize.DECIMAL(12, 4), allowNull: true },
        unit_weight_kg: { type: Sequelize.DECIMAL(10, 4), allowNull: true },
        estimated_units: { type: Sequelize.DECIMAL(12, 3), allowNull: true },
        weight_ambiguous: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        detected_sku: { type: Sequelize.STRING(80), allowNull: true },
        detected_code: { type: Sequelize.STRING(120), allowNull: true },
        camera_direction: { type: Sequelize.STRING(20), allowNull: true },
        camera_units: { type: Sequelize.INTEGER, allowNull: true },
        calibration_status: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'calibrated' },
        confidence: { type: Sequelize.DECIMAL(5, 4), allowNull: false, defaultValue: 1.0 },
        quality_label: { type: Sequelize.STRING(40), allowNull: false, defaultValue: 'high' },
        payload_json: { type: Sequelize.TEXT, allowNull: true },
        captured_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      });

      await queryInterface.addIndex('warehouse_sensor_readings', ['business_id', 'event_uid'], {
        unique: true,
        name: 'uq_wh_sensor_reading_uid'
      });
      await queryInterface.addIndex('warehouse_sensor_readings', ['business_id', 'warehouse_id', 'correlation_id'], {
        name: 'idx_wh_sensor_corr'
      });
      await queryInterface.addIndex('warehouse_sensor_readings', ['business_id', 'warehouse_id', 'captured_at'], {
        name: 'idx_wh_sensor_captured'
      });
    }

    if (!existingTables.has('warehouse_simulated_balances')) {
      await queryInterface.createTable('warehouse_simulated_balances', {
        id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
        business_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'businesses', key: 'id' },
          onDelete: 'CASCADE'
        },
        warehouse_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'locations', key: 'id' },
          onDelete: 'CASCADE'
        },
        location_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'locations', key: 'id' },
          onDelete: 'CASCADE'
        },
        product_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'products', key: 'id' },
          onDelete: 'CASCADE'
        },
        baseline_quantity: { type: Sequelize.DECIMAL(12, 3), allowNull: false, defaultValue: 0.0 },
        simulated_quantity: { type: Sequelize.DECIMAL(12, 3), allowNull: false, defaultValue: 0.0 },
        last_weight_kg: { type: Sequelize.DECIMAL(12, 4), allowNull: true },
        source: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'simulation' },
        last_movement_at: { type: Sequelize.DATE, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      });

      await queryInterface.addIndex('warehouse_simulated_balances', ['business_id', 'warehouse_id', 'location_id', 'product_id'], {
        unique: true,
        name: 'uq_wh_sim_balance_key'
      });
    }

    if (!existingTables.has('warehouse_simulated_movements')) {
      await queryInterface.createTable('warehouse_simulated_movements', {
        id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
        business_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'businesses', key: 'id' },
          onDelete: 'CASCADE'
        },
        warehouse_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'locations', key: 'id' },
          onDelete: 'CASCADE'
        },
        session_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'warehouse_monitoring_sessions', key: 'id' },
          onDelete: 'SET NULL'
        },
        location_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'locations', key: 'id' },
          onDelete: 'SET NULL'
        },
        product_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'products', key: 'id' },
          onDelete: 'SET NULL'
        },
        movement_code: { type: Sequelize.STRING(40), allowNull: false },
        correlation_id: { type: Sequelize.STRING(100), allowNull: false },
        source: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'simulation' },
        movement_type: { type: Sequelize.STRING(25), allowNull: false },
        quantity_before: { type: Sequelize.DECIMAL(12, 3), allowNull: true },
        quantity_delta: { type: Sequelize.DECIMAL(12, 3), allowNull: false, defaultValue: 0.0 },
        quantity_after: { type: Sequelize.DECIMAL(12, 3), allowNull: true },
        weight_reading_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        camera_reading_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        weight_before_kg: { type: Sequelize.DECIMAL(12, 4), allowNull: true },
        weight_after_kg: { type: Sequelize.DECIMAL(12, 4), allowNull: true },
        weight_delta_kg: { type: Sequelize.DECIMAL(12, 4), allowNull: true },
        weight_estimated_units: { type: Sequelize.DECIMAL(12, 3), allowNull: true },
        camera_code: { type: Sequelize.STRING(80), allowNull: true },
        camera_detected_sku: { type: Sequelize.STRING(80), allowNull: true },
        camera_estimated_units: { type: Sequelize.INTEGER, allowNull: true },
        validation_status: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'verified' },
        agent_conclusion: { type: Sequelize.STRING(40), allowNull: false, defaultValue: 'correcta' },
        agent_confidence: { type: Sequelize.DECIMAL(5, 4), allowNull: false, defaultValue: 1.0 },
        agent_summary: { type: Sequelize.TEXT, allowNull: true },
        scenario_code: { type: Sequelize.STRING(60), allowNull: true },
        notified_in_batch_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        detected_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      });

      await queryInterface.addIndex('warehouse_simulated_movements', ['business_id', 'correlation_id'], {
        unique: true,
        name: 'uq_wh_sim_mov_corr'
      });
      await queryInterface.addIndex('warehouse_simulated_movements', ['business_id', 'warehouse_id', 'detected_at'], {
        name: 'idx_wh_sim_mov_wh_date'
      });
      await queryInterface.addIndex('warehouse_simulated_movements', ['business_id', 'warehouse_id', 'validation_status'], {
        name: 'idx_wh_sim_mov_status'
      });
    }

    if (!existingTables.has('warehouse_agent_inspections')) {
      await queryInterface.createTable('warehouse_agent_inspections', {
        id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
        business_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'businesses', key: 'id' },
          onDelete: 'CASCADE'
        },
        warehouse_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'locations', key: 'id' },
          onDelete: 'CASCADE'
        },
        session_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'warehouse_monitoring_sessions', key: 'id' },
          onDelete: 'SET NULL'
        },
        correlation_id: { type: Sequelize.STRING(100), allowNull: false },
        movement_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'warehouse_simulated_movements', key: 'id' },
          onDelete: 'SET NULL'
        },
        agent_code: { type: Sequelize.STRING(20), allowNull: false },
        agent_role: { type: Sequelize.STRING(40), allowNull: false },
        classification: { type: Sequelize.STRING(40), allowNull: false },
        confidence: { type: Sequelize.DECIMAL(5, 4), allowNull: true },
        evidence_json: { type: Sequelize.TEXT, allowNull: false },
        recommendation: { type: Sequelize.TEXT, allowNull: false },
        used_ai_provider: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        execution_ms: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
        status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'completed' },
        inspected_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      });

      await queryInterface.addIndex('warehouse_agent_inspections', ['business_id', 'warehouse_id', 'inspected_at'], {
        name: 'idx_wh_inspections_biz_wh'
      });
      await queryInterface.addIndex('warehouse_agent_inspections', ['business_id', 'correlation_id'], {
        name: 'idx_wh_inspections_corr'
      });
    }

    if (!existingTables.has('warehouse_notification_batches')) {
      await queryInterface.createTable('warehouse_notification_batches', {
        id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
        business_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'businesses', key: 'id' },
          onDelete: 'CASCADE'
        },
        warehouse_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'locations', key: 'id' },
          onDelete: 'CASCADE'
        },
        session_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: true,
          references: { model: 'warehouse_monitoring_sessions', key: 'id' },
          onDelete: 'SET NULL'
        },
        notification_key: { type: Sequelize.STRING(120), allowNull: false },
        window_start: { type: Sequelize.DATE, allowNull: false },
        window_end: { type: Sequelize.DATE, allowNull: false },
        last_event_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: false, defaultValue: 0 },
        movements_count: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
        entries_units: { type: Sequelize.DECIMAL(12, 3), allowNull: false, defaultValue: 0.0 },
        exits_units: { type: Sequelize.DECIMAL(12, 3), allowNull: false, defaultValue: 0.0 },
        discrepancies_count: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
        alerts_count: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
        summary_title: { type: Sequelize.STRING(180), allowNull: false },
        summary_body: { type: Sequelize.TEXT, allowNull: false },
        details_json: { type: Sequelize.TEXT, allowNull: true },
        channels_json: { type: Sequelize.TEXT, allowNull: true },
        email_sent: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        read_at: { type: Sequelize.DATE, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
        updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') }
      });

      await queryInterface.addIndex('warehouse_notification_batches', ['business_id', 'notification_key'], {
        unique: true,
        name: 'uq_wh_notif_key'
      });
      await queryInterface.addIndex('warehouse_notification_batches', ['business_id', 'warehouse_id', 'created_at'], {
        name: 'idx_wh_notif_biz_wh'
      });
    }

    // Seed 3 new granular permissions idempotently
    if (existingTables.has('permissions') && existingTables.has('roles') && existingTables.has('role_permissions')) {
      const now = new Date();
      const newPerms = [
        { code: 'warehouse_monitoring:read', module: 'warehouse_monitoring', action: 'read', description: 'Consultar vigilancia y simulación de Bodega Inteligente' },
        { code: 'warehouse_monitoring:manage', module: 'warehouse_monitoring', action: 'manage', description: 'Activar, desactivar y configurar vigilancia inteligente de bodegas' },
        { code: 'warehouse_monitoring:simulate', module: 'warehouse_monitoring', action: 'simulate', description: 'Ejecutar y reiniciar escenarios de simulación en Bodega Inteligente' }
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
        admin: ['warehouse_monitoring:read', 'warehouse_monitoring:manage', 'warehouse_monitoring:simulate'],
        manager: ['warehouse_monitoring:read', 'warehouse_monitoring:manage', 'warehouse_monitoring:simulate'],
        operator: ['warehouse_monitoring:read'],
        auditor: ['warehouse_monitoring:read']
      };

      const [roles] = await queryInterface.sequelize.query('SELECT id, code FROM roles');
      const [perms] = await queryInterface.sequelize.query(
        "SELECT id, code FROM permissions WHERE code IN ('warehouse_monitoring:read','warehouse_monitoring:manage','warehouse_monitoring:simulate')"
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
    await queryInterface.dropTable('warehouse_notification_batches');
    await queryInterface.dropTable('warehouse_agent_inspections');
    await queryInterface.dropTable('warehouse_simulated_movements');
    await queryInterface.dropTable('warehouse_simulated_balances');
    await queryInterface.dropTable('warehouse_sensor_readings');
    await queryInterface.dropTable('warehouse_monitoring_sessions');
    await queryInterface.dropTable('warehouse_monitoring_configs');
  }
};
