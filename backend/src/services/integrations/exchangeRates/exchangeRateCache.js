const { Op } = require('sequelize');
const models = require('../../../models');

const currentMemoryCache = new Map();

function buildMemoryKey(businessId, provider) {
  return `${businessId ? Number(businessId) : 'global'}:${String(provider || 'default').toLowerCase()}`;
}

function getFromMemoryCache({ businessId = null, provider = 'paginasweb', ttlMs = 60 * 60 * 1000 } = {}) {
  const key = buildMemoryKey(businessId, provider);
  const entry = currentMemoryCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.cachedAtMs >= ttlMs) {
    currentMemoryCache.delete(key);
    return null;
  }
  return entry.data;
}

function setInMemoryCache({ businessId = null, provider = 'paginasweb', data }) {
  if (!data) return;
  const key = buildMemoryKey(businessId, provider);
  currentMemoryCache.set(key, {
    data,
    cachedAtMs: Date.now()
  });
}

function clearMemoryCache() {
  currentMemoryCache.clear();
}

async function saveRateSnapshot({ businessId = null, normalized, rawMetadata = null }) {
  if (!models.ExchangeRate || !normalized || !normalized.date) {
    return null;
  }

  try {
    return await models.ExchangeRate.create({
      business_id: businessId ? Number(businessId) : null,
      base_currency: normalized.baseCurrency || 'USD',
      quote_currency: normalized.quoteCurrency || 'CRC',
      buy_rate: normalized.buy !== null && normalized.buy !== undefined ? normalized.buy : null,
      sell_rate: normalized.sell !== null && normalized.sell !== undefined ? normalized.sell : null,
      reference_rate: normalized.referenceRate !== null && normalized.referenceRate !== undefined
        ? normalized.referenceRate
        : null,
      source: normalized.source || 'paginasweb',
      rate_date: normalized.date,
      fetched_at: normalized.fetchedAt ? new Date(normalized.fetchedAt) : new Date(),
      status: normalized.status || 'success',
      is_live: Boolean(normalized.isLive),
      is_stale: Boolean(normalized.isStale),
      raw_metadata: rawMetadata || null
    });
  } catch {
    return null;
  }
}

function buildTenantWhere(businessId) {
  return businessId ? { business_id: Number(businessId) } : { business_id: null };
}

function mapModelToRecord(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    businessId: row.business_id ? Number(row.business_id) : null,
    baseCurrency: row.base_currency || 'USD',
    quoteCurrency: row.quote_currency || 'CRC',
    buy: row.buy_rate !== null && row.buy_rate !== undefined ? Number(row.buy_rate) : null,
    sell: row.sell_rate !== null && row.sell_rate !== undefined ? Number(row.sell_rate) : null,
    referenceRate: row.reference_rate !== null && row.reference_rate !== undefined ? Number(row.reference_rate) : null,
    source: row.source,
    date: row.rate_date,
    fetchedAt: row.fetched_at ? new Date(row.fetched_at).toISOString() : new Date(row.createdAt || row.created_at).toISOString(),
    status: row.status,
    isLive: Boolean(row.is_live),
    isStale: Boolean(row.is_stale)
  };
}

async function getLatestStoredBuySell({ businessId = null } = {}) {
  if (!models.ExchangeRate) return null;
  try {
    const row = await models.ExchangeRate.findOne({
      where: {
        ...buildTenantWhere(businessId),
        buy_rate: { [Op.ne]: null },
        sell_rate: { [Op.ne]: null }
      },
      order: [
        ['fetched_at', 'DESC'],
        ['id', 'DESC']
      ]
    });
    return mapModelToRecord(row);
  } catch {
    return null;
  }
}

async function getStoredRateByDate({ businessId = null, date } = {}) {
  if (!models.ExchangeRate || !date) return null;
  try {
    const row = await models.ExchangeRate.findOne({
      where: {
        ...buildTenantWhere(businessId),
        rate_date: String(date),
        buy_rate: { [Op.ne]: null },
        sell_rate: { [Op.ne]: null }
      },
      order: [
        ['fetched_at', 'DESC'],
        ['id', 'DESC']
      ]
    });
    return mapModelToRecord(row);
  } catch {
    return null;
  }
}

async function getRateHistory({ businessId = null, limit = 30, source = null } = {}) {
  if (!models.ExchangeRate) return [];
  try {
    const safeLimit = Math.max(1, Math.min(100, Number.parseInt(limit, 10) || 30));
    const where = {
      ...buildTenantWhere(businessId)
    };
    if (source) {
      where.source = String(source).toLowerCase();
    }

    const rows = await models.ExchangeRate.findAll({
      where,
      order: [
        ['fetched_at', 'DESC'],
        ['id', 'DESC']
      ],
      limit: safeLimit
    });
    return rows.map(mapModelToRecord);
  } catch {
    return [];
  }
}

module.exports = {
  getFromMemoryCache,
  setInMemoryCache,
  clearMemoryCache,
  saveRateSnapshot,
  getLatestStoredBuySell,
  getStoredRateByDate,
  getRateHistory
};
