import apiClient from './api';

export const inventoryService = {
  async getDashboardSummary(rolePreview = null) {
    return await apiClient.get('/dashboard/summary', rolePreview ? { rolePreview } : undefined);
  },

  async getBalances(params = {}) {
    const items = await apiClient.get('/balances', params);
    return Array.isArray(items) ? items : [];
  },

  async getLocations() {
    const items = await apiClient.get('/locations');
    return Array.isArray(items) ? items : [];
  },

  async createLocation(locationData) {
    return await apiClient.post('/locations', {
      code: locationData.code?.trim(),
      name: locationData.name?.trim(),
      parentId: locationData.parentId ? Number(locationData.parentId) : null,
      locationType: locationData.locationType || 'compartment',
      status: locationData.status || 'active'
    });
  },

  // Backward-compatible helper used by useInventory hook
  async getDashboardStats(rolePreview = null) {
    return await this.getDashboardSummary(rolePreview);
  }
};

export default inventoryService;
