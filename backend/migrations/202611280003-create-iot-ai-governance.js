'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('iot_devices', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      business_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'businesses', key: 'id' },
        onDelete: 'CASCADE'
      },
      location_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'locations', key: 'id' },
        onDelete: 'RESTRICT'
      },
      product_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'products', key: 'id' },
        onDelete: 'SET NULL'
      },
      device_code: { type: Sequelize.STRING(80), allowNull: false },
      device_type: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'esp32_hx711' },
      camera_code: { type: Sequelize.STRING(60), allowNull: true },
      sensor_capacity_kg: { type: Sequelize.DECIMAL(10, 3), allowNull: false, defaultValue: 5.000 },
      api_key_hash: { type: Sequelize.STRING(128), allowNull: false },
      status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'online' },
      last_seen_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false }
    });
    await queryInterface.addIndex('iot_devices', ['business_id', 'device_code'], {
      unique: true,
      name: 'uq_iot_devices_business_code'
    });

    await queryInterface.createTable('sensor_calibrations', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      business_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'businesses', key: 'id' },
        onDelete: 'CASCADE'
      },
      device_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'iot_devices', key: 'id' },
        onDelete: 'CASCADE'
      },
      product_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'products', key: 'id' },
        onDelete: 'SET NULL'
      },
      reference_weight: { type: Sequelize.DECIMAL(12, 3), allowNull: false },
      unit_weight_kg: { type: Sequelize.DECIMAL(10, 4), allowNull: false },
      min_change_threshold_kg: { type: Sequelize.DECIMAL(10, 4), allowNull: false, defaultValue: 0.0800 },
      raw_value: { type: Sequelize.DECIMAL(14, 4), allowNull: false, defaultValue: 0.0000 },
      factor: { type: Sequelize.DECIMAL(14, 6), allowNull: false, defaultValue: 1.000000 },
      active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      calibrated_by: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'RESTRICT'
      },
      calibrated_at: { type: Sequelize.DATE, allowNull: false },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false }
    });

    await queryInterface.createTable('device_events', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      business_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'businesses', key: 'id' },
        onDelete: 'CASCADE'
      },
      device_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'iot_devices', key: 'id' },
        onDelete: 'CASCADE'
      },
      product_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'products', key: 'id' },
        onDelete: 'SET NULL'
      },
      event_code: { type: Sequelize.STRING(40), allowNull: false },
      event_key: { type: Sequelize.STRING(100), allowNull: false, unique: true },
      weight_before_kg: { type: Sequelize.DECIMAL(12, 3), allowNull: true },
      weight_value_kg: { type: Sequelize.DECIMAL(12, 3), allowNull: false },
      weight_delta_kg: { type: Sequelize.DECIMAL(12, 3), allowNull: true },
      estimated_units: { type: Sequelize.INTEGER, allowNull: true },
      barcode: { type: Sequelize.STRING(80), allowNull: true },
      qr_detected: { type: Sequelize.STRING(120), allowNull: true },
      camera_evidence_note: { type: Sequelize.STRING(255), allowNull: true },
      confidence: { type: Sequelize.DECIMAL(5, 4), allowNull: false, defaultValue: 0.0000 },
      status: { type: Sequelize.STRING(25), allowNull: false, defaultValue: 'pending_review' },
      captured_at: { type: Sequelize.DATE, allowNull: false },
      reviewed_by: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onDelete: 'SET NULL'
      },
      reviewed_at: { type: Sequelize.DATE, allowNull: true },
      movement_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'inventory_movements', key: 'id' },
        onDelete: 'SET NULL'
      },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false }
    });
    await queryInterface.addIndex('device_events', ['business_id', 'status'], {
      name: 'idx_device_events_business_status'
    });

    await queryInterface.createTable('ai_agent_runs', {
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
      agent_code: { type: Sequelize.STRING(20), allowNull: false },
      provider: { type: Sequelize.STRING(40), allowNull: false },
      model: { type: Sequelize.STRING(80), allowNull: false },
      input_summary: { type: Sequelize.TEXT, allowNull: false },
      output_summary: { type: Sequelize.TEXT, allowNull: false },
      status: { type: Sequelize.STRING(25), allowNull: false, defaultValue: 'completed' },
      latency_ms: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
      tokens_used: { type: Sequelize.INTEGER.UNSIGNED, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false }
    });
    await queryInterface.addIndex('ai_agent_runs', ['business_id', 'agent_code'], {
      name: 'idx_ai_agent_runs_business_agent'
    });

    await queryInterface.createTable('external_api_logs', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      business_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'businesses', key: 'id' },
        onDelete: 'SET NULL'
      },
      provider: { type: Sequelize.STRING(40), allowNull: false },
      endpoint_code: { type: Sequelize.STRING(80), allowNull: false },
      status_code: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 200 },
      duration_ms: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
      outcome: { type: Sequelize.STRING(30), allowNull: false },
      summary: { type: Sequelize.STRING(255), allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false }
    });

    await queryInterface.createTable('audit_logs', {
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
      action: { type: Sequelize.STRING(80), allowNull: false },
      entity_type: { type: Sequelize.STRING(80), allowNull: false },
      entity_id: { type: Sequelize.STRING(80), allowNull: false },
      before_data: { type: Sequelize.JSON, allowNull: true },
      after_data: { type: Sequelize.JSON, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false }
    });
    await queryInterface.addIndex('audit_logs', ['business_id', 'created_at'], {
      name: 'idx_audit_logs_business_created'
    });

    await queryInterface.createTable('legal_document_versions', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      document_type: { type: Sequelize.STRING(30), allowNull: false },
      version: { type: Sequelize.STRING(30), allowNull: false },
      title: { type: Sequelize.STRING(160), allowNull: false },
      content_markdown: { type: Sequelize.TEXT, allowNull: false },
      published_at: { type: Sequelize.DATE, allowNull: false },
      active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false }
    });

    await queryInterface.createTable('consent_records', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      user_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE'
      },
      business_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'businesses', key: 'id' },
        onDelete: 'CASCADE'
      },
      document_version_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'legal_document_versions', key: 'id' },
        onDelete: 'RESTRICT'
      },
      consent_type: { type: Sequelize.STRING(30), allowNull: false },
      accepted: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      accepted_at: { type: Sequelize.DATE, allowNull: false },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false }
    });

    await queryInterface.createTable('account_deletion_requests', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      user_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE'
      },
      business_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'businesses', key: 'id' },
        onDelete: 'CASCADE'
      },
      status: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'identity_verified' },
      current_step: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 2 },
      reason: { type: Sequelize.STRING(255), allowNull: true },
      identity_verified_at: { type: Sequelize.DATE, allowNull: true },
      retention_reason: { type: Sequelize.TEXT, allowNull: true },
      resolved_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false }
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('account_deletion_requests');
    await queryInterface.dropTable('consent_records');
    await queryInterface.dropTable('legal_document_versions');
    await queryInterface.dropTable('audit_logs');
    await queryInterface.dropTable('external_api_logs');
    await queryInterface.dropTable('ai_agent_runs');
    await queryInterface.dropTable('device_events');
    await queryInterface.dropTable('sensor_calibrations');
    await queryInterface.dropTable('iot_devices');
  }
};
