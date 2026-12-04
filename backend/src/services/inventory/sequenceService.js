const models = require('../../models');
const { withTransactionRetry } = require('../../utils/withTransactionRetry');

/**
 * Generates monotonic per-business sequential codes (e.g. TRF-2026-000001, OC-2026-000001)
 * using row-level locking on `business_sequences`.
 */
async function nextBusinessSequence(
  businessId,
  sequenceType,
  prefix,
  transaction = null,
  periodKey = String(new Date().getUTCFullYear())
) {
  const exec = async (tx) => {
    const isMysql = models.sequelize.getDialect() === 'mysql';
    const lockOpt = isMysql ? { lock: tx.LOCK.UPDATE } : {};
    const where = {
      business_id: businessId,
      sequence_type: String(sequenceType).toUpperCase(),
      period_key: String(periodKey)
    };

    let seq = await models.BusinessSequence.findOne({ where, ...lockOpt, transaction: tx });
    if (!seq) {
      try {
        seq = await models.BusinessSequence.create(
          { ...where, current_value: 0 },
          { transaction: tx }
        );
      } catch (err) {
        const isUnique =
          err?.name === 'SequelizeUniqueConstraintError' ||
          err?.original?.errno === 1062;
        if (!isUnique) throw err;
        seq = await models.BusinessSequence.findOne({ where, ...lockOpt, transaction: tx });
      }
    }

    const nextVal = Number(seq.current_value || 0) + 1;
    await seq.update({ current_value: nextVal }, { transaction: tx });

    const cleanPrefix = String(prefix || sequenceType).toUpperCase();
    return `${cleanPrefix}-${periodKey}-${String(nextVal).padStart(6, '0')}`;
  };

  if (transaction) {
    return await exec(transaction);
  }
  return await withTransactionRetry(exec);
}

module.exports = {
  nextBusinessSequence
};
