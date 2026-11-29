const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('Product', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    category_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    supplier_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    sku: { type: DataTypes.STRING(60), allowNull: false },
    barcode: { type: DataTypes.STRING(80), allowNull: true },
    qr_code: { type: DataTypes.STRING(120), allowNull: true },
    name: { type: DataTypes.STRING(180), allowNull: false },
    brand: { type: DataTypes.STRING(100), allowNull: true },
    description: { type: DataTypes.TEXT, allowNull: true },
    unit: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'Unidad' },
    cost: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0.00 },
    sale_price: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0.00 },
    unit_weight_kg: { type: DataTypes.DECIMAL(10, 4), allowNull: true },
    minimum_stock: { type: DataTypes.DECIMAL(12, 3), allowNull: false, defaultValue: 5.000 },
    image_url: { type: DataTypes.TEXT, allowNull: true },
    external_source: { type: DataTypes.STRING(60), allowNull: true },
    active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true }
  }, {
    tableName: 'products'
  });
};
