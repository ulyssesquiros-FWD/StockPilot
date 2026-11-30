import apiClient from './api';

export const supplierService = {
  async getAll() {
    const items = await apiClient.get('/suppliers');
    return Array.isArray(items) ? items : [];
  },

  async create(supplierData) {
    return await apiClient.post('/suppliers', {
      name: supplierData.name?.trim(),
      company: supplierData.company?.trim() || supplierData.name?.trim(),
      email: supplierData.email?.trim() || '',
      phone: supplierData.phone?.trim() || '',
      address: supplierData.address?.trim() || '',
      leadTimeDays: Number(supplierData.leadTimeDays ?? 3),
      onTimeRate: Number(supplierData.onTimeRate ?? 95),
      status: supplierData.status || 'active'
    });
  },

  async update(id, supplierData) {
    return await apiClient.put(`/suppliers/${id}`, {
      ...(supplierData.name !== undefined ? { name: supplierData.name?.trim() } : {}),
      ...(supplierData.company !== undefined ? { company: supplierData.company?.trim() } : {}),
      ...(supplierData.email !== undefined ? { email: supplierData.email?.trim() || '' } : {}),
      ...(supplierData.phone !== undefined ? { phone: supplierData.phone?.trim() } : {}),
      ...(supplierData.address !== undefined ? { address: supplierData.address?.trim() } : {}),
      ...(supplierData.leadTimeDays !== undefined ? { leadTimeDays: Number(supplierData.leadTimeDays) } : {}),
      ...(supplierData.onTimeRate !== undefined ? { onTimeRate: Number(supplierData.onTimeRate) } : {}),
      ...(supplierData.status !== undefined ? { status: supplierData.status } : {})
    });
  },

  async delete(id) {
    return await apiClient.delete(`/suppliers/${id}`);
  }
};

export default supplierService;
