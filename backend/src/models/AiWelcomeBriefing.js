const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('AiWelcomeBriefing', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    user_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    session_key: { type: DataTypes.STRING(120), allowNull: true },
    period_start: { type: DataTypes.DATE, allowNull: false },
    period_end: { type: DataTypes.DATE, allowNull: false },
    timezone: { type: DataTypes.STRING(60), allowNull: false, defaultValue: 'America/Costa_Rica' },
    greeting: { type: DataTypes.STRING(180), allowNull: false },
    narrative: { type: DataTypes.TEXT, allowNull: false },
    highlights_json: { type: DataTypes.TEXT, allowNull: true },
    priorities_json: { type: DataTypes.TEXT, allowNull: true },
    timeline_json: { type: DataTypes.TEXT, allowNull: true },
    sources_json: { type: DataTypes.TEXT, allowNull: true },
    origin: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'rules_engine' },
    provider: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'rules_engine_demo' },
    model: { type: DataTypes.STRING(80), allowNull: false, defaultValue: 'deterministic-rules-engine' },
    status: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'completed' },
    tokens_used: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    latency_ms: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 }
  }, {
    tableName: 'ai_welcome_briefings'
  });
};
