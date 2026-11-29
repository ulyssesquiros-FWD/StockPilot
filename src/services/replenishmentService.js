import apiClient from './api';

export const replenishmentService = {
  async getAll() {
    const items = await apiClient.get('/replenishment-orders');
    return Array.isArray(items) ? items : [];
  },

  async create(orderData) {
    return await apiClient.post('/replenishment-orders', {
      supplierId: Number(orderData.supplierId),
      notes: orderData.notes?.trim() || '',
      source: orderData.source || 'manual',
      items: (orderData.items || []).map(item => ({
        productId: Number(item.productId),
        quantity: Number(item.quantity),
        ...(item.unitCost !== undefined ? { unitCost: Number(item.unitCost) } : {})
      }))
    });
  },

  async approve(id) {
    return await apiClient.post(`/replenishment-orders/${id}/approve`, {});
  },

  async reject(id) {
    return await apiClient.post(`/replenishment-orders/${id}/reject`, {});
  },

  async receive(id, payload = {}) {
    return await apiClient.post(`/replenishment-orders/${id}/receive`, payload);
  }
};

export default replenishmentService;
