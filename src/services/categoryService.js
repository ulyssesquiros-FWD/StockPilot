import apiClient from './api';

export const categoryService = {
  async getAll() {
    const items = await apiClient.get('/categories');
    return Array.isArray(items) ? items : [];
  },

  async create(categoryData) {
    return await apiClient.post('/categories', {
      name: categoryData.name?.trim(),
      code: categoryData.code?.trim() || undefined,
      parentId: categoryData.parentId ? Number(categoryData.parentId) : null,
      defaultUnit: categoryData.defaultUnit?.trim() || 'Unidad',
      description: categoryData.description?.trim() || '',
      status: categoryData.status || 'active'
    });
  },

  async update(id, categoryData) {
    return await apiClient.put(`/categories/${id}`, {
      ...(categoryData.name !== undefined ? { name: categoryData.name?.trim() } : {}),
      ...(categoryData.code !== undefined ? { code: categoryData.code?.trim() } : {}),
      ...(categoryData.parentId !== undefined
        ? { parentId: categoryData.parentId ? Number(categoryData.parentId) : null }
        : {}),
      ...(categoryData.defaultUnit !== undefined ? { defaultUnit: categoryData.defaultUnit?.trim() } : {}),
      ...(categoryData.description !== undefined ? { description: categoryData.description?.trim() } : {}),
      ...(categoryData.status !== undefined ? { status: categoryData.status } : {})
    });
  }
};

export default categoryService;
