const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('WarehouseAgentInspection', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    warehouse_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    session_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    correlation_id: { type: DataTypes.STRING(100), allowNull: false },
    movement_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    agent_code: { type: DataTypes.STRING(20), allowNull: false },
    agent_role: { type: DataTypes.STRING(40), allowNull: false },
    classification: { type: DataTypes.STRING(40), allowNull: false },
    confidence: { type: DataTypes.DECIMAL(5, 4), allowNull: true },
    evidence_json: { type: DataTypes.TEXT, allowNull: false },
    recommendation: { type: DataTypes.TEXT, allowNull: false },
    used_ai_provider: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    execution_ms: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'completed' },
    inspected_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW }
  }, {
    tableName: 'warehouse_agent_inspections',
    indexes: [
      { fields: ['business_id', 'warehouse_id', 'inspected_at'], name: 'idx_wh_inspections_biz_wh' },
      { fields: ['business_id', 'correlation_id'], name: 'idx_wh_inspections_corr' }
    ]
  });
};
