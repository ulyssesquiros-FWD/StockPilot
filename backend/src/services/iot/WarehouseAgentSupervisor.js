const models = require('../../models');

/**
 * WarehouseAgentSupervisor
 * Coordinates StockPilot's specialized agent identities deterministically:
 *  - AG-07 (Agente de Monitoreo IoT): organizes scale & camera telemetry
 *  - AG-01 (Agente de Conciliación): validates delta weight vs camera count vs registered balance
 *  - AG-06 (Agente de Anomalías): detects unknown SKUs, weight drift, offline sensors, or discrepancies
 *  - ORCH  (Agente Coordinador): synthesizes final deterministic classification & recommendation
 *
 * Deterministic backend rules always remain authoritative; no AI tokens are consumed during
 * routine cycles.
 */
async function runCoordinatedInspection({
  businessId,
  warehouseId,
  sessionId = null,
  correlationId,
  weightEval,
  cameraEval,
  expectedBalanceQty = 0,
  enabledAgents = { monitoring: true, reconciliation: true, anomalies: true, coordinator: true }
}) {
  const startedAt = Date.now();
  const inspections = [];

  const isNoChange = weightEval.direction === 'NONE' &&
    cameraEval.direction === 'NONE' &&
    weightEval.deviceStatus === 'online' &&
    cameraEval.deviceStatus === 'online';

  if (isNoChange) {
    return {
      skipped: true,
      validationStatus: 'verified',
      agentConclusion: 'correcta',
      confidence: Number(Math.min(weightEval.confidence, cameraEval.confidence).toFixed(4)),
      summary: 'Sin cambios en báscula ni tránsito en cámara; no se requirió inspección adicional de agentes.',
      recommendation: 'Continuar monitoreo automático normal.',
      inspections: []
    };
  }

  // 1. Monitoring Agent (AG-07)
  if (enabledAgents.monitoring !== false) {
    const t0 = Date.now();
    const hasOffline = weightEval.deviceStatus === 'offline' || cameraEval.deviceStatus === 'offline';
    const monClassification = hasOffline ? 'error_dispositivo' : 'requiere_verificacion';
    const finalMonClass = !hasOffline && weightEval.stable && !cameraEval.unknownProduct ? 'correcta' : monClassification;

    inspections.push({
      agent_code: 'AG-07',
      agent_role: 'Agente de Monitoreo IoT',
      classification: finalMonClass,
      confidence: Number(((Number(weightEval.confidence || 0) + Number(cameraEval.confidence || 0)) / 2).toFixed(4)),
      evidence_json: JSON.stringify({
        weightStatus: weightEval.status,
        weightDeltaKg: weightEval.weightDeltaKg,
        weightEstimatedUnits: weightEval.estimatedUnits,
        cameraStatus: cameraEval.status,
        cameraUnits: cameraEval.detectedUnits,
        cameraDirection: cameraEval.direction,
        detectedSku: cameraEval.detectedSku
      }),
      recommendation: hasOffline
        ? `Restablecer enlace con ${weightEval.deviceStatus === 'offline' ? 'báscula HX711' : 'cámara de zona'}.`
        : 'Telemetría organizada y enviada a conciliación.',
      used_ai_provider: false,
      execution_ms: Math.max(1, Date.now() - t0),
      status: 'completed'
    });
  }

  // 2. Reconciliation Agent (AG-01)
  let recMatch = true;
  let recReason = 'Peso, cámara e inventario simulado coinciden exactamente.';
  let inferredType = weightEval.direction !== 'NONE' ? weightEval.direction : (cameraEval.direction !== 'NONE' ? cameraEval.direction : 'ERROR');
  let inferredQty = 0;

  if (weightEval.deviceStatus === 'offline' || cameraEval.deviceStatus === 'offline') {
    recMatch = false;
    recReason = weightEval.deviceStatus === 'offline'
      ? 'Báscula desconectada; imposible conciliar masa del movimiento.'
      : `Cámara desconectada; báscula estimó ${weightEval.estimatedUnits ?? 0} uds sin confirmación visual.`;
  } else if (cameraEval.unknownProduct) {
    recMatch = false;
    recReason = `Producto desconocido (${cameraEval.detectedCode || 'sin código'}) frente a variación de peso ${weightEval.weightDeltaKg} kg.`;
  } else if (weightEval.weightAmbiguous || !weightEval.stable || weightEval.issueCode) {
    recMatch = false;
    recReason = weightEval.note;
  } else if (
    weightEval.direction !== 'NONE' &&
    cameraEval.direction !== 'NONE' &&
    weightEval.direction !== cameraEval.direction
  ) {
    recMatch = false;
    recReason = `Conflicto de dirección: báscula indica ${weightEval.direction} y cámara reporta ${cameraEval.direction}.`;
  } else if (
    weightEval.direction !== 'NONE' &&
    cameraEval.direction !== 'NONE' &&
    Math.round(Number(weightEval.estimatedUnits || 0)) !== Math.round(Number(cameraEval.detectedUnits || 0))
  ) {
    recMatch = false;
    recReason = `Discrepancia cuantitativa: báscula estima ${weightEval.estimatedUnits} uds vs cámara detecta ${cameraEval.detectedUnits} uds.`;
  } else if (weightEval.direction === 'EXIT' && Number(weightEval.estimatedUnits || 0) > Number(expectedBalanceQty || 0)) {
    recMatch = false;
    recReason = `Salida detectada (${weightEval.estimatedUnits} uds) excede saldo simulado disponible (${expectedBalanceQty} uds).`;
  } else {
    inferredQty = Math.round(Number(weightEval.estimatedUnits || cameraEval.detectedUnits || 0));
    recMatch = inferredQty > 0;
  }

  if (enabledAgents.reconciliation !== false) {
    const t0 = Date.now();
    inspections.push({
      agent_code: 'AG-01',
      agent_role: 'Agente de Conciliación',
      classification: recMatch ? 'correcta' : 'inconsistencia_detectada',
      confidence: recMatch ? 0.96 : 0.45,
      evidence_json: JSON.stringify({
        direction: inferredType,
        weightEstimatedUnits: weightEval.estimatedUnits,
        cameraEstimatedUnits: cameraEval.detectedUnits,
        expectedBalanceQty,
        matched: recMatch
      }),
      recommendation: recMatch
        ? `Confirmar ${inferredType === 'ENTRY' ? 'entrada' : 'salida'} simulada de ${inferredQty} unidades.`
        : recReason,
      used_ai_provider: false,
      execution_ms: Math.max(1, Date.now() - t0),
      status: 'completed'
    });
  }

  // 3. Anomaly Detection Agent (AG-06)
  const anomalies = [];
  if (weightEval.deviceStatus === 'offline') anomalies.push('SENSOR_DISCONNECTED');
  if (cameraEval.deviceStatus === 'offline') anomalies.push('CAMERA_DISCONNECTED');
  if (cameraEval.unknownProduct) anomalies.push('UNKNOWN_PRODUCT');
  if (weightEval.weightAmbiguous || !weightEval.stable) anomalies.push(weightEval.issueCode || 'IRREGULAR_WEIGHT');
  if (!recMatch && !anomalies.length) anomalies.push('WEIGHT_CAMERA_DISCREPANCY');

  if (enabledAgents.anomalies !== false) {
    const t0 = Date.now();
    inspections.push({
      agent_code: 'AG-06',
      agent_role: 'Agente de Anomalías',
      classification: anomalies.length === 0
        ? 'correcta'
        : anomalies.some(a => a.includes('DISCONNECTED'))
          ? 'error_dispositivo'
          : 'inconsistencia_detectada',
      confidence: anomalies.length === 0 ? 0.97 : 0.88,
      evidence_json: JSON.stringify({ anomalies, spreadKg: weightEval.spreadKg, calibrationStatus: weightEval.calibrationStatus }),
      recommendation: anomalies.length === 0
        ? 'Sin anomalías físicas ni discrepancias en el evento.'
        : `Atender incidencia(s): ${anomalies.join(', ')} antes de confirmar ajuste real.`,
      used_ai_provider: false,
      execution_ms: Math.max(1, Date.now() - t0),
      status: 'completed'
    });
  }

  // 4. Coordinator Agent (ORCH)
  let validationStatus = 'verified';
  let agentConclusion = 'correcta';
  let coordinatorRec = `Movimiento verificado en modo simulación (${inferredType} de ${inferredQty} uds).`;

  if (weightEval.deviceStatus === 'offline' || cameraEval.deviceStatus === 'offline') {
    validationStatus = 'device_error';
    agentConclusion = 'error_dispositivo';
    coordinatorRec = weightEval.deviceStatus === 'offline'
      ? 'Revisar alimentación y enlace del módulo ESP32 + HX711.'
      : 'Verificar conexión de la cámara de la zona antes de reanudar conciliación automática.';
  } else if (weightEval.calibrationStatus === 'uncalibrated' && weightEval.unitWeightKg === null) {
    validationStatus = 'undetermined';
    agentConclusion = 'no_determinado';
    coordinatorRec = 'Configurar peso unitario del producto o calibrar celda HX711 para determinar unidades.';
  } else if (cameraEval.unknownProduct || anomalies.includes('WEIGHT_CAMERA_DISCREPANCY')) {
    validationStatus = 'discrepancy';
    agentConclusion = 'inconsistencia_detectada';
    coordinatorRec = recReason;
  } else if (weightEval.weightAmbiguous || !weightEval.stable || !recMatch) {
    validationStatus = 'requires_review';
    agentConclusion = 'requiere_verificacion';
    coordinatorRec = recReason;
  }

  const finalConfidence = Number(
    (
      agentConclusion === 'correcta'
        ? Math.min(0.99, Math.max(0.85, (weightEval.confidence + cameraEval.confidence) / 2))
        : Math.max(0.1, Math.min(0.65, (weightEval.confidence + cameraEval.confidence) / 2))
    ).toFixed(4)
  );

  if (enabledAgents.coordinator !== false) {
    inspections.push({
      agent_code: 'ORCH',
      agent_role: 'Agente Coordinador',
      classification: agentConclusion,
      confidence: finalConfidence,
      evidence_json: JSON.stringify({
        anomalies,
        validationStatus,
        matched: recMatch,
        inferredType,
        inferredQty
      }),
      recommendation: coordinatorRec,
      used_ai_provider: false,
      execution_ms: Math.max(1, Date.now() - startedAt),
      status: 'completed'
    });
  }

  return {
    skipped: false,
    validationStatus,
    agentConclusion,
    confidence: finalConfidence,
    inferredType,
    inferredQty,
    summary: recReason,
    recommendation: coordinatorRec,
    anomalies,
    inspections: inspections.map(item => ({
      business_id: businessId,
      warehouse_id: warehouseId,
      session_id: sessionId,
      correlation_id: correlationId,
      ...item,
      inspected_at: new Date()
    }))
  };
}

async function persistAgentInspections(inspections = [], movementId = null, transaction = null) {
  if (!Array.isArray(inspections) || inspections.length === 0) return [];
  const rows = inspections.map(i => ({ ...i, movement_id: movementId }));
  return await models.WarehouseAgentInspection.bulkCreate(rows, { transaction });
}

module.exports = {
  runCoordinatedInspection,
  persistAgentInspections
};
