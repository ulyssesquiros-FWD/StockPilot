const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define('AiGeneratedReport', {
    id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
    report_uuid: { type: DataTypes.STRING(64), allowNull: false, unique: true },
    business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    user_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
    conversation_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: true },
    report_type: { type: DataTypes.STRING(60), allowNull: false },
    title: { type: DataTypes.STRING(180), allowNull: false },
    format: { type: DataTypes.STRING(12), allowNull: false },
    status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'pending' },
    filters_json: { type: DataTypes.TEXT, allowNull: true },
    summary_json: { type: DataTypes.TEXT, allowNull: true },
    file_name: { type: DataTypes.STRING(200), allowNull: true },
    storage_path: { type: DataTypes.STRING(300), allowNull: true },
    mime_type: { type: DataTypes.STRING(120), allowNull: true },
    file_size_bytes: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    record_count: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    expires_at: { type: DataTypes.DATE, allowNull: true },
    download_count: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    last_downloaded_at: { type: DataTypes.DATE, allowNull: true },
    error_message: { type: DataTypes.TEXT, allowNull: true }
  }, {
    tableName: 'ai_generated_reports'
  });
};
