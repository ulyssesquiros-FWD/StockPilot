import apiClient from './api';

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
  }
};

export default iotService;
