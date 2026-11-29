import apiClient from './api';

export const scannerService = {
  async resolveCode(code) {
    const clean = String(code || '').trim();
    if (!clean) {
      throw new Error('Ingrese o escanee un código QR, código de barras o SKU.');
    }
    return await apiClient.post('/scan/resolve', { code: clean });
  }
};

export default scannerService;
