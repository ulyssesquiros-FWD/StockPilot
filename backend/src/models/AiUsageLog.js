const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('AiUsageLog', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    user_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    conversation_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    message_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    request_id: { type: DataTypes.STRING(100), allowNull: false, unique: true },
    parent_request_id: { type: DataTypes.STRING(100), allowNull: true },
    agent_id: { type: DataTypes.STRING(20), allowNull: true },
    feature: { type: DataTypes.STRING(50), allowNull: false, defaultValue: 'assistant_chat' },
    execution_type: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'direct_agent' },
    provider: { type: DataTypes.STRING(60), allowNull: false },
    model: { type: DataTypes.STRING(120), allowNull: false },
    attempt_number: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 1 },
    is_retry: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    input_tokens: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    output_tokens: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    cached_input_tokens: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    reasoning_tokens: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    total_tokens: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    input_cost: { type: DataTypes.DECIMAL(16, 8), allowNull: true },
    output_cost: { type: DataTypes.DECIMAL(16, 8), allowNull: true },
    cache_cost: { type: DataTypes.DECIMAL(16, 8), allowNull: true },
    reasoning_cost: { type: DataTypes.DECIMAL(16, 8), allowNull: true },
    total_cost: { type: DataTypes.DECIMAL(16, 8), allowNull: true },
    currency: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'USD' },
    pricing_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    pricing_version: { type: DataTypes.STRING(80), allowNull: true },
    pricing_status: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'configured' },
    input_price_snapshot: { type: DataTypes.DECIMAL(14, 6), allowNull: true },
    output_price_snapshot: { type: DataTypes.DECIMAL(14, 6), allowNull: true },
    cached_input_price_snapshot: { type: DataTypes.DECIMAL(14, 6), allowNull: true },
    reasoning_price_snapshot: { type: DataTypes.DECIMAL(14, 6), allowNull: true },
    usage_source: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'usage_unavailable' },
    status: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'usage_unavailable' },
    http_status: { type: DataTypes.INTEGER, allowNull: true },
    error_message: { type: DataTypes.STRING(255), allowNull: true },
    latency_ms: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    started_at: { type: DataTypes.DATE, allowNull: false },
    completed_at: { type: DataTypes.DATE, allowNull: true }
  }, {
    tableName: 'ai_usage_logs'
  });
};
