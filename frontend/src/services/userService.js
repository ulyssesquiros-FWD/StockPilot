import apiClient from './api';

export const userService = {
  async getAll() {
    const items = await apiClient.get('/users');
    return Array.isArray(items) ? items : [];
  },

  async create(userData) {
    return await apiClient.post('/users', {
      fullName: (userData.fullName || userData.name || '').trim(),
      email: userData.email?.trim().toLowerCase(),
      password: userData.password,
      role: userData.role || 'operator',
      phone: userData.phone?.trim() || ''
    });
  },

  async update(id, userData) {
    return await apiClient.patch(`/users/${id}`, {
      ...(userData.fullName !== undefined || userData.name !== undefined
        ? { fullName: (userData.fullName || userData.name || '').trim() }
        : {}),
      ...(userData.role !== undefined ? { role: userData.role } : {}),
      ...(userData.status !== undefined ? { status: userData.status } : {}),
      ...(userData.phone !== undefined ? { phone: userData.phone } : {})
    });
  },

  async getRoles() {
    const items = await apiClient.get('/roles');
    return Array.isArray(items) ? items : [];
  },

  async getInvitations() {
    const items = await apiClient.get('/users/invitations');
    return Array.isArray(items) ? items : [];
  },

  async revokeInvitation(id) {
    return await apiClient.delete(`/users/invitations/${encodeURIComponent(id)}`);
  },

  async getSettings() {
    return await apiClient.get('/settings');
  },

  async updateSettings(payload) {
    return await apiClient.put('/settings', payload);
  }
};

export default userService;
