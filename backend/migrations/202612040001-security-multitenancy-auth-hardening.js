'use strict';

async function hasColumn(queryInterface, tableName, columnName) {
  const desc = await queryInterface.describeTable(tableName);
  return Boolean(desc && Object.prototype.hasOwnProperty.call(desc, columnName));
}

async function hasTable(queryInterface, tableName) {
  const tables = await queryInterface.showAllTables();
  const normalized = tables.map(t => (typeof t === 'object' ? Object.values(t)[0] : t));
  return normalized.includes(tableName);
}

module.exports = {
  async up(queryInterface, Sequelize) {
    if (!(await hasTable(queryInterface, 'n8n_webhook_events'))) {
      await queryInterface.createTable('n8n_webhook_events', {
        id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
        event_id: { type: Sequelize.STRING(120), allowNull: false, unique: true },
        workflow_code: { type: Sequelize.STRING(80), allowNull: false },
        business_id: { type: Sequelize.BIGINT.UNSIGNED, allowNull: true },
        received_at: { type: Sequelize.DATE, allowNull: false },
        expires_at: { type: Sequelize.DATE, allowNull: false },
        created_at: { type: Sequelize.DATE, allowNull: false },
        updated_at: { type: Sequelize.DATE, allowNull: false }
      });
      await queryInterface.addIndex('n8n_webhook_events', ['expires_at'], {
        name: 'idx_n8n_webhook_events_expires'
      });
    }

    if (!(await hasTable(queryInterface, 'user_invitations'))) {
      await queryInterface.createTable('user_invitations', {
        id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
        business_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'businesses', key: 'id' },
          onDelete: 'CASCADE'
        },
        email: { type: Sequelize.STRING(180), allowNull: false },
        role_id: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'roles', key: 'id' },
          onDelete: 'RESTRICT'
        },
        invited_by: {
          type: Sequelize.BIGINT.UNSIGNED,
          allowNull: false,
          references: { model: 'users', key: 'id' },
          onDelete: 'CASCADE'
        },
        token_hash: { type: Sequelize.STRING(128), allowNull: false, unique: true },
        member_display_name: { type: Sequelize.STRING(120), allowNull: true },
        member_phone: { type: Sequelize.STRING(40), allowNull: true },
        status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'pending' },
        expires_at: { type: Sequelize.DATE, allowNull: false },
        accepted_at: { type: Sequelize.DATE, allowNull: true },
        revoked_at: { type: Sequelize.DATE, allowNull: true },
        created_at: { type: Sequelize.DATE, allowNull: false },
        updated_at: { type: Sequelize.DATE, allowNull: false }
      });
      await queryInterface.addIndex('user_invitations', ['business_id', 'email', 'status'], {
        name: 'idx_user_invitations_biz_email_status'
      });
    }

    if (!(await hasColumn(queryInterface, 'business_user_roles', 'member_display_name'))) {
      await queryInterface.addColumn('business_user_roles', 'member_display_name', {
        type: Sequelize.STRING(120),
        allowNull: true
      });
    }
    if (!(await hasColumn(queryInterface, 'business_user_roles', 'member_phone'))) {
      await queryInterface.addColumn('business_user_roles', 'member_phone', {
        type: Sequelize.STRING(40),
        allowNull: true
      });
    }
    if (!(await hasColumn(queryInterface, 'business_user_roles', 'invited_by'))) {
      await queryInterface.addColumn('business_user_roles', 'invited_by', {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true
      });
    }

    if (!(await hasColumn(queryInterface, 'user_sessions', 'refresh_token_hash'))) {
      await queryInterface.addColumn('user_sessions', 'refresh_token_hash', {
        type: Sequelize.STRING(128),
        allowNull: true,
        unique: true
      });
    }
    if (!(await hasColumn(queryInterface, 'user_sessions', 'last_active_at'))) {
      await queryInterface.addColumn('user_sessions', 'last_active_at', {
        type: Sequelize.DATE,
        allowNull: true
      });
    }
    if (!(await hasColumn(queryInterface, 'user_sessions', 'revoked_reason'))) {
      await queryInterface.addColumn('user_sessions', 'revoked_reason', {
        type: Sequelize.STRING(80),
        allowNull: true
      });
    }

    if (!(await hasColumn(queryInterface, 'users', 'failed_login_attempts'))) {
      await queryInterface.addColumn('users', 'failed_login_attempts', {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0
      });
    }
    if (!(await hasColumn(queryInterface, 'users', 'locked_until'))) {
      await queryInterface.addColumn('users', 'locked_until', {
        type: Sequelize.DATE,
        allowNull: true
      });
    }
    if (!(await hasColumn(queryInterface, 'users', 'must_change_password'))) {
      await queryInterface.addColumn('users', 'must_change_password', {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false
      });
    }
    if (!(await hasColumn(queryInterface, 'users', 'password_changed_at'))) {
      await queryInterface.addColumn('users', 'password_changed_at', {
        type: Sequelize.DATE,
        allowNull: true
      });
    }

    if (!(await hasColumn(queryInterface, 'account_deletion_requests', 'scope'))) {
      await queryInterface.addColumn('account_deletion_requests', 'scope', {
        type: Sequelize.STRING(20),
        allowNull: false,
        defaultValue: 'tenant'
      });
    }
    if (!(await hasColumn(queryInterface, 'account_deletion_requests', 'resolution_type'))) {
      await queryInterface.addColumn('account_deletion_requests', 'resolution_type', {
        type: Sequelize.STRING(40),
        allowNull: true
      });
    }
  },

  async down(queryInterface) {
    if (await hasColumn(queryInterface, 'account_deletion_requests', 'resolution_type')) {
      await queryInterface.removeColumn('account_deletion_requests', 'resolution_type');
    }
    if (await hasColumn(queryInterface, 'account_deletion_requests', 'scope')) {
      await queryInterface.removeColumn('account_deletion_requests', 'scope');
    }

    if (await hasColumn(queryInterface, 'users', 'password_changed_at')) {
      await queryInterface.removeColumn('users', 'password_changed_at');
    }
    if (await hasColumn(queryInterface, 'users', 'must_change_password')) {
      await queryInterface.removeColumn('users', 'must_change_password');
    }
    if (await hasColumn(queryInterface, 'users', 'locked_until')) {
      await queryInterface.removeColumn('users', 'locked_until');
    }
    if (await hasColumn(queryInterface, 'users', 'failed_login_attempts')) {
      await queryInterface.removeColumn('users', 'failed_login_attempts');
    }

    if (await hasColumn(queryInterface, 'user_sessions', 'revoked_reason')) {
      await queryInterface.removeColumn('user_sessions', 'revoked_reason');
    }
    if (await hasColumn(queryInterface, 'user_sessions', 'last_active_at')) {
      await queryInterface.removeColumn('user_sessions', 'last_active_at');
    }
    if (await hasColumn(queryInterface, 'user_sessions', 'refresh_token_hash')) {
      await queryInterface.removeColumn('user_sessions', 'refresh_token_hash');
    }

    if (await hasColumn(queryInterface, 'business_user_roles', 'invited_by')) {
      await queryInterface.removeColumn('business_user_roles', 'invited_by');
    }
    if (await hasColumn(queryInterface, 'business_user_roles', 'member_phone')) {
      await queryInterface.removeColumn('business_user_roles', 'member_phone');
    }
    if (await hasColumn(queryInterface, 'business_user_roles', 'member_display_name')) {
      await queryInterface.removeColumn('business_user_roles', 'member_display_name');
    }

    if (await hasTable(queryInterface, 'user_invitations')) {
      await queryInterface.dropTable('user_invitations');
    }
    if (await hasTable(queryInterface, 'n8n_webhook_events')) {
      await queryInterface.dropTable('n8n_webhook_events');
    }
  }
};
