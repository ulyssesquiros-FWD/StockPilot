'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('categories', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      business_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'businesses', key: 'id' },
        onDelete: 'CASCADE'
      },
      parent_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'categories', key: 'id' },
        onDelete: 'SET NULL'
      },
      code: { type: Sequelize.STRING(20), allowNull: true },
      name: { type: Sequelize.STRING(100), allowNull: false },
      default_unit: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'Unidad' },
      description: { type: Sequelize.STRING(255), allowNull: true },
      status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'active' },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false }
    });
    await queryInterface.addIndex('categories', ['business_id', 'name'], {
      unique: true,
      name: 'uq_categories_business_name'
    });

    await queryInterface.createTable('suppliers', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      business_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'businesses', key: 'id' },
        onDelete: 'CASCADE'
      },
      name: { type: Sequelize.STRING(150), allowNull: false },
      company: { type: Sequelize.STRING(160), allowNull: true },
      email: { type: Sequelize.STRING(180), allowNull: true },
      phone: { type: Sequelize.STRING(40), allowNull: true },
      address: { type: Sequelize.STRING(255), allowNull: true },
      lead_time_days: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 3 },
      on_time_rate: { type: Sequelize.DECIMAL(5, 2), allowNull: false, defaultValue: 95.00 },
      status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'active' },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false }
    });
    await queryInterface.addIndex('suppliers', ['business_id', 'status'], {
      name: 'idx_suppliers_business_status'
    });

    await queryInterface.createTable('locations', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      business_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'businesses', key: 'id' },
        onDelete: 'CASCADE'
      },
      parent_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'locations', key: 'id' },
        onDelete: 'SET NULL'
      },
      code: { type: Sequelize.STRING(60), allowNull: false },
      name: { type: Sequelize.STRING(120), allowNull: false },
      location_type: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'compartment' },
      last_counted_at: { type: Sequelize.DATE, allowNull: true },
      status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'active' },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false }
    });
    await queryInterface.addIndex('locations', ['business_id', 'code'], {
      unique: true,
      name: 'uq_locations_business_code'
    });

    await queryInterface.createTable('products', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      business_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'businesses', key: 'id' },
        onDelete: 'CASCADE'
      },
      category_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'categories', key: 'id' },
        onDelete: 'SET NULL'
      },
      supplier_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'suppliers', key: 'id' },
        onDelete: 'SET NULL'
      },
      sku: { type: Sequelize.STRING(60), allowNull: false },
      barcode: { type: Sequelize.STRING(80), allowNull: true },
      qr_code: { type: Sequelize.STRING(120), allowNull: true },
      name: { type: Sequelize.STRING(180), allowNull: false },
      brand: { type: Sequelize.STRING(100), allowNull: true },
      description: { type: Sequelize.TEXT, allowNull: true },
      unit: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'Unidad' },
      cost: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0.00 },
      sale_price: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0.00 },
      unit_weight_kg: { type: Sequelize.DECIMAL(10, 4), allowNull: true },
      minimum_stock: { type: Sequelize.DECIMAL(12, 3), allowNull: false, defaultValue: 5.000 },
      image_url: { type: Sequelize.TEXT, allowNull: true },
      external_source: { type: Sequelize.STRING(60), allowNull: true },
      active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false }
    });
    await queryInterface.addIndex('products', ['business_id', 'sku'], {
      unique: true,
      name: 'uq_products_business_sku'
    });
    await queryInterface.addIndex('products', ['business_id', 'barcode'], {
      name: 'idx_products_business_barcode'
    });

    await queryInterface.createTable('inventory_balances', {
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
      quantity: { type: Sequelize.DECIMAL(14, 3), allowNull: false, defaultValue: 0.000 },
      version: { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false }
    });
    await queryInterface.addIndex('inventory_balances', ['product_id', 'location_id'], {
      unique: true,
      name: 'uq_inventory_balances_product_location'
    });
    await queryInterface.addIndex('inventory_balances', ['business_id'], {
      name: 'idx_inventory_balances_business'
    });

    await queryInterface.createTable('inventory_movements', {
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
        onDelete: 'RESTRICT'
      },
      location_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'locations', key: 'id' },
        onDelete: 'RESTRICT'
      },
      user_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'RESTRICT'
      },
      movement_type: { type: Sequelize.STRING(25), allowNull: false },
      quantity: { type: Sequelize.DECIMAL(14, 3), allowNull: false },
      stock_before: { type: Sequelize.DECIMAL(14, 3), allowNull: false },
      stock_after: { type: Sequelize.DECIMAL(14, 3), allowNull: false },
      source: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'manual' },
      reason: { type: Sequelize.STRING(255), allowNull: true },
      reference_code: { type: Sequelize.STRING(80), allowNull: true },
      notes: { type: Sequelize.TEXT, allowNull: true },
      idempotency_key: { type: Sequelize.STRING(100), allowNull: false, unique: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false }
    });
    await queryInterface.addIndex('inventory_movements', ['business_id', 'created_at'], {
      name: 'idx_inventory_movements_business_created'
    });
    await queryInterface.addIndex('inventory_movements', ['business_id', 'product_id'], {
      name: 'idx_inventory_movements_business_product'
    });

    await queryInterface.createTable('replenishment_orders', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      business_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'businesses', key: 'id' },
        onDelete: 'CASCADE'
      },
      supplier_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'suppliers', key: 'id' },
        onDelete: 'RESTRICT'
      },
      requested_by: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onDelete: 'RESTRICT'
      },
      approved_by: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onDelete: 'SET NULL'
      },
      order_code: { type: Sequelize.STRING(40), allowNull: false },
      status: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'pending_approval' },
      source: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'manual' },
      estimated_total: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0.00 },
      notes: { type: Sequelize.TEXT, allowNull: true },
      approved_at: { type: Sequelize.DATE, allowNull: true },
      received_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false }
    });
    await queryInterface.addIndex('replenishment_orders', ['business_id', 'order_code'], {
      unique: true,
      name: 'uq_replenishment_orders_business_code'
    });

    await queryInterface.createTable('replenishment_order_items', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      order_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'replenishment_orders', key: 'id' },
        onDelete: 'CASCADE'
      },
      product_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'products', key: 'id' },
        onDelete: 'RESTRICT'
      },
      quantity: { type: Sequelize.DECIMAL(12, 3), allowNull: false },
      unit_cost: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0.00 },
      subtotal: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0.00 },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false }
    });

    await queryInterface.createTable('alerts', {
      id: { type: Sequelize.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      business_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        references: { model: 'businesses', key: 'id' },
        onDelete: 'CASCADE'
      },
      product_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'products', key: 'id' },
        onDelete: 'CASCADE'
      },
      alert_type: { type: Sequelize.STRING(35), allowNull: false },
      severity: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'warning' },
      status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'active' },
      rule_description: { type: Sequelize.STRING(150), allowNull: true },
      message: { type: Sequelize.STRING(500), allowNull: false },
      resolved_by: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onDelete: 'SET NULL'
      },
      resolved_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false }
    });
    await queryInterface.addIndex('alerts', ['business_id', 'status'], {
      name: 'idx_alerts_business_status'
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('alerts');
    await queryInterface.dropTable('replenishment_order_items');
    await queryInterface.dropTable('replenishment_orders');
    await queryInterface.dropTable('inventory_movements');
    await queryInterface.dropTable('inventory_balances');
    await queryInterface.dropTable('products');
    await queryInterface.dropTable('locations');
    await queryInterface.dropTable('suppliers');
    await queryInterface.dropTable('categories');
  }
};
