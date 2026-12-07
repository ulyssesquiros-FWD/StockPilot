const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('AiUsageReservation', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    user_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    role_code: { type: DataTypes.STRING(40), allowNull: true },
    request_id: { type: DataTypes.STRING(100), allowNull: false, unique: true },
    parent_request_id: { type: DataTypes.STRING(100), allowNull: true },
    reserved_tokens: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    reserved_cost_usd: { type: DataTypes.DECIMAL(16, 8), allowNull: true },
    actual_tokens: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    actual_cost_usd: { type: DataTypes.DECIMAL(16, 8), allowNull: true },
    conservative_tokens: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    reservation_status: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'reserved' },
    expires_at: { type: DataTypes.DATE, allowNull: false },
    reconciled_at: { type: DataTypes.DATE, allowNull: true }
  }, {
    tableName: 'ai_usage_reservations'
  });
};
