const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('N8nWebhookEvent', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    event_id: { type: DataTypes.STRING(120), allowNull: false, unique: true },
    workflow_code: { type: DataTypes.STRING(80), allowNull: false },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    received_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    expires_at: { type: DataTypes.DATE, allowNull: false }
  }, {
    tableName: 'n8n_webhook_events'
  });
};
