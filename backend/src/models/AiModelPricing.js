const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('AiModelPricing', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    provider: { type: DataTypes.STRING(60), allowNull: false },
    model: { type: DataTypes.STRING(120), allowNull: false },
    pricing_version: { type: DataTypes.STRING(80), allowNull: false },
    input_price_per_million: { type: DataTypes.DECIMAL(14, 6), allowNull: false },
    output_price_per_million: { type: DataTypes.DECIMAL(14, 6), allowNull: false },
    cached_input_price_per_million: { type: DataTypes.DECIMAL(14, 6), allowNull: true },
    reasoning_price_per_million: { type: DataTypes.DECIMAL(14, 6), allowNull: true },
    other_price_notes: { type: DataTypes.STRING(255), allowNull: true },
    currency: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'USD' },
    effective_from: { type: DataTypes.DATE, allowNull: false },
    effective_to: { type: DataTypes.DATE, allowNull: true },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    source: { type: DataTypes.STRING(255), allowNull: false },
    verified_at: { type: DataTypes.DATE, allowNull: true },
    created_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    updated_by: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true }
  }, {
    tableName: 'ai_model_pricing'
  });
};
