import apiClient from './api';

export const alertService = {
  /**
   * Returns active/resolved alerts array with `_summary` metadata attached
   */
  async getAll(params = {}) {
    const data = await apiClient.get('/alerts', params);
    const items = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
    const normalized = items.map(a => ({
      ...a,
      priority: a.severity || a.priority || 'warning',
      recommendedAction: a.message || a.recommendedAction || '',
      date: a.createdAt || a.date
    }));
    if (data?.summary) {
      Object.defineProperty(normalized, '_summary', {
        value: data.summary,
        enumerable: false,
        configurable: true
      });
    }
    return normalized;
  },

  async getOverview(params = {}) {
    const data = await apiClient.get('/alerts', params);
    return {
      items: Array.isArray(data?.items) ? data.items : [],
      summary: data?.summary || {
        activeTotal: 0,
        criticalCount: 0,
        lowStockCount: 0,
        iotPendingCount: 0
      }
    };
  },

  async resolveAlert(id) {
    return await apiClient.patch(`/alerts/${id}/resolve`, {});
  }
};

export default alertService;
