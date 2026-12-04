'use strict';

async function replaceSingleColumnUniqueWithComposite(
  queryInterface,
  tableName,
  columnName,
  compositeColumns,
  compositeName
) {
  const indexes = await queryInterface.showIndex(tableName);
  for (const idx of indexes) {
    if (
      idx.unique &&
      idx.name !== 'PRIMARY' &&
      Array.isArray(idx.fields) &&
      idx.fields.length === 1 &&
      idx.fields[0].attribute === columnName
    ) {
      await queryInterface.removeIndex(tableName, idx.name);
    }
  }
  const updatedIndexes = await queryInterface.showIndex(tableName);
  if (!updatedIndexes.some((idx) => idx.name === compositeName)) {
    await queryInterface.addIndex(tableName, compositeColumns, {
      unique: true,
      name: compositeName
    });
  }
}

module.exports = {
  async up(queryInterface, Sequelize) {
    const balanceDesc = await queryInterface.describeTable('inventory_balances');
    if (!balanceDesc.reserved_qty) {
      await queryInterface.addColumn('inventory_balances', 'reserved_qty', {
        type: Sequelize.DECIMAL(14, 3),
        allowNull: false,
        defaultValue: 0.0
      });
    }

    await queryInterface.createTable('business_sequences', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      business_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'businesses', key: 'id' },
        onDelete: 'CASCADE'
      },
      sequence_type: { type: Sequelize.STRING(40), allowNull: false },
      period_key: { type: Sequelize.STRING(16), allowNull: false },
      current_value: { type: Sequelize.BIGINT.UNSIGNED, allowNull: false, defaultValue: 0 },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false }
    });
    await queryInterface.addIndex('business_sequences', ['business_id', 'sequence_type', 'period_key'], {
      unique: true,
      name: 'uq_business_sequences_scope'
    });

    await queryInterface.createTable('inventory_transfers', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      business_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'businesses', key: 'id' },
        onDelete: 'CASCADE'
      },
      transfer_number: { type: Sequelize.STRING(40), allowNull: false },
      product_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'products', key: 'id' },
        onDelete: 'CASCADE'
      },
      origin_location_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'locations', key: 'id' },
        onDelete: 'CASCADE'
      },
      destination_location_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'locations', key: 'id' },
        onDelete: 'CASCADE'
      },
      quantity: { type: Sequelize.DECIMAL(14, 3), allowNull: false },
      status: { type: Sequelize.STRING(25), allowNull: false, defaultValue: 'completed' },
      reason: { type: Sequelize.STRING(255), allowNull: true },
      notes: { type: Sequelize.TEXT, allowNull: true },
      created_by: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE'
      },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false }
    });
    await queryInterface.addIndex('inventory_transfers', ['business_id', 'transfer_number'], {
      unique: true,
      name: 'uq_inventory_transfers_business_number'
    });

    await queryInterface.createTable('stock_reservations', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      business_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'businesses', key: 'id' },
        onDelete: 'CASCADE'
      },
      product_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'products', key: 'id' },
        onDelete: 'CASCADE'
      },
      location_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'locations', key: 'id' },
        onDelete: 'CASCADE'
      },
      quantity: { type: Sequelize.DECIMAL(14, 3), allowNull: false },
      status: { type: Sequelize.STRING(25), allowNull: false, defaultValue: 'active' },
      reference_type: { type: Sequelize.STRING(40), allowNull: true },
      reference_code: { type: Sequelize.STRING(80), allowNull: true },
      expires_at: { type: Sequelize.DATE, allowNull: true },
      created_by: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'CASCADE'
      },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false }
    });
    await queryInterface.addIndex('stock_reservations', ['business_id', 'product_id', 'location_id', 'status'], {
      name: 'idx_stock_reservations_lookup'
    });

    const movDesc = await queryInterface.describeTable('inventory_movements');
    if (!movDesc.transfer_id) {
      await queryInterface.addColumn('inventory_movements', 'transfer_id', {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'inventory_transfers', key: 'id' },
        onDelete: 'SET NULL'
      });
    }

    const alertDesc = await queryInterface.describeTable('alerts');
    if (!alertDesc.device_event_id) {
      await queryInterface.addColumn('alerts', 'device_event_id', {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'device_events', key: 'id' },
        onDelete: 'SET NULL'
      });
    }

    await replaceSingleColumnUniqueWithComposite(
      queryInterface,
      'inventory_movements',
      'idempotency_key',
      ['business_id', 'idempotency_key'],
      'uq_inventory_movements_business_idempotency'
    );

    await replaceSingleColumnUniqueWithComposite(
      queryInterface,
      'device_events',
      'event_key',
      ['business_id', 'event_key'],
      'uq_device_events_business_event_key'
    );
  },

  async down(queryInterface) {
    const alertDesc = await queryInterface.describeTable('alerts');
    if (alertDesc.device_event_id) {
      await queryInterface.removeColumn('alerts', 'device_event_id');
    }

    const movDesc = await queryInterface.describeTable('inventory_movements');
    if (movDesc.transfer_id) {
      await queryInterface.removeColumn('inventory_movements', 'transfer_id');
    }

    await queryInterface.dropTable('stock_reservations');
    await queryInterface.dropTable('inventory_transfers');
    await queryInterface.dropTable('business_sequences');

    const balanceDesc = await queryInterface.describeTable('inventory_balances');
    if (balanceDesc.reserved_qty) {
      await queryInterface.removeColumn('inventory_balances', 'reserved_qty');
    }
  }
};
