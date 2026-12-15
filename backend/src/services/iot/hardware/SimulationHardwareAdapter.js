const crypto = require('crypto');
const {
  SUPPORTED_SOURCES,
  normalizeWeightEvent,
  normalizeCameraEvent
} = require('./HardwareAdapterInterface');

const SCENARIO_CATALOG = [
  { code: 'normal_entry', label: 'Entrada normal de inventario', defaultDirection: 'ENTRY' },
  { code: 'normal_exit', label: 'Salida normal de inventario', defaultDirection: 'EXIT' },
  { code: 'verified_entry', label: 'Entrada confirmada (peso + cámara)', defaultDirection: 'ENTRY' },
  { code: 'verified_exit', label: 'Salida confirmada (peso + cámara)', defaultDirection: 'EXIT' },
  { code: 'weight_camera_discrepancy', label: 'Discrepancia entre báscula y cámara', defaultDirection: 'EXIT' },
  { code: 'unknown_product', label: 'Producto desconocido (código no catalogado)', defaultDirection: 'ENTRY' },
  { code: 'irregular_weight', label: 'Lectura irregular / pérdida de calibración de báscula', defaultDirection: 'ENTRY' },
  { code: 'camera_disconnected', label: 'Cámara desconectada', defaultDirection: 'EXIT' },
  { code: 'sensor_disconnected', label: 'Sensor de peso desconectado', defaultDirection: 'NONE' },
  { code: 'duplicate_movement', label: 'Movimiento duplicado (protección idempotente)', defaultDirection: 'ENTRY' },
  { code: 'stable_no_change', label: 'Peso estable sin movimiento', defaultDirection: 'NONE' }
];

class SimulationHardwareAdapter {
  constructor() {
    this.mode = SUPPORTED_SOURCES.SIMULATION;
  }

  getAdapterStatus() {
    return {
      mode: SUPPORTED_SOURCES.SIMULATION,
      connected: true,
      simulated: true,
      hardwareStatus: 'simulated_active',
      message: 'Adaptador de simulación activo. Hardware físico ESP32/HX711 pendiente.'
    };
  }

  getScenarioCatalog() {
    return SCENARIO_CATALOG;
  }

