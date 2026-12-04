const models = require('../models');

let sqliteTxQueue = Promise.resolve();

function isDeadlockError(err) {
  const code = err?.original?.code || err?.parent?.code || err?.code;
  const errno = err?.original?.errno || err?.parent?.errno;
  return code === 'ER_LOCK_DEADLOCK' || errno === 1213;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function withTransactionRetry(fn, { maxRetries = 3, baseDelayMs = 35 } = {}) {
  if (models.sequelize.getDialect() === 'sqlite') {
    const run = sqliteTxQueue.then(() => models.sequelize.transaction(fn));
    sqliteTxQueue = run.catch(() => {});
    return run;
  }

  let attempt = 0;
  while (true) {
    try {
      return await models.sequelize.transaction(fn);
    } catch (err) {
      attempt += 1;
      if (!isDeadlockError(err) || attempt > maxRetries) {
        throw err;
      }
      const jitter = Math.floor(Math.random() * 45);
      await sleep(baseDelayMs * attempt + jitter);
    }
  }
}

module.exports = {
  withTransactionRetry,
  isDeadlockError
};
