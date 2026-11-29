import apiClient from './api';

export const governanceService = {
  async getPrivacyPolicy() {
    return await apiClient.get('/governance/privacy');
  },

  async getTerms() {
    return await apiClient.get('/governance/terms');
  },

  async getConsents() {
    const items = await apiClient.get('/governance/consents');
    return Array.isArray(items) ? items : [];
  },

  async recordConsent(documentType, accepted = true) {
    return await apiClient.post('/governance/consents', { documentType, accepted });
  },

  async getDeletionRequests() {
    const items = await apiClient.get('/governance/deletion-requests');
    return Array.isArray(items) ? items : [];
  },

  async createDeletionRequest(payload) {
    return await apiClient.post('/governance/deletion-requests', payload);
  },

  async processDeletionRequest(id) {
    return await apiClient.post(`/governance/deletion-requests/${id}/process`, {});
  },

  async getAuditLogs(params = {}) {
    const items = await apiClient.get('/audit-logs', params);
    return Array.isArray(items) ? items : [];
  }
};

export default governanceService;
