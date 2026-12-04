const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  return sequelize.define(
    'BusinessSequence',
    {
      id: { type: DataTypes.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
      business_id: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
      sequence_type: { type: DataTypes.STRING(40), allowNull: false },
      period_key: { type: DataTypes.STRING(16), allowNull: false },
      current_value: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, defaultValue: 0 }
    },
    {
      tableName: 'business_sequences',
      indexes: [
        {
          unique: true,
          fields: ['business_id', 'sequence_type', 'period_key'],
          name: 'uq_business_sequences_scope'
        }
      ]
    }
  );
};
