const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('AiMessage', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    conversation_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    user_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    role: { type: DataTypes.STRING(20), allowNull: false },
    agent_code: { type: DataTypes.STRING(30), allowNull: true },
    content: { type: DataTypes.TEXT, allowNull: false },
    origin: { type: DataTypes.STRING(30), allowNull: true },
    provider: { type: DataTypes.STRING(40), allowNull: true },
    model: { type: DataTypes.STRING(80), allowNull: true },
    tools_used_json: { type: DataTypes.TEXT, allowNull: true },
    cards_json: { type: DataTypes.TEXT, allowNull: true },
    tokens_used: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    latency_ms: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true }
  }, {
    tableName: 'ai_messages'
  });
};