  /**
   * Produces a correlated pair of normalized weight + camera events for either
   * a scheduled monitoring cycle or an explicit presentation scenario.
   */
  captureWarehouseTick({
    warehouseId,
    targetContext,
    scenarioCode = 'stable_no_change',
    requestedUnits = null,
    cameraUnitsOverride = null,
    correlationId = null,
    cycleSeq = 1
  }) {
    const corrId = correlationId || `sim-corr-${warehouseId}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date();
    const product = targetContext?.product || null;
    const device = targetContext?.device || null;
    const location = targetContext?.location || null;
    const simBalance = targetContext?.simBalance || null;

    const unitWeightKg = Number(
      targetContext?.calibration?.unit_weight_kg ||
      product?.unit_weight_kg ||
      0.5
    );
    const currentQty = Number(simBalance?.simulated_quantity ?? 10);
    const currentWeightKg = Number(
      simBalance?.last_weight_kg ??
      Number((currentQty * unitWeightKg).toFixed(4))
    );

    const sensorCode = device?.device_code || `ESP32-SIM-${warehouseId}`;
    const cameraCode = device?.camera_code || `CAM-SIM-${warehouseId}`;

    const units = Math.max(1, Math.min(20, Number(requestedUnits || (scenarioCode.includes('exit') ? 3 : 5))));

    // Default telemetry baseline
    let weightCurrentKg = currentWeightKg;
    let readings = [currentWeightKg, currentWeightKg, currentWeightKg];
    let weightStatus = 'online';
    let calibrationStatus = targetContext?.calibration ? 'calibrated' : (product?.unit_weight_kg ? 'product_weight_ref' : 'uncalibrated');
    let weightConfidence = 0.96;
    let weightQuality = 'high';

    let cameraStatus = 'online';
    let cameraDirection = 'NONE';
    let cameraUnits = 0;
    let detectedSku = product?.sku || null;
    let detectedCode = product?.qr_code || product?.barcode || product?.sku || null;
    let detectedProductId = product?.id || null;
    let cameraConfidence = 0.95;
    let cameraQuality = 'high';

    switch (scenarioCode) {
      case 'normal_entry':
      case 'verified_entry':
      case 'duplicate_movement': {
        const deltaKg = Number((units * unitWeightKg).toFixed(4));
        weightCurrentKg = Number((currentWeightKg + deltaKg).toFixed(4));
        readings = [weightCurrentKg, Number((weightCurrentKg + 0.002).toFixed(4)), weightCurrentKg];
        cameraDirection = 'ENTRY';
        cameraUnits = units;
        cameraConfidence = scenarioCode === 'verified_entry' ? 0.97 : 0.93;
        break;
      }
      case 'normal_exit':
      case 'verified_exit': {
        const effectiveExitUnits = currentQty > 0 ? Math.min(units, Math.max(1, Math.floor(currentQty))) : units;
        const deltaKg = Number((effectiveExitUnits * unitWeightKg).toFixed(4));
        weightCurrentKg = Number(Math.max(0, currentWeightKg - deltaKg).toFixed(4));
        readings = [weightCurrentKg, Number((weightCurrentKg - 0.001).toFixed(4)), weightCurrentKg];
        cameraDirection = 'EXIT';
        cameraUnits = effectiveExitUnits;
        cameraConfidence = scenarioCode === 'verified_exit' ? 0.97 : 0.92;
        break;
      }
      case 'weight_camera_discrepancy': {
        const weightUnits = Math.max(2, units);
        const deltaKg = Number((weightUnits * unitWeightKg).toFixed(4));
        const effectiveExit = currentQty >= weightUnits ? -deltaKg : deltaKg;
        const camDir = effectiveExit < 0 ? 'EXIT' : 'ENTRY';
        weightCurrentKg = Number(Math.max(0, currentWeightKg + effectiveExit).toFixed(4));
        readings = [weightCurrentKg, weightCurrentKg, weightCurrentKg];
        cameraDirection = camDir;
        cameraUnits = cameraUnitsOverride !== null ? Number(cameraUnitsOverride) : Math.max(1, weightUnits - 2);
        cameraConfidence = 0.89;
        break;
      }
      case 'unknown_product': {
        const deltaKg = Number((units * unitWeightKg).toFixed(4));
        weightCurrentKg = Number((currentWeightKg + deltaKg).toFixed(4));
        readings = [weightCurrentKg, weightCurrentKg, weightCurrentKg];
        detectedProductId = null;
        detectedSku = 'SKU-DESCONOCIDO';
        detectedCode = `QR-UNKN-${cycleSeq}`;
        cameraDirection = 'ENTRY';
        cameraUnits = units;
        cameraConfidence = 0.32;
        cameraQuality = 'low_unknown_code';
        break;
      }
      case 'irregular_weight': {
        // Non-integer fractional weight delta + HX711 instability (e.g. 2.37x unit weight)
        const irregularDelta = Number(((units * 0.47 + 0.19) * unitWeightKg).toFixed(4));
        weightCurrentKg = Number((currentWeightKg + irregularDelta).toFixed(4));
        readings = [
          Number((weightCurrentKg - 0.14).toFixed(4)),
          weightCurrentKg,
          Number((weightCurrentKg + 0.16).toFixed(4))
        ];
        calibrationStatus = 'drift_suspected';
        weightConfidence = 0.38;
        weightQuality = 'unstable_noise';
        cameraDirection = 'ENTRY';
        cameraUnits = units;
        cameraConfidence = 0.84;
        break;
      }
      case 'camera_disconnected': {
        const deltaKg = Number((units * unitWeightKg).toFixed(4));
        weightCurrentKg = Number((currentWeightKg + deltaKg).toFixed(4));
        readings = [weightCurrentKg, weightCurrentKg, weightCurrentKg];
        cameraStatus = 'offline';
        cameraDirection = 'UNKNOWN';
        cameraUnits = 0;
        detectedProductId = null;
        detectedSku = null;
        detectedCode = null;
        cameraConfidence = 0;
        cameraQuality = 'offline';
        break;
      }
      case 'sensor_disconnected': {
        weightStatus = 'offline';
        calibrationStatus = 'unavailable';
        weightCurrentKg = currentWeightKg;
        readings = [];
        weightConfidence = 0;
        weightQuality = 'offline';
        cameraDirection = 'NONE';
        cameraUnits = 0;
        cameraConfidence = 0.90;
        break;
      }
      case 'stable_no_change':
      default: {
        // Tiny sub-threshold noise (0.004 kg) -> treated as stable with zero inventory change
        weightCurrentKg = Number((currentWeightKg + 0.004).toFixed(4));
        readings = [currentWeightKg, weightCurrentKg, currentWeightKg];
        cameraDirection = 'NONE';
        cameraUnits = 0;
        weightConfidence = 0.98;
        cameraConfidence = 0.98;
        break;
      }
    }

    const weightEvent = normalizeWeightEvent({
      eventUid: `${corrId}-weight`,
      correlationId: corrId,
      source: SUPPORTED_SOURCES.SIMULATION,
      scenarioCode,
      warehouseId,
      locationId: location?.id || device?.location_id || null,
      deviceId: device?.id || null,
      sensorCode,
      deviceStatus: weightStatus,
      calibrationStatus,
      unitWeightKg,
      weightBeforeKg: currentWeightKg,
      weightCurrentKg,
      readings,
      productId: product?.id || null,
      confidence: weightConfidence,
      qualityLabel: weightQuality,
      capturedAt: now,
      metadata: {
        simulated: true,
        cycleSeq
      }
    });

    const cameraEvent = normalizeCameraEvent({
      eventUid: `${corrId}-camera`,
      correlationId: corrId,
      source: SUPPORTED_SOURCES.SIMULATION,
      scenarioCode,
      warehouseId,
      locationId: location?.id || device?.location_id || null,
      deviceId: device?.id || null,
      sensorCode: cameraCode,
      deviceStatus: cameraStatus,
      productId: detectedProductId,
      detectedSku,
      detectedCode,
      direction: cameraDirection,
      detectedUnits: cameraUnits,
      confidence: cameraConfidence,
      qualityLabel: cameraQuality,
      capturedAt: now,
      metadata: {
        simulated: true,
        cycleSeq
      }
    });

    return {
      source: SUPPORTED_SOURCES.SIMULATION,
      correlationId: corrId,
      scenarioCode,
      weightEvent,
      cameraEvent
    };
  }
}

module.exports = new SimulationHardwareAdapter();
