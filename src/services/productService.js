import apiClient from './api';

export const productService = {
  async getAll(params = {}) {
    const items = await apiClient.get('/products', params);
    return Array.isArray(items) ? items : [];
  },

  async getById(id) {
    return await apiClient.get(`/products/${id}`);
  },

  async create(productData) {
    const payload = {
      sku: productData.sku?.trim() || undefined,
      barcode: productData.barcode?.trim() || null,
      qrCode: productData.qrCode?.trim() || null,
      name: productData.name?.trim(),
      brand: productData.brand?.trim() || null,
      description: productData.description?.trim() || null,
      categoryId: productData.categoryId ? Number(productData.categoryId) : null,
      supplierId: productData.supplierId ? Number(productData.supplierId) : null,
      unit: productData.unit?.trim() || 'Unidad',
      cost: Number(productData.cost ?? productData.purchasePrice ?? 0) || 0,
      salePrice: Number(productData.salePrice ?? 0) || 0,
      unitWeightKg:
        productData.unitWeightKg !== '' && productData.unitWeightKg !== undefined && productData.unitWeightKg !== null
          ? Number(productData.unitWeightKg)
          : null,
      minimumStock: Number(productData.minimumStock ?? 0) || 0,
      initialStock: Number(productData.initialStock ?? productData.stock ?? 0) || 0,
      locationId: productData.locationId ? Number(productData.locationId) : null,
      imageUrl: productData.imageUrl || productData.image || null,
      externalSource: productData.externalSource || null
    };
    return await apiClient.post('/products', payload);
  },

  async update(id, productData) {
    const payload = {
      ...(productData.sku !== undefined ? { sku: productData.sku?.trim() } : {}),
      ...(productData.barcode !== undefined ? { barcode: productData.barcode?.trim() || null } : {}),
      ...(productData.qrCode !== undefined ? { qrCode: productData.qrCode?.trim() || null } : {}),
      ...(productData.name !== undefined ? { name: productData.name?.trim() } : {}),
      ...(productData.brand !== undefined ? { brand: productData.brand?.trim() || null } : {}),
      ...(productData.description !== undefined ? { description: productData.description?.trim() || null } : {}),
      ...(productData.categoryId !== undefined
        ? { categoryId: productData.categoryId ? Number(productData.categoryId) : null }
        : {}),
      ...(productData.supplierId !== undefined
        ? { supplierId: productData.supplierId ? Number(productData.supplierId) : null }
        : {}),
      ...(productData.unit !== undefined ? { unit: productData.unit?.trim() || 'Unidad' } : {}),
      ...(productData.cost !== undefined || productData.purchasePrice !== undefined
        ? { cost: Number(productData.cost ?? productData.purchasePrice ?? 0) || 0 }
        : {}),
      ...(productData.salePrice !== undefined ? { salePrice: Number(productData.salePrice ?? 0) || 0 } : {}),
      ...(productData.unitWeightKg !== undefined
        ? {
            unitWeightKg:
              productData.unitWeightKg === '' || productData.unitWeightKg === null
                ? null
                : Number(productData.unitWeightKg)
          }
        : {}),
      ...(productData.minimumStock !== undefined
        ? { minimumStock: Number(productData.minimumStock ?? 0) || 0 }
        : {}),
      ...(productData.imageUrl !== undefined || productData.image !== undefined
        ? { imageUrl: productData.imageUrl ?? productData.image ?? null }
        : {})
    };
    return await apiClient.put(`/products/${id}`, payload);
  },

  async delete(id) {
    return await apiClient.delete(`/products/${id}`);
  }
};

export default productService;
