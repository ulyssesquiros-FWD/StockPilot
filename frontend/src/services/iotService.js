import apiClient from './api';

function notifyWarehouseUpdated(detail = {}) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('stockpilot:warehouse-updated', { detail }));
  }
}

export const iotService = {
  async getOverview() {
    return await apiClient.get('/iot/overview');
  },

  async getDevices() {
    const items = await apiClient.get('/iot/devices');
    return Array.isArray(items) ? items : [];
  },

  async createDevice(payload) {
    return await apiClient.post('/iot/devices', {
      locationId: Number(payload.locationId),
      productId: payload.productId ? Number(payload.productId) : null,
      deviceCode: payload.deviceCode?.trim(),
      deviceType: payload.deviceType || 'esp32_hx711',
      cameraCode: payload.cameraCode?.trim() || null,
      sensorCapacityKg: Number(payload.sensorCapacityKg ?? 5.0)
    });
  },

  async getCalibrations(deviceId) {
    const items = await apiClient.get(`/iot/devices/${deviceId}/calibrations`);
    return Array.isArray(items) ? items : [];
  },

  async createCalibration(deviceId, payload) {
    return await apiClient.post(`/iot/devices/${deviceId}/calibrations`, {
      productId: payload.productId ? Number(payload.productId) : null,
      referenceWeight: Number(payload.referenceWeight),
      unitWeightKg: Number(payload.unitWeightKg),
      minChangeThresholdKg: Number(payload.minChangeThresholdKg || 0.05),
      ...(payload.rawValue !== undefined && payload.rawValue !== '' ? { rawValue: Number(payload.rawValue) } : {}),
      ...(Array.isArray(payload.readings) ? { readings: payload.readings } : {})
    });
  },

  async getEvents(params = {}) {
    const items = await apiClient.get('/iot/events', params);
    return Array.isArray(items) ? items : [];
  },

  async simulateEvent(payload) {
    return await apiClient.post('/iot/events', payload);
  },

  async reviewEvent(eventId, { action, movementType, quantity, notes }) {
    return await apiClient.post(`/iot/events/${eventId}/review`, {
      action,
      ...(movementType ? { movementType } : {}),
      ...(quantity ? { quantity: Number(quantity) } : {}),
      ...(notes ? { notes } : {})
    });
  },

  // --- Smart Warehouse Simulation & Intelligent Monitoring ---

  async listWarehouses() {
    const items = await apiClient.get('/iot/warehouses');
    return Array.isArray(items) ? items : [];
  },

  async getWarehouseDashboard(warehouseId) {
    return await apiClient.get(`/iot/warehouses/${warehouseId}/dashboard`);
  },

  async activateMonitoring(warehouseId, reason = '') {
    const data = await apiClient.post(`/iot/warehouses/${warehouseId}/activate`, reason ? { reason } : {});
    notifyWarehouseUpdated({ action: 'activate', warehouseId });
    return data;
  },

  async deactivateMonitoring(warehouseId, reason = '') {
    const data = await apiClient.post(`/iot/warehouses/${warehouseId}/deactivate`, reason ? { reason } : {});
    notifyWarehouseUpdated({ action: 'deactivate', warehouseId });
    return data;
  },

  async pauseMonitoring(warehouseId) {
    const data = await apiClient.post(`/iot/warehouses/${warehouseId}/pause`, {});
    notifyWarehouseUpdated({ action: 'pause', warehouseId });
    return data;
  },

  async resumeMonitoring(warehouseId) {
    const data = await apiClient.post(`/iot/warehouses/${warehouseId}/resume`, {});
    notifyWarehouseUpdated({ action: 'resume', warehouseId });
    return data;
  },

  async updateWarehouseConfig(warehouseId, payload) {
    const data = await apiClient.patch(`/iot/warehouses/${warehouseId}/config`, payload);
    notifyWarehouseUpdated({ action: 'config', warehouseId });
    return data;
  },

  async triggerCycle(warehouseId, payload = {}) {
    const data = await apiClient.post(`/iot/warehouses/${warehouseId}/cycle`, payload);
    notifyWarehouseUpdated({ action: 'cycle', warehouseId });
    return data;
  },

  async simulateScenario(warehouseId, payload) {
    const data = await apiClient.post(`/iot/warehouses/${warehouseId}/simulate-scenario`, payload);
    notifyWarehouseUpdated({ action: 'scenario', warehouseId });
    return data;
  },

  async resetSimulation(warehouseId, confirmText = 'REINICIAR') {
    const data = await apiClient.post(`/iot/warehouses/${warehouseId}/reset`, { confirmText });
    notifyWarehouseUpdated({ action: 'reset', warehouseId });
    return data;
  },

  async listWarehouseSessions(warehouseId) {
    const items = await apiClient.get(`/iot/warehouses/${warehouseId}/sessions`);
    return Array.isArray(items) ? items : [];
  },

  async listWarehouseNotifications(params = {}) {
    const items = await apiClient.get('/iot/warehouses/notifications', params);
    return Array.isArray(items) ? items : [];
  },

  async dispatchWarehouseNotifications(warehouseId, forceManualCheck = false) {
    const data = await apiClient.post(`/iot/warehouses/${warehouseId}/notifications/dispatch`, { forceManualCheck });
    notifyWarehouseUpdated({ action: 'dispatch_notifications', warehouseId });
    return data;
  },

  async markWarehouseNotificationRead(warehouseId, notificationId) {
    const data = await apiClient.patch(`/iot/warehouses/${warehouseId}/notifications/${notificationId}/read`, {});
    notifyWarehouseUpdated({ action: 'read_notification', warehouseId });
    return data;
  },

  async generateWarehouseReport(warehouseId, payload) {
    return await apiClient.post(`/iot/warehouses/${warehouseId}/reports`, payload);
  },

  async listWarehouseReports(warehouseId) {
    const items = await apiClient.get(`/iot/warehouses/${warehouseId}/reports`);
    return Array.isArray(items) ? items : [];
  },

  async downloadWarehouseReport(warehouseId, reportId, fallbackFilename = 'reporte-bodega.pdf') {
    const { blob, filename } = await apiClient.downloadBlob(`/iot/warehouses/${warehouseId}/reports/${reportId}/download`);
    const resolvedName = filename || fallbackFilename;
    const objectUrl = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = resolvedName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1500);
    return resolvedName;
  }
};

export default iotService;
