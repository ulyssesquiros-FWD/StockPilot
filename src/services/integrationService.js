import apiClient from './api';

export const integrationService = {
  async getStatus() {
    return await apiClient.get('/integrations/status');
  },

  async getLogs() {
    const items = await apiClient.get('/integrations/logs');
    return Array.isArray(items) ? items : [];
  },

  async getExchangeRates({ forceRefresh = false, date = null } = {}) {
    const params = {};
    if (forceRefresh) params.refresh = 'true';
    if (date) params.date = String(date).trim();
    return await apiClient.get(
      '/integrations/exchange-rates',
      Object.keys(params).length > 0 ? params : undefined
    );
  },

  async refreshExchangeRates() {
    return await apiClient.post('/integrations/exchange-rates/refresh', {});
  },

  async getExchangeRateStatus() {
    return await apiClient.get('/integrations/exchange-rates/status');
  },

  async getExchangeRateHistory(params = undefined) {
    const items = await apiClient.get('/integrations/exchange-rates/history', params);
    return Array.isArray(items) ? items : [];
  },

  // Legacy aliases kept for compatibility
  async getBccr(forceRefresh = false) {
    return await apiClient.get('/integrations/bccr', forceRefresh ? { refresh: 'true' } : undefined);
  },

  async refreshBccr() {
    return await apiClient.post('/integrations/bccr/refresh', {});
  },

  async lookupOpenFoodFacts(barcode) {
    const clean = String(barcode || '').trim();
    if (!clean) {
      throw new Error('Debe indicar un código de barras.');
    }
    return await apiClient.get(`/integrations/open-food-facts/${encodeURIComponent(clean)}`);
  }
};

export default integrationService;
