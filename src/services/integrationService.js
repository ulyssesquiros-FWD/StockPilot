import apiClient from './api';

export const integrationService = {
  async getStatus() {
    return await apiClient.get('/integrations/status');
  },

  async getLogs() {
    const items = await apiClient.get('/integrations/logs');
    return Array.isArray(items) ? items : [];
  },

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
