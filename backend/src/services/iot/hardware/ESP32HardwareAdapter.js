const AppError = require('../../../utils/AppError');
const {
  SUPPORTED_SOURCES,
  normalizeWeightEvent,
  normalizeCameraEvent
} = require('./HardwareAdapterInterface');

/**
 * Physical Hardware Adapter (ESP32 + HX711 + QR/Camera Bridge)
 * Interface-compatible with SimulationHardwareAdapter so physical devices can be
 * swapped in later without altering monitoring, validation, agents, or reports.
 * Currently reports physical hardware as disconnected/unavailable without making
 * fake connections.
 */
class ESP32HardwareAdapter {
  constructor() {
    this.mode = SUPPORTED_SOURCES.PHYSICAL;
  }

  getAdapterStatus() {
    return {
      mode: SUPPORTED_SOURCES.PHYSICAL,
      connected: false,
      simulated: false,
      hardwareStatus: 'pending_physical_hardware',
      message: 'El hardware físico ESP32 + celda HX711 + cámara no está operativo o verificado todavía.'
    };
  }

  captureWarehouseTick() {
    throw AppError.badRequest(
      'El modo físico ESP32 no puede ejecutarse porque no existe hardware físico conectado y verificado.',
      null,
      'PHYSICAL_HARDWARE_UNAVAILABLE'
    );
  }

  adaptIncomingHttpEvent(rawPayload = {}, warehouseId) {
    return {
      source: SUPPORTED_SOURCES.PHYSICAL,
      correlationId: rawPayload.correlationId || `esp32-${warehouseId}-${Date.now()}`,
      weightEvent: normalizeWeightEvent({
        eventUid: `${rawPayload.eventKey || Date.now()}-weight`,
        correlationId: rawPayload.correlationId || `esp32-${warehouseId}-${Date.now()}`,
        source: SUPPORTED_SOURCES.PHYSICAL,
        warehouseId,
        locationId: rawPayload.locationId || null,
        deviceId: rawPayload.deviceId || null,
        sensorCode: rawPayload.deviceCode || 'ESP32-HX711',
        deviceStatus: rawPayload.deviceStatus || 'online',
        calibrationStatus: rawPayload.calibrationStatus || 'calibrated',
        unitWeightKg: rawPayload.unitWeightKg ?? null,
        weightBeforeKg: rawPayload.weightBeforeKg ?? 0,
        weightCurrentKg: rawPayload.weightValueKg ?? 0,
        readings: rawPayload.readings || []
      }),
      cameraEvent: normalizeCameraEvent({
        eventUid: `${rawPayload.eventKey || Date.now()}-camera`,
        correlationId: rawPayload.correlationId || `esp32-${warehouseId}-${Date.now()}`,
        source: SUPPORTED_SOURCES.PHYSICAL,
        warehouseId,
        locationId: rawPayload.locationId || null,
        deviceId: rawPayload.deviceId || null,
        sensorCode: rawPayload.cameraCode || 'CAM-ESP32',
        deviceStatus: rawPayload.cameraStatus || 'online',
        detectedSku: rawPayload.detectedSku || null,
        detectedCode: rawPayload.qrDetected || rawPayload.barcode || null,
        direction: rawPayload.direction || 'UNKNOWN',
        detectedUnits: rawPayload.detectedUnits ?? 0
      })
    };
  }
}

module.exports = new ESP32HardwareAdapter();
