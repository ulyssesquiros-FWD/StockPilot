const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('AiConversation', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    user_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    agent_code: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'AG-01' },
    title: { type: DataTypes.STRING(180), allowNull: false, defaultValue: 'Nueva conversación' },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'active' },
    summary: { type: DataTypes.TEXT, allowNull: true },
    last_message_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW }
  }, {
    tableName: 'ai_conversations'
  });
};
