const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('AiAgentRun', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    user_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    agent_code: { type: DataTypes.STRING(20), allowNull: false },
    provider: { type: DataTypes.STRING(40), allowNull: false },
    model: { type: DataTypes.STRING(80), allowNull: false },
    input_summary: { type: DataTypes.TEXT, allowNull: false },
    output_summary: { type: DataTypes.TEXT, allowNull: false },
    status: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'completed' },
    latency_ms: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    tokens_used: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    conversation_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    tools_used_json: { type: DataTypes.TEXT, allowNull: true },
    prompt_tokens: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    completion_tokens: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true }
  }, {
    tableName: 'ai_agent_runs'
  });
};
