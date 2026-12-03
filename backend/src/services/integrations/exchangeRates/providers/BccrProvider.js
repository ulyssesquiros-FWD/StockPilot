const bccrService = require('../../bccrService');

async function fetchViaLegacyBccr({ businessId = null, forceRefresh = false } = {}) {
  return await bccrService.getExchangeRate({ businessId, forceRefresh });
}

function getConfigStatus() {
  const cfg = bccrService.getBccrRuntimeConfig();
  return {
    provider: 'bccr',
    configured: cfg.configured,
    timeoutMs: cfg.timeoutMs
  };
}

module.exports = {
  PROVIDER_CODE: 'bccr',
  fetchViaLegacyBccr,
  getConfigStatus
};
