/**
 * Hardware Adapter Contract for StockPilot Smart Warehouse
 * Normalizes weight sensor and camera detection payloads into a single
 * origin-agnostic event contract so physical ESP32/HX711 + camera hardware
 * can replace SimulationHardwareAdapter without altering downstream logic.
 */

const SUPPORTED_SOURCES = Object.freeze({
  SIMULATION: 'simulation',
  PHYSICAL: 'physical'
});

function normalizeWeightEvent({
  eventUid,
  correlationId,
  source = SUPPORTED_SOURCES.SIMULATION,
  scenarioCode = null,
  warehouseId,
  locationId = null,
  deviceId = null,
  sensorCode,
  deviceStatus = 'online',
  calibrationStatus = 'calibrated',
  unitWeightKg = null,
  weightBeforeKg = 0,
  weightCurrentKg = 0,
  readings = [],
  productId = null,
  confidence = 1,
  qualityLabel = 'high',
  capturedAt = new Date(),
  metadata = {}
}) {
  return {
    eventUid,
    correlationId,
    readingType: 'weight',
    source: source === SUPPORTED_SOURCES.PHYSICAL ? SUPPORTED_SOURCES.PHYSICAL : SUPPORTED_SOURCES.SIMULATION,
    scenarioCode,
    warehouseId: Number(warehouseId),
    locationId: locationId ? Number(locationId) : null,
    deviceId: deviceId ? Number(deviceId) : null,
    sensorCode: String(sensorCode || 'HX711-SIM-01'),
    deviceStatus,
    calibrationStatus,
    unitWeightKg: unitWeightKg !== null && unitWeightKg !== undefined ? Number(unitWeightKg) : null,
    weightBeforeKg: Number(Number(weightBeforeKg || 0).toFixed(4)),
    weightCurrentKg: Number(Number(weightCurrentKg || 0).toFixed(4)),
    readings: Array.isArray(readings) ? readings.map(Number).filter(Number.isFinite) : [],
    productId: productId ? Number(productId) : null,
    confidence: Number(Number(confidence || 0).toFixed(4)),
    qualityLabel,
    capturedAt: capturedAt instanceof Date ? capturedAt : new Date(capturedAt),
    metadata
  };
}

function normalizeCameraEvent({
  eventUid,
  correlationId,
  source = SUPPORTED_SOURCES.SIMULATION,
  scenarioCode = null,
  warehouseId,
  locationId = null,
  deviceId = null,
  sensorCode,
  deviceStatus = 'online',
  productId = null,
  detectedSku = null,
  detectedCode = null,
  direction = 'NONE',
  detectedUnits = 0,
  confidence = 1,
  qualityLabel = 'high',
  capturedAt = new Date(),
  metadata = {}
}) {
  return {
    eventUid,
    correlationId,
    readingType: 'camera',
    source: source === SUPPORTED_SOURCES.PHYSICAL ? SUPPORTED_SOURCES.PHYSICAL : SUPPORTED_SOURCES.SIMULATION,
    scenarioCode,
    warehouseId: Number(warehouseId),
    locationId: locationId ? Number(locationId) : null,
    deviceId: deviceId ? Number(deviceId) : null,
    sensorCode: String(sensorCode || 'CAM-SIM-01'),
    deviceStatus,
    productId: productId ? Number(productId) : null,
    detectedSku: detectedSku ? String(detectedSku) : null,
    detectedCode: detectedCode ? String(detectedCode) : null,
    direction,
    detectedUnits: Number.isFinite(Number(detectedUnits)) ? Number(detectedUnits) : 0,
    confidence: Number(Number(confidence || 0).toFixed(4)),
    qualityLabel,
    capturedAt: capturedAt instanceof Date ? capturedAt : new Date(capturedAt),
    metadata
  };
}

module.exports = {
  SUPPORTED_SOURCES,
  normalizeWeightEvent,
  normalizeCameraEvent
};
