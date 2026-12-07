const { EventEmitter } = require('events');

const usageEmitter = new EventEmitter();
usageEmitter.setMaxListeners(100);

const summaryCache = new Map();
const CACHE_TTL_MS = 30 * 1000;

function invalidateTenantCache(businessId) {
  const prefix = `${Number(businessId)}:`;
  for (const key of summaryCache.keys()) {
    if (key.startsWith(prefix)) {
      summaryCache.delete(key);
    }
  }
}

function getCachedSummary(cacheKey) {
  const entry = summaryCache.get(cacheKey);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    summaryCache.delete(cacheKey);
    return null;
  }
  return entry.data;
}

function setCachedSummary(cacheKey, data) {
  summaryCache.set(cacheKey, {
    data,
    expiresAt: Date.now() + CACHE_TTL_MS
  });
}

function emitUsageRecorded(businessId, payload = {}) {
  if (!businessId) return;
  invalidateTenantCache(businessId);
  usageEmitter.emit(`usage:${Number(businessId)}`, {
    eventType: 'usage_updated',
    businessId: Number(businessId),
    timestamp: new Date().toISOString(),
    ...payload
  });
}

function emitBudgetAlert(businessId, payload = {}) {
  if (!businessId) return;
  usageEmitter.emit(`usage:${Number(businessId)}`, {
    eventType: 'budget_alert',
    businessId: Number(businessId),
    timestamp: new Date().toISOString(),
    ...payload
  });
}

function emitBudgetUpdated(businessId, payload = {}) {
  if (!businessId) return;
  invalidateTenantCache(businessId);
  usageEmitter.emit(`usage:${Number(businessId)}`, {
    eventType: 'budget_updated',
    businessId: Number(businessId),
    timestamp: new Date().toISOString(),
    ...payload
  });
}

function subscribeTenantUsage(businessId, listener) {
  const eventName = `usage:${Number(businessId)}`;
  usageEmitter.on(eventName, listener);
  return () => {
    usageEmitter.off(eventName, listener);
  };
}

module.exports = {
  emitUsageRecorded,
  emitBudgetAlert,
  emitBudgetUpdated,
  subscribeTenantUsage,
  getCachedSummary,
  setCachedSummary,
  invalidateTenantCache
};
