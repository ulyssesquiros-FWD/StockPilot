const models = require('../../models');

/**
 * WeightSensorService
 * Evaluates raw/simulated weight readings using calibrated sensor parameters or
 * configured product unit weights without silently rounding ambiguous variations.
 */
async function evaluateWeightEvent({ businessId, weightEvent, tolerancePct = 12.0, minThresholdKg = 0.05 }) {
  if (weightEvent.deviceStatus === 'offline') {
    return {
      status: 'offline',
      deviceStatus: 'offline',
      calibrationStatus: 'unavailable',
      weightBeforeKg: weightEvent.weightBeforeKg,
      weightCurrentKg: weightEvent.weightCurrentKg,
      weightDeltaKg: 0,
      unitWeightKg: weightEvent.unitWeightKg,
      estimatedUnits: null,
      exactEstimatedUnits: null,
      weightAmbiguous: false,
      direction: 'NONE',
      stable: false,
      spreadKg: 0,
      confidence: 0,
      qualityLabel: 'offline',
      issueCode: 'SENSOR_DISCONNECTED',
      note: 'Báscula fuera de línea / sin señal recibida.'
    };
  }

  let unitWeightKg = weightEvent.unitWeightKg;
  let calibrationStatus = weightEvent.calibrationStatus || 'calibrated';

  if ((!unitWeightKg || unitWeightKg <= 0) && weightEvent.productId) {
    const product = await models.Product.findOne({
      where: { id: weightEvent.productId, business_id: businessId },
      attributes: ['id', 'unit_weight_kg', 'name', 'sku']
    });
    if (product?.unit_weight_kg && Number(product.unit_weight_kg) > 0) {
      unitWeightKg = Number(product.unit_weight_kg);
      calibrationStatus = calibrationStatus === 'calibrated' ? 'product_weight_ref' : calibrationStatus;
    }
  }

  const nums = (weightEvent.readings || []).map(Number).filter(Number.isFinite);
  const spreadKg = nums.length >= 2 ? Number((Math.max(...nums) - Math.min(...nums)).toFixed(4)) : 0;
  const stable = spreadKg <= 0.04;

  const weightBeforeKg = Number(weightEvent.weightBeforeKg || 0);
  const weightCurrentKg = Number(weightEvent.weightCurrentKg || 0);
  const weightDeltaKg = Number((weightCurrentKg - weightBeforeKg).toFixed(4));
  const absDeltaKg = Math.abs(weightDeltaKg);

  const effectiveThreshold = Math.max(0.02, Number(minThresholdKg || 0.05));
  const direction = absDeltaKg < effectiveThreshold ? 'NONE' : weightDeltaKg > 0 ? 'ENTRY' : 'EXIT';

  if (direction === 'NONE') {
    return {
      status: 'stable_no_change',
      deviceStatus: 'online',
      calibrationStatus,
      weightBeforeKg,
      weightCurrentKg,
      weightDeltaKg,
      unitWeightKg,
      estimatedUnits: 0,
      exactEstimatedUnits: 0,
      weightAmbiguous: false,
      direction: 'NONE',
      stable,
      spreadKg,
      confidence: stable ? Math.max(0.9, weightEvent.confidence) : 0.45,
      qualityLabel: stable ? 'high_stable' : 'noisy_baseline',
      issueCode: null,
      note: 'Peso estable sin cambios significativos de inventario.'
    };
  }

  if (!unitWeightKg || unitWeightKg <= 0) {
    return {
      status: 'ambiguous_no_unit_weight',
      deviceStatus: 'online',
      calibrationStatus: 'uncalibrated',
      weightBeforeKg,
      weightCurrentKg,
      weightDeltaKg,
      unitWeightKg: null,
      estimatedUnits: null,
      exactEstimatedUnits: null,
      weightAmbiguous: true,
      direction,
      stable,
      spreadKg,
      confidence: 0.35,
      qualityLabel: 'uncalibrated',
      issueCode: 'UNCONFIGURED_UNIT_WEIGHT',
      note: 'Variación de peso detectada, pero el producto o báscula no tiene peso unitario configurado.'
    };
  }

  const exactUnits = Number((absDeltaKg / Number(unitWeightKg)).toFixed(3));
  const roundedUnits = Math.round(exactUnits);
  const fractionalRemainder = Math.abs(exactUnits - roundedUnits);
  const relativeDeviationPct = roundedUnits > 0
    ? (fractionalRemainder / roundedUnits) * 100
    : 100;

  // Never silently round ambiguous fractional variations (e.g. > tolerance% or > 0.25 units off)
  const weightAmbiguous =
    calibrationStatus === 'drift_suspected' ||
    calibrationStatus === 'uncalibrated' ||
    !stable ||
    roundedUnits <= 0 ||
    relativeDeviationPct > Number(tolerancePct || 12) ||
    fractionalRemainder > 0.25;

  const estimatedUnits = weightAmbiguous ? exactUnits : roundedUnits;

  let confidence = weightEvent.confidence ?? 0.94;
  let qualityLabel = weightEvent.qualityLabel || 'high';
  let issueCode = null;
  let note = `Cambio de ${weightDeltaKg >= 0 ? '+' : ''}${weightDeltaKg} kg (${estimatedUnits} uds est.).`;

  if (calibrationStatus === 'drift_suspected') {
    confidence = Math.min(confidence, 0.38);
    qualityLabel = 'calibration_drift';
    issueCode = 'CALIBRATION_LOST';
    note = `Pérdida de calibración / lectura irregular (${exactUnits} uds sin redondear; dispersión ${spreadKg} kg).`;
  } else if (!stable) {
    confidence = Math.min(confidence, 0.42);
    qualityLabel = 'unstable_signal';
    issueCode = 'IRREGULAR_WEIGHT_SIGNAL';
    note = `Lectura de celda HX711 inestable (dispersión ${spreadKg} kg; ${exactUnits} uds sin redondear).`;
  } else if (weightAmbiguous) {
    confidence = Math.min(confidence, 0.55);
    qualityLabel = 'ambiguous_fraction';
    issueCode = 'AMBIGUOUS_WEIGHT_FRACTION';
    note = `Variación ambigua (${weightDeltaKg} kg = ${exactUnits} uds) supera la tolerancia sin redondeo automático.`;
  }

  return {
    status: issueCode ? 'requires_review' : 'measured',
    deviceStatus: 'online',
    calibrationStatus,
    weightBeforeKg,
    weightCurrentKg,
    weightDeltaKg,
    unitWeightKg: Number(unitWeightKg),
    estimatedUnits: Number(estimatedUnits),
    exactEstimatedUnits: exactUnits,
    weightAmbiguous,
    direction,
    stable,
    spreadKg,
    confidence: Number(Number(confidence).toFixed(4)),
    qualityLabel,
    issueCode,
    note
  };
}

module.exports = {
  evaluateWeightEvent
};
