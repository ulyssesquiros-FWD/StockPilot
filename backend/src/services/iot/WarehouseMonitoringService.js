const { Op } = require('sequelize');
const models = require('../../models');
const AppError = require('../../utils/AppError');
const { recordAudit } = require('../auditService');
const logger = require('../../utils/logger');
const { withTransactionRetry } = require('../../utils/withTransactionRetry');
const simulationAdapter = require('./hardware/SimulationHardwareAdapter');
const esp32Adapter = require('./hardware/ESP32HardwareAdapter');
const { evaluateWeightEvent } = require('./WeightSensorService');
const { evaluateCameraEvent } = require('./CameraDetectionService');
const { runCoordinatedInspection, persistAgentInspections } = require('./WarehouseAgentSupervisor');
const {
  createImmediateCriticalAlert,
  dispatchPeriodicChangeSummary,
  listNotificationBatches,
  markBatchRead
} = require('./WarehouseNotificationService');
const { publishWarehouseEvent } = require('./warehouseEvents');

const DEFAULT_ENABLED_AGENTS = Object.freeze({
  monitoring: true,
  reconciliation: true,
  anomalies: true,
  coordinator: true
});

// Active scheduler timers keyed by `${businessId}:${warehouseId}`
const cycleTimers = new Map();
const notificationTimers = new Map();
const inFlightCycles = new Set();

function schedulerKey(businessId, warehouseId) {
  return `${Number(businessId)}:${Number(warehouseId)}`;
}

function clearWarehouseTimers(businessId, warehouseId) {
  const key = schedulerKey(businessId, warehouseId);
  if (cycleTimers.has(key)) {
    clearInterval(cycleTimers.get(key));
    cycleTimers.delete(key);
  }
  if (notificationTimers.has(key)) {
    clearInterval(notificationTimers.get(key));
    notificationTimers.delete(key);
  }
}

function stopAllSchedulers() {
  for (const timer of cycleTimers.values()) clearInterval(timer);
  for (const timer of notificationTimers.values()) clearInterval(timer);
  cycleTimers.clear();
  notificationTimers.clear();
}

function ensureSchedulersStarted(businessId, warehouseId, monitoringIntervalSec, notificationIntervalMin) {
  if (process.env.NODE_ENV === 'test' && process.env.ENABLE_WH_SCHEDULERS_IN_TEST !== 'true') {
    return;
  }

  clearWarehouseTimers(businessId, warehouseId);
  const key = schedulerKey(businessId, warehouseId);
  const cycleMs = Math.max(5, Number(monitoringIntervalSec || 15)) * 1000;
  const notifMs = Math.max(1, Number(notificationIntervalMin || 5)) * 60 * 1000;

  const cTimer = setInterval(() => {
    executeMonitoringCycle(businessId, warehouseId, { scheduled: true }).catch((err) => {
      logger.warn('Warehouse monitoring scheduled cycle failed', {
        businessId,
        warehouseId,
        error: err.message
      });
    });
  }, cycleMs);
  if (typeof cTimer.unref === 'function') cTimer.unref();
  cycleTimers.set(key, cTimer);

  const nTimer = setInterval(() => {
    dispatchPeriodicChangeSummary({ businessId, warehouseId }).catch((err) => {
      logger.warn('Warehouse periodic notification check failed', {
        businessId,
        warehouseId,
        error: err.message
      });
    });
  }, notifMs);
  if (typeof nTimer.unref === 'function') nTimer.unref();
  notificationTimers.set(key, nTimer);
}

function safeParseJson(raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function resolveWarehouseSubtreeLocationIds(businessId, warehouseId) {
  const allLocs = await models.Location.findAll({
    where: { business_id: businessId },
    order: [['id', 'ASC']]
  });
  const target = allLocs.find(l => Number(l.id) === Number(warehouseId));
  if (!target) return { warehouse: null, subtreeIds: [], locations: [] };

  const subtreeIds = new Set([Number(target.id)]);
  let added = true;
  while (added) {
    added = false;
    for (const loc of allLocs) {
      if (loc.parent_id && subtreeIds.has(Number(loc.parent_id)) && !subtreeIds.has(Number(loc.id))) {
        subtreeIds.add(Number(loc.id));
        added = true;
      }
    }
  }

  const subtreeLocations = allLocs.filter(l => subtreeIds.has(Number(l.id)));
  return {
    warehouse: target,
    subtreeIds: Array.from(subtreeIds),
    locations: subtreeLocations
  };
}

async function ensureWarehouseConfigAndBaseline(businessId, warehouseId) {
  const { warehouse, subtreeIds, locations } = await resolveWarehouseSubtreeLocationIds(businessId, warehouseId);
  if (!warehouse) {
    throw AppError.notFound('Bodega no encontrada en esta empresa.');
  }

  let [config] = await models.WarehouseMonitoringConfig.findOrCreate({
    where: { business_id: businessId, warehouse_id: warehouse.id },
    defaults: {
      business_id: businessId,
      warehouse_id: warehouse.id,
      is_active: false,
      is_paused: false,
      operating_mode: 'simulation',
      monitoring_interval_sec: 15,
      notification_interval_min: 5,
      weight_tolerance_pct: 12.0,
      enabled_agents_json: JSON.stringify(DEFAULT_ENABLED_AGENTS),
      sensors_config_json: JSON.stringify([]),
      cameras_config_json: JSON.stringify([]),
      email_notifications_enabled: false
    }
  });

  // Seed simulated balances ONLY if not already initialized for a location+product pair in this warehouse
  const realBalances = await models.InventoryBalance.findAll({
    where: {
      business_id: businessId,
      location_id: { [Op.in]: subtreeIds }
    },
    include: [{ model: models.Product, as: 'product', attributes: ['id', 'sku', 'name', 'unit_weight_kg'] }]
  });

  for (const rb of realBalances) {
    const qty = Number(rb.quantity || 0);
    const unitW = Number(rb.product?.unit_weight_kg || 0.5);
    await models.WarehouseSimulatedBalance.findOrCreate({
      where: {
        business_id: businessId,
        warehouse_id: warehouse.id,
        location_id: rb.location_id,
        product_id: rb.product_id
      },
      defaults: {
        business_id: businessId,
        warehouse_id: warehouse.id,
        location_id: rb.location_id,
        product_id: rb.product_id,
        baseline_quantity: qty,
        simulated_quantity: qty,
        last_weight_kg: Number((qty * unitW).toFixed(4)),
        source: 'simulation'
      }
    });
  }

  return { warehouse, subtreeIds, locations, config };
}

async function listWarehouses(businessId) {
  const allLocations = await models.Location.findAll({
    where: { business_id: businessId },
    order: [['id', 'ASC']]
  });
  let warehouses = allLocations.filter(l => l.location_type === 'warehouse');
  if (warehouses.length === 0) {
    warehouses = allLocations.filter(l => !l.parent_id);
  }
  if (warehouses.length === 0) {
    warehouses = allLocations.slice(0, 1);
  }

  const configs = await models.WarehouseMonitoringConfig.findAll({
    where: { business_id: businessId }
  });
  const cfgByWh = new Map(configs.map(c => [Number(c.warehouse_id), c]));

  const results = [];
  for (const wh of warehouses) {
    const cfg = cfgByWh.get(Number(wh.id));
    const [movCount, discCount] = await Promise.all([
      models.WarehouseSimulatedMovement.count({ where: { business_id: businessId, warehouse_id: wh.id } }),
      models.WarehouseSimulatedMovement.count({
        where: {
          business_id: businessId,
          warehouse_id: wh.id,
          validation_status: { [Op.in]: ['discrepancy', 'requires_review', 'device_error', 'undetermined'] }
        }
      })
    ]);
    results.push({
      id: wh.id,
      code: wh.code,
      name: wh.name,
      locationType: wh.location_type,
      status: wh.status,
      isActive: Boolean(cfg?.is_active),
      isPaused: Boolean(cfg?.is_paused),
      operatingMode: cfg?.operating_mode || 'simulation',
      monitoringIntervalSec: Number(cfg?.monitoring_interval_sec || 15),
      notificationIntervalMin: Number(cfg?.notification_interval_min || 5),
      lastCycleAt: cfg?.last_cycle_at || null,
      movementsCount: movCount,
      discrepanciesCount: discCount
    });
  }
  return results;
}

async function pickSimulationTargetContext(businessId, warehouseId, subtreeIds, requestedProductId = null, requestedLocationId = null) {
  const [devices, simBalances, products] = await Promise.all([
    models.IotDevice.findAll({
      where: { business_id: businessId, location_id: { [Op.in]: subtreeIds } },
      include: [
        { model: models.Location, as: 'location' },
        { model: models.Product, as: 'product' },
        { model: models.SensorCalibration, as: 'calibrations', where: { active: true }, required: false }
      ],
      order: [['id', 'ASC']]
    }),
    models.WarehouseSimulatedBalance.findAll({
      where: { business_id: businessId, warehouse_id: warehouseId },
      include: [
        { model: models.Location, as: 'location' },
        { model: models.Product, as: 'product' }
      ],
      order: [['id', 'ASC']]
    }),
    models.Product.findAll({
      where: { business_id: businessId, active: true },
      order: [['id', 'ASC']],
      limit: 20
    })
  ]);

  let product = null;
  if (requestedProductId) {
    product = products.find(p => Number(p.id) === Number(requestedProductId)) ||
      await models.Product.findOne({ where: { id: requestedProductId, business_id: businessId, active: true } });
    if (!product) {
      throw AppError.notFound('Producto seleccionado no encontrado en esta empresa.');
    }
  } else {
    product = devices.find(d => d.product)?.product || simBalances.find(b => b.product)?.product || products[0] || null;
  }

  let location = null;
  if (requestedLocationId) {
    location = await models.Location.findOne({
      where: { id: requestedLocationId, business_id: businessId }
    });
    if (!location) throw AppError.notFound('Ubicación no encontrada en esta empresa.');
  }

  const device = devices.find(d => product && Number(d.product_id) === Number(product.id)) || devices[0] || null;
  if (!location) {
    location = device?.location || simBalances.find(b => product && Number(b.product_id) === Number(product.id))?.location ||
      await models.Location.findByPk(warehouseId);
  }

  let simBalance = null;
  if (product && location) {
    const unitW = Number(device?.calibrations?.[0]?.unit_weight_kg || product.unit_weight_kg || 0.5);
    const realBal = await models.InventoryBalance.findOne({
      where: { business_id: businessId, product_id: product.id, location_id: location.id }
    });
    const baseQty = Number(realBal?.quantity || 0);
    [simBalance] = await models.WarehouseSimulatedBalance.findOrCreate({
      where: {
        business_id: businessId,
        warehouse_id: warehouseId,
        location_id: location.id,
        product_id: product.id
      },
      defaults: {
        business_id: businessId,
        warehouse_id: warehouseId,
        location_id: location.id,
        product_id: product.id,
        baseline_quantity: baseQty,
        simulated_quantity: baseQty,
        last_weight_kg: Number((baseQty * unitW).toFixed(4)),
        source: 'simulation'
      }
    });
  }

  return {
    product,
    location,
    device,
    calibration: device?.calibrations?.[0] || null,
    simBalance
  };
}

function chooseAutoCycleScenario(cycleSeq) {
  // Reproducible realistic presentation mix: predominantly stable/entries/exits with periodic verification or discrepancy
  const mod = cycleSeq % 6;
  if (mod === 1) return 'verified_entry';
  if (mod === 3) return 'verified_exit';
  if (mod === 5) return 'normal_entry';
  return 'stable_no_change';
}

async function activateMonitoring(businessId, warehouseId, actorUser, payload = {}) {
  const { warehouse, config } = await ensureWarehouseConfigAndBaseline(businessId, warehouseId);
  if (config.operating_mode === 'physical') {
    throw AppError.badRequest(
      esp32Adapter.getAdapterStatus().message,
      null,
      'PHYSICAL_HARDWARE_UNAVAILABLE'
    );
  }

  if (config.is_active && !config.is_paused && config.active_session_id) {
    ensureSchedulersStarted(businessId, warehouse.id, config.monitoring_interval_sec, config.notification_interval_min);
    return await getWarehouseDashboard(businessId, warehouse.id);
  }

  const now = new Date();
  const nextCycleAt = new Date(now.getTime() + Number(config.monitoring_interval_sec || 15) * 1000);
  const nextNotifAt = new Date(now.getTime() + Number(config.notification_interval_min || 5) * 60 * 1000);

  const session = await models.sequelize.transaction(async (transaction) => {
    const createdSession = await models.WarehouseMonitoringSession.create(
      {
        business_id: businessId,
        warehouse_id: warehouse.id,
        operating_mode: 'simulation',
        status: 'active',
        started_by: actorUser.id,
        started_at: now
      },
      { transaction }
    );

    await config.update(
      {
        is_active: true,
        is_paused: false,
        activated_at: now,
        activated_by: actorUser.id,
        active_session_id: createdSession.id,
        next_cycle_at: nextCycleAt,
        next_notification_at: nextNotifAt
      },
      { transaction }
    );

    await recordAudit({
      businessId,
      userId: actorUser.id,
      action: 'ACTIVATE_WAREHOUSE_MONITORING',
      entityType: 'warehouse_monitoring',
      entityId: warehouse.id,
      afterData: {
        warehouseCode: warehouse.code,
        operatingMode: 'simulation',
        sessionId: createdSession.id,
        notes: payload.reason || 'Activación manual de vigilancia inteligente'
      },
      transaction
    });

    return createdSession;
  });

  ensureSchedulersStarted(businessId, warehouse.id, config.monitoring_interval_sec, config.notification_interval_min);

  publishWarehouseEvent(businessId, 'warehouse_status', {
    warehouseId: warehouse.id,
    isActive: true,
    isPaused: false,
    operatingMode: 'simulation',
    sessionId: session.id
  });

  return await getWarehouseDashboard(businessId, warehouse.id);
}

async function deactivateMonitoring(businessId, warehouseId, actorUser, payload = {}) {
  const { warehouse, config } = await ensureWarehouseConfigAndBaseline(businessId, warehouseId);
  clearWarehouseTimers(businessId, warehouse.id);

  const now = new Date();
  await models.sequelize.transaction(async (transaction) => {
    if (config.active_session_id) {
      const session = await models.WarehouseMonitoringSession.findOne({
        where: { id: config.active_session_id, business_id: businessId },
        transaction
      });
      if (session && !session.stopped_at) {
        const durationSec = Math.max(0, Math.round((now.getTime() - new Date(session.started_at).getTime()) / 1000));
        await session.update(
          {
            status: 'stopped',
            stopped_by: actorUser.id,
            stopped_at: now,
            duration_seconds: durationSec,
            stop_reason: payload.reason || 'Desactivación manual desde panel'
          },
          { transaction }
        );
      }
    }

    await config.update(
      {
        is_active: false,
        is_paused: false,
        next_cycle_at: null,
        next_notification_at: null,
        active_session_id: null
      },
      { transaction }
    );

    await recordAudit({
      businessId,
      userId: actorUser.id,
      action: 'DEACTIVATE_WAREHOUSE_MONITORING',
      entityType: 'warehouse_monitoring',
      entityId: warehouse.id,
      afterData: {
        warehouseCode: warehouse.code,
        reason: payload.reason || 'Desactivación controlada'
      },
      transaction
    });
  });

  publishWarehouseEvent(businessId, 'warehouse_status', {
    warehouseId: warehouse.id,
    isActive: false,
    isPaused: false,
    operatingMode: config.operating_mode
  });

  return await getWarehouseDashboard(businessId, warehouse.id);
}

async function pauseOrResumeMonitoring(businessId, warehouseId, actorUser, pause = true) {
  const { warehouse, config } = await ensureWarehouseConfigAndBaseline(businessId, warehouseId);
  if (!config.is_active) {
    throw AppError.conflict('No se puede pausar o reanudar porque la vigilancia está desactivada.', null, 'MONITORING_INACTIVE');
  }

  await models.sequelize.transaction(async (transaction) => {
    await config.update(
      {
        is_paused: Boolean(pause),
        next_cycle_at: pause ? null : new Date(Date.now() + Number(config.monitoring_interval_sec || 15) * 1000)
      },
      { transaction }
    );
    if (config.active_session_id) {
      await models.WarehouseMonitoringSession.update(
        { status: pause ? 'paused' : 'active' },
        { where: { id: config.active_session_id, business_id: businessId }, transaction }
      );
    }
    await recordAudit({
      businessId,
      userId: actorUser.id,
      action: pause ? 'PAUSE_WAREHOUSE_MONITORING' : 'RESUME_WAREHOUSE_MONITORING',
      entityType: 'warehouse_monitoring',
      entityId: warehouse.id,
      afterData: { paused: Boolean(pause) },
      transaction
    });
  });

  if (pause) {
    clearWarehouseTimers(businessId, warehouse.id);
  } else {
    ensureSchedulersStarted(businessId, warehouse.id, config.monitoring_interval_sec, config.notification_interval_min);
  }

  publishWarehouseEvent(businessId, 'warehouse_status', {
    warehouseId: warehouse.id,
    isActive: true,
    isPaused: Boolean(pause)
  });

  return await getWarehouseDashboard(businessId, warehouse.id);
}

async function updateConfig(businessId, warehouseId, actorUser, payload = {}) {
  const { warehouse, config } = await ensureWarehouseConfigAndBaseline(businessId, warehouseId);

  if (payload.operatingMode === 'physical') {
    throw AppError.badRequest(
      'El modo físico ESP32 permanece deshabilitado hasta conectar y verificar hardware real.',
      null,
      'PHYSICAL_HARDWARE_UNAVAILABLE'
    );
  }

  const prevAgents = safeParseJson(config.enabled_agents_json, DEFAULT_ENABLED_AGENTS);
  const nextAgents = payload.enabledAgents ? { ...prevAgents, ...payload.enabledAgents } : prevAgents;

  await config.update({
    operating_mode: 'simulation',
    monitoring_interval_sec: payload.monitoringIntervalSec !== undefined
      ? Math.max(5, Math.min(3600, Number(payload.monitoringIntervalSec)))
      : config.monitoring_interval_sec,
    notification_interval_min: payload.notificationIntervalMin !== undefined
      ? Math.max(1, Math.min(1440, Number(payload.notificationIntervalMin)))
      : config.notification_interval_min,
    weight_tolerance_pct: payload.weightTolerancePct !== undefined
      ? Math.max(1, Math.min(50, Number(payload.weightTolerancePct)))
      : config.weight_tolerance_pct,
    email_notifications_enabled: payload.emailNotificationsEnabled !== undefined
      ? Boolean(payload.emailNotificationsEnabled)
      : config.email_notifications_enabled,
    enabled_agents_json: JSON.stringify(nextAgents),
    ...(payload.sensorsConfig !== undefined ? { sensors_config_json: JSON.stringify(payload.sensorsConfig) } : {}),
    ...(payload.camerasConfig !== undefined ? { cameras_config_json: JSON.stringify(payload.camerasConfig) } : {})
  });

  await recordAudit({
    businessId,
    userId: actorUser.id,
    action: 'UPDATE_WAREHOUSE_MONITORING_CONFIG',
    entityType: 'warehouse_monitoring',
    entityId: warehouse.id,
    afterData: {
      monitoringIntervalSec: config.monitoring_interval_sec,
      notificationIntervalMin: config.notification_interval_min,
      weightTolerancePct: Number(config.weight_tolerance_pct)
    }
  });

  if (config.is_active && !config.is_paused) {
    ensureSchedulersStarted(businessId, warehouse.id, config.monitoring_interval_sec, config.notification_interval_min);
  }

  return await getWarehouseDashboard(businessId, warehouse.id);
}

async function processTelemetryPair({
  businessId,
  warehouse,
  config,
  sessionId,
  rawAdapterPacket,
  targetContext
}) {
  const correlationId = rawAdapterPacket.correlationId;

  // Prevent duplicate movement creation on replayed correlationId
  const existingMov = await models.WarehouseSimulatedMovement.findOne({
    where: { business_id: businessId, correlation_id: correlationId },
    include: [{ model: models.Product, as: 'product', attributes: ['id', 'sku', 'name'] }]
  });
  if (existingMov) {
    return {
      duplicatePrevented: true,
      stockModified: false,
      movement: existingMov,
      inspections: [],
      alertsCreated: 0
    };
  }

  const weightEval = await evaluateWeightEvent({
    businessId,
    weightEvent: rawAdapterPacket.weightEvent,
    tolerancePct: Number(config.weight_tolerance_pct || 12),
    minThresholdKg: Number(targetContext?.calibration?.min_change_threshold_kg || 0.05)
  });

  const cameraEval = await evaluateCameraEvent({
    businessId,
    cameraEvent: rawAdapterPacket.cameraEvent
  });

  const resolvedProductId = cameraEval.productId || weightEval.productId || targetContext?.product?.id || null;
  const resolvedLocationId = rawAdapterPacket.weightEvent.locationId || targetContext?.location?.id || warehouse.id;

  let simBal = targetContext?.simBalance || null;
  if (!simBal && resolvedProductId && resolvedLocationId) {
    simBal = await models.WarehouseSimulatedBalance.findOne({
      where: {
        business_id: businessId,
        warehouse_id: warehouse.id,
        location_id: resolvedLocationId,
        product_id: resolvedProductId
      }
    });
  }
  const expectedBalanceQty = Number(simBal?.simulated_quantity ?? 0);

  const enabledAgents = safeParseJson(config.enabled_agents_json, DEFAULT_ENABLED_AGENTS);
  const agentEval = await runCoordinatedInspection({
    businessId,
    warehouseId: warehouse.id,
    sessionId,
    correlationId,
    weightEval,
    cameraEval,
    expectedBalanceQty,
    enabledAgents
  });

  const isMysql = models.sequelize.getDialect() === 'mysql';
  let result;

  try {
    result = await withTransactionRetry(async (transaction) => {
      const lockOpt = isMysql ? { lock: transaction.LOCK.UPDATE } : {};

      // Double-check correlation inside transaction
      const racedMov = await models.WarehouseSimulatedMovement.findOne({
        where: { business_id: businessId, correlation_id: correlationId },
        transaction
      });
      if (racedMov) {
        return { duplicatePrevented: true, stockModified: false, movement: racedMov, inspections: [], alertsCreated: 0 };
      }

      const weightReading = await models.WarehouseSensorReading.create(
        {
          business_id: businessId,
          warehouse_id: warehouse.id,
          session_id: sessionId,
          location_id: resolvedLocationId,
          device_id: rawAdapterPacket.weightEvent.deviceId,
          product_id: weightEval.productId || resolvedProductId,
          event_uid: rawAdapterPacket.weightEvent.eventUid,
          correlation_id: correlationId,
          reading_type: 'weight',
          source: rawAdapterPacket.source,
          scenario_code: rawAdapterPacket.scenarioCode,
          sensor_code: rawAdapterPacket.weightEvent.sensorCode,
          device_status: weightEval.deviceStatus,
          weight_before_kg: weightEval.weightBeforeKg,
          weight_current_kg: weightEval.weightCurrentKg,
          weight_delta_kg: weightEval.weightDeltaKg,
          unit_weight_kg: weightEval.unitWeightKg,
          estimated_units: weightEval.estimatedUnits,
          weight_ambiguous: weightEval.weightAmbiguous,
          calibration_status: weightEval.calibrationStatus,
          confidence: weightEval.confidence,
          quality_label: weightEval.qualityLabel,
          payload_json: JSON.stringify({
            spreadKg: weightEval.spreadKg,
            note: weightEval.note,
            issueCode: weightEval.issueCode
          }),
          captured_at: rawAdapterPacket.weightEvent.capturedAt
        },
        { transaction }
      );

      const cameraReading = await models.WarehouseSensorReading.create(
        {
          business_id: businessId,
          warehouse_id: warehouse.id,
          session_id: sessionId,
          location_id: resolvedLocationId,
          device_id: rawAdapterPacket.cameraEvent.deviceId,
          product_id: cameraEval.productId,
          event_uid: rawAdapterPacket.cameraEvent.eventUid,
          correlation_id: correlationId,
          reading_type: 'camera',
          source: rawAdapterPacket.source,
          scenario_code: rawAdapterPacket.scenarioCode,
          sensor_code: rawAdapterPacket.cameraEvent.sensorCode,
          device_status: cameraEval.deviceStatus,
          detected_sku: cameraEval.detectedSku,
          detected_code: cameraEval.detectedCode,
          camera_direction: cameraEval.direction,
          camera_units: cameraEval.detectedUnits,
          calibration_status: cameraEval.deviceStatus === 'online' ? 'active' : 'offline',
          confidence: cameraEval.confidence,
          quality_label: cameraEval.qualityLabel,
          payload_json: JSON.stringify({
            unknownProduct: cameraEval.unknownProduct,
            note: cameraEval.note,
            issueCode: cameraEval.issueCode
          }),
          captured_at: rawAdapterPacket.cameraEvent.capturedAt
        },
        { transaction }
      );

      // Update IotDevice simulated last_seen / status cleanly (never changing physical hardware flags)
      if (rawAdapterPacket.weightEvent.deviceId) {
        await models.IotDevice.update(
          {
            status: weightEval.deviceStatus === 'offline' ? 'offline' : 'online',
            ...(weightEval.deviceStatus !== 'offline' ? { last_seen_at: new Date() } : {})
          },
          { where: { id: rawAdapterPacket.weightEvent.deviceId, business_id: businessId }, transaction }
        );
      }

      const movSeq = (await models.WarehouseSimulatedMovement.count({ where: { business_id: businessId }, transaction })) + 1;
      const movementCode = `SIM-MOV-${String(movSeq).padStart(5, '0')}`;

      let movementType = 'NO_CHANGE';
      if (agentEval.validationStatus === 'device_error') {
        movementType = 'ERROR';
      } else if (agentEval.validationStatus === 'discrepancy' || agentEval.validationStatus === 'requires_review' || agentEval.validationStatus === 'undetermined') {
        movementType = 'DISCREPANCY';
      } else if (weightEval.direction === 'ENTRY' || weightEval.direction === 'EXIT') {
        movementType = weightEval.direction;
      }

      const shouldApplySimStock =
        movementType === 'ENTRY' || movementType === 'EXIT'
          ? agentEval.validationStatus === 'verified'
          : false;

      let qtyBefore = expectedBalanceQty;
      let qtyDelta = 0;
      let qtyAfter = expectedBalanceQty;

      if (shouldApplySimStock && resolvedProductId && resolvedLocationId) {
        const lockedBal = await models.WarehouseSimulatedBalance.findOne({
          where: {
            business_id: businessId,
            warehouse_id: warehouse.id,
            location_id: resolvedLocationId,
            product_id: resolvedProductId
          },
          ...lockOpt,
          transaction
        });
        const unitQty = Math.max(1, Math.round(Number(agentEval.inferredQty || weightEval.estimatedUnits || cameraEval.detectedUnits || 1)));
        qtyBefore = Number(lockedBal?.simulated_quantity ?? expectedBalanceQty);
        qtyDelta = movementType === 'ENTRY' ? unitQty : -Math.min(unitQty, qtyBefore);
        qtyAfter = Number((qtyBefore + qtyDelta).toFixed(3));

        if (lockedBal) {
          await lockedBal.update(
            {
              simulated_quantity: qtyAfter,
              last_weight_kg: weightEval.weightCurrentKg,
              last_movement_at: new Date()
            },
            { transaction }
          );
        } else {
          await models.WarehouseSimulatedBalance.create(
            {
              business_id: businessId,
              warehouse_id: warehouse.id,
              location_id: resolvedLocationId,
              product_id: resolvedProductId,
              baseline_quantity: qtyBefore,
              simulated_quantity: qtyAfter,
              last_weight_kg: weightEval.weightCurrentKg,
              source: 'simulation',
              last_movement_at: new Date()
            },
            { transaction }
          );
        }
      }

      const simMovement = await models.WarehouseSimulatedMovement.create(
        {
          business_id: businessId,
          warehouse_id: warehouse.id,
          session_id: sessionId,
          location_id: resolvedLocationId,
          product_id: cameraEval.unknownProduct ? null : resolvedProductId,
          movement_code: movementCode,
          correlation_id: correlationId,
          source: rawAdapterPacket.source,
          movement_type: movementType,
          quantity_before: qtyBefore,
          quantity_delta: qtyDelta,
          quantity_after: qtyAfter,
          weight_reading_id: weightReading.id,
          camera_reading_id: cameraReading.id,
          weight_before_kg: weightEval.weightBeforeKg,
          weight_after_kg: weightEval.weightCurrentKg,
          weight_delta_kg: weightEval.weightDeltaKg,
          weight_estimated_units: weightEval.estimatedUnits,
          camera_code: rawAdapterPacket.cameraEvent.sensorCode,
          camera_detected_sku: cameraEval.detectedSku,
          camera_estimated_units: cameraEval.detectedUnits,
          validation_status: agentEval.validationStatus,
          agent_conclusion: agentEval.agentConclusion,
          agent_confidence: agentEval.confidence,
          agent_summary: agentEval.recommendation,
          scenario_code: rawAdapterPacket.scenarioCode,
          detected_at: new Date()
        },
        { transaction }
      );

      const createdInspections = await persistAgentInspections(agentEval.inspections, simMovement.id, transaction);

      let alertsCreated = 0;
      if (['discrepancy', 'device_error', 'requires_review', 'undetermined'].includes(agentEval.validationStatus)) {
        const sev = agentEval.validationStatus === 'device_error' || agentEval.validationStatus === 'discrepancy'
          ? 'critical'
          : 'warning';
        await createImmediateCriticalAlert({
          businessId,
          warehouseName: warehouse.name,
          productId: cameraEval.unknownProduct ? null : resolvedProductId,
          severity: sev,
          ruleDescription: `[SIMULACIÓN] ${agentEval.agentConclusion}`,
          message: `${movementCode}: ${agentEval.recommendation}`,
          transaction
        });
        alertsCreated = 1;
      }

      const now = new Date();
      await config.update(
        {
          last_cycle_at: now,
          next_cycle_at: config.is_active && !config.is_paused
            ? new Date(now.getTime() + Number(config.monitoring_interval_sec || 15) * 1000)
            : null,
          ...(createdInspections.length > 0 ? { last_agent_inspection_at: now } : {})
        },
        { transaction }
      );

      if (sessionId) {
        const isDetectedMov = movementType === 'ENTRY' || movementType === 'EXIT';
        const isDisc = ['discrepancy', 'requires_review', 'device_error', 'undetermined'].includes(agentEval.validationStatus);
        await models.WarehouseMonitoringSession.increment(
          {
            cycles_executed: 1,
            ...(isDetectedMov ? { movements_detected: 1 } : {}),
            ...(isDisc ? { discrepancies_detected: 1 } : {}),
            ...(alertsCreated > 0 ? { alerts_generated: alertsCreated } : {})
          },
          { where: { id: sessionId, business_id: businessId }, transaction }
        );
      }

      return {
        duplicatePrevented: false,
        stockModified: shouldApplySimStock,
        movement: simMovement,
        weightReading,
        cameraReading,
        inspections: createdInspections,
        alertsCreated
      };
    });
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      const duplicate = await models.WarehouseSimulatedMovement.findOne({
        where: { business_id: businessId, correlation_id: correlationId }
      });
      if (duplicate) {
        return {
          duplicatePrevented: true,
          stockModified: false,
          movement: duplicate,
          inspections: [],
          alertsCreated: 0
        };
      }
    }
    throw err;
  }

  publishWarehouseEvent(businessId, 'warehouse_cycle', {
    warehouseId: warehouse.id,
    movementId: result.movement?.id || null,
    movementType: result.movement?.movement_type || 'NO_CHANGE',
    validationStatus: result.movement?.validation_status || 'verified',
    duplicatePrevented: result.duplicatePrevented
  });

  return result;
}

async function executeMonitoringCycle(businessId, warehouseId, options = {}) {
  const lockKey = schedulerKey(businessId, warehouseId);
  if (inFlightCycles.has(lockKey)) {
    return { executed: false, skipped: true, reason: 'cycle_already_in_flight' };
  }

  inFlightCycles.add(lockKey);
  try {
    const { warehouse, subtreeIds, config } = await ensureWarehouseConfigAndBaseline(businessId, warehouseId);
    if (!config.is_active) {
      return { executed: false, skipped: true, reason: 'monitoring_inactive' };
    }
    if (config.is_paused && !options.ignorePause) {
      return { executed: false, skipped: true, reason: 'monitoring_paused' };
    }
    if (config.operating_mode === 'physical') {
      throw AppError.badRequest(esp32Adapter.getAdapterStatus().message, null, 'PHYSICAL_HARDWARE_UNAVAILABLE');
    }

    const session = config.active_session_id
      ? await models.WarehouseMonitoringSession.findByPk(config.active_session_id)
      : null;
    const cycleSeq = Number(session?.cycles_executed || 0) + 1;
    const scenarioCode = options.scenarioCode || chooseAutoCycleScenario(cycleSeq);

    const targetContext = await pickSimulationTargetContext(
      businessId,
      warehouse.id,
      subtreeIds,
      options.productId,
      options.locationId
    );

    const packet = simulationAdapter.captureWarehouseTick({
      warehouseId: warehouse.id,
      targetContext,
      scenarioCode,
      requestedUnits: options.quantity || null,
      cameraUnitsOverride: options.cameraUnits ?? null,
      correlationId: options.correlationId || null,
      cycleSeq
    });

    const outcome = await processTelemetryPair({
      businessId,
      warehouse,
      config,
      sessionId: config.active_session_id,
      rawAdapterPacket: packet,
      targetContext
    });

    return {
      executed: true,
      scenarioCode,
      ...outcome
    };
  } finally {
    inFlightCycles.delete(lockKey);
  }
}

async function runScenario(businessId, warehouseId, actorUser, payload = {}) {
  const { warehouse, config } = await ensureWarehouseConfigAndBaseline(businessId, warehouseId);
  if (!config.is_active) {
    throw AppError.conflict(
      'La vigilancia inteligente de esta bodega está desactivada. Actívala primero para ejecutar escenarios de simulación.',
      null,
      'MONITORING_INACTIVE'
    );
  }
  if (config.operating_mode === 'physical') {
    throw AppError.badRequest(esp32Adapter.getAdapterStatus().message, null, 'PHYSICAL_HARDWARE_UNAVAILABLE');
  }

  const cycleRes = await executeMonitoringCycle(businessId, warehouse.id, {
    scenarioCode: payload.scenarioCode,
    productId: payload.productId || null,
    locationId: payload.locationId || null,
    quantity: payload.quantity || null,
    cameraUnits: payload.cameraUnits ?? null,
    correlationId: payload.correlationId || null,
    ignorePause: true
  });

  await recordAudit({
    businessId,
    userId: actorUser.id,
    action: 'RUN_WAREHOUSE_SIMULATION_SCENARIO',
    entityType: 'warehouse_monitoring',
    entityId: warehouse.id,
    afterData: {
      scenarioCode: payload.scenarioCode,
      movementCode: cycleRes.movement?.movement_code || null,
      duplicatePrevented: Boolean(cycleRes.duplicatePrevented)
    }
  });

  return {
    scenarioResult: cycleRes,
    dashboard: await getWarehouseDashboard(businessId, warehouse.id)
  };
}

async function resetSimulation(businessId, warehouseId, actorUser, payload = {}) {
  if (String(payload.confirmText || '').trim().toUpperCase() !== 'REINICIAR') {
    throw AppError.badRequest('Debe confirmar el reinicio escribiendo exactamente REINICIAR.');
  }

  const { warehouse, subtreeIds, config } = await ensureWarehouseConfigAndBaseline(businessId, warehouseId);
  clearWarehouseTimers(businessId, warehouse.id);

  await models.sequelize.transaction(async (transaction) => {
    await models.WarehouseAgentInspection.destroy({
      where: { business_id: businessId, warehouse_id: warehouse.id },
      transaction
    });
    await models.WarehouseSimulatedMovement.destroy({
      where: { business_id: businessId, warehouse_id: warehouse.id },
      transaction
    });
    await models.WarehouseSensorReading.destroy({
      where: { business_id: businessId, warehouse_id: warehouse.id },
      transaction
    });
    await models.WarehouseNotificationBatch.destroy({
      where: { business_id: businessId, warehouse_id: warehouse.id },
      transaction
    });
    await models.WarehouseSimulatedBalance.destroy({
      where: { business_id: businessId, warehouse_id: warehouse.id },
      transaction
    });

    await config.update(
      {
        last_notified_event_id: 0,
        last_notification_at: null,
        last_cycle_at: null,
        last_agent_inspection_at: null
      },
      { transaction }
    );

    await recordAudit({
      businessId,
      userId: actorUser.id,
      action: 'RESET_WAREHOUSE_SIMULATION',
      entityType: 'warehouse_monitoring',
      entityId: warehouse.id,
      afterData: {
        warehouseCode: warehouse.code,
        subtreeLocations: subtreeIds.length
      },
      transaction
    });
  });

  // Re-baseline simulated inventory from intact real balances
  await ensureWarehouseConfigAndBaseline(businessId, warehouse.id);

  if (config.is_active && !config.is_paused) {
    ensureSchedulersStarted(businessId, warehouse.id, config.monitoring_interval_sec, config.notification_interval_min);
  }

  publishWarehouseEvent(businessId, 'warehouse_status', {
    warehouseId: warehouse.id,
    reset: true
  });

  return await getWarehouseDashboard(businessId, warehouse.id);
}

async function getWarehouseDashboard(businessId, warehouseId) {
  const { warehouse, subtreeIds, locations, config } = await ensureWarehouseConfigAndBaseline(businessId, warehouseId);

  const [
    devices,
    sessions,
    recentReadings,
    recentMovements,
    recentInspections,
    simBalances,
    realBalances,
    activeAlertsCount,
    notifications
  ] = await Promise.all([
    models.IotDevice.findAll({
      where: { business_id: businessId, location_id: { [Op.in]: subtreeIds } },
      include: [
        { model: models.Location, as: 'location', attributes: ['id', 'code', 'name'] },
        { model: models.Product, as: 'product', attributes: ['id', 'sku', 'name', 'unit_weight_kg'] },
        { model: models.SensorCalibration, as: 'calibrations', where: { active: true }, required: false }
      ],
      order: [['id', 'ASC']]
    }),
    models.WarehouseMonitoringSession.findAll({
      where: { business_id: businessId, warehouse_id: warehouse.id },
      include: [
        { model: models.User, as: 'starter', attributes: ['id', 'full_name'] },
        { model: models.User, as: 'stopper', attributes: ['id', 'full_name'] }
      ],
      order: [['started_at', 'DESC'], ['id', 'DESC']],
      limit: 15
    }),
    models.WarehouseSensorReading.findAll({
      where: { business_id: businessId, warehouse_id: warehouse.id },
      include: [{ model: models.Product, as: 'product', attributes: ['id', 'sku', 'name'] }],
      order: [['captured_at', 'DESC'], ['id', 'DESC']],
      limit: 20
    }),
    models.WarehouseSimulatedMovement.findAll({
      where: { business_id: businessId, warehouse_id: warehouse.id },
      include: [
        { model: models.Product, as: 'product', attributes: ['id', 'sku', 'name'] },
        { model: models.Location, as: 'location', attributes: ['id', 'code', 'name'] }
      ],
      order: [['detected_at', 'DESC'], ['id', 'DESC']],
      limit: 25
    }),
    models.WarehouseAgentInspection.findAll({
      where: { business_id: businessId, warehouse_id: warehouse.id },
      order: [['inspected_at', 'DESC'], ['id', 'DESC']],
      limit: 24
    }),
    models.WarehouseSimulatedBalance.findAll({
      where: { business_id: businessId, warehouse_id: warehouse.id },
      include: [
        { model: models.Product, as: 'product', attributes: ['id', 'sku', 'name', 'unit_weight_kg'] },
        { model: models.Location, as: 'location', attributes: ['id', 'code', 'name'] }
      ],
      order: [['id', 'ASC']]
    }),
    models.InventoryBalance.findAll({
      where: { business_id: businessId, location_id: { [Op.in]: subtreeIds } }
    }),
    models.Alert.count({
      where: { business_id: businessId, alert_type: 'iot_review', status: 'active' }
    }),
    listNotificationBatches(businessId, { warehouseId: warehouse.id, limit: 15 })
  ]);

  const realByKey = new Map(
    realBalances.map(rb => [`${rb.location_id}:${rb.product_id}`, Number(rb.quantity || 0)])
  );

  const activeSession = sessions.find(s => Number(s.id) === Number(config.active_session_id)) || null;
  const activeDurationSec = config.is_active && activeSession?.started_at
    ? Math.max(0, Math.round((Date.now() - new Date(activeSession.started_at).getTime()) / 1000))
    : 0;

  const weightReadings = recentReadings.filter(r => r.reading_type === 'weight');
  const cameraReadings = recentReadings.filter(r => r.reading_type === 'camera');
  const lastWeight = weightReadings[0] || null;
  const lastCamera = cameraReadings[0] || null;
  const lastMovement = recentMovements.find(m => m.movement_type !== 'NO_CHANGE') || recentMovements[0] || null;

  const totalDetectedMovements = await models.WarehouseSimulatedMovement.count({
    where: { business_id: businessId, warehouse_id: warehouse.id, movement_type: { [Op.in]: ['ENTRY', 'EXIT', 'DISCREPANCY', 'ERROR'] } }
  });

  const productsCatalog = await models.Product.findAll({
    where: { business_id: businessId, active: true },
    attributes: ['id', 'sku', 'name', 'qr_code', 'barcode', 'unit_weight_kg'],
    order: [['name', 'ASC']]
  });

  return {
    warehouse: {
      id: warehouse.id,
      code: warehouse.code,
      name: warehouse.name,
      locationType: warehouse.location_type,
      subLocations: locations.map(l => ({ id: l.id, code: l.code, name: l.name, locationType: l.location_type }))
    },
    monitoring: {
      isActive: Boolean(config.is_active),
      isPaused: Boolean(config.is_paused),
      operatingMode: config.operating_mode,
      simulatedBadge: 'SIMULACIÓN',
      hardwareAdapter: simulationAdapter.getAdapterStatus(),
      physicalHardwareAdapter: esp32Adapter.getAdapterStatus(),
      monitoringIntervalSec: Number(config.monitoring_interval_sec || 15),
      notificationIntervalMin: Number(config.notification_interval_min || 5),
      weightTolerancePct: Number(config.weight_tolerance_pct || 12),
      emailNotificationsEnabled: Boolean(config.email_notifications_enabled),
      enabledAgents: safeParseJson(config.enabled_agents_json, DEFAULT_ENABLED_AGENTS),
      activeDurationSeconds: activeDurationSec,
      activatedAt: config.activated_at,
      lastCycleAt: config.last_cycle_at,
      nextCycleAt: config.next_cycle_at,
      lastAgentInspectionAt: config.last_agent_inspection_at,
      lastNotificationAt: config.last_notification_at,
      nextNotificationAt: config.next_notification_at,
      activeSessionId: config.active_session_id,
      totalDetectedMovements,
      pendingAlertsCount: activeAlertsCount,
      lastMovementAt: lastMovement?.detected_at || null
    },
    scales: devices.map(d => {
      const matchReading = weightReadings.find(r => Number(r.device_id) === Number(d.id)) || lastWeight;
      const cal = d.calibrations?.[0] || null;
      return {
        id: d.id,
        deviceCode: d.device_code,
        locationCode: d.location?.code || '',
        locationName: d.location?.name || '',
        productName: d.product?.name || 'Sin producto',
        status: matchReading?.device_status || d.status,
        simulated: true,
        source: 'simulation',
        currentWeightKg: matchReading ? Number(matchReading.weight_current_kg) : null,
        weightDeltaKg: matchReading ? Number(matchReading.weight_delta_kg) : 0,
        qualityLabel: matchReading?.quality_label || 'standby',
        confidence: matchReading ? Number(matchReading.confidence) : 1,
        calibrated: Boolean(cal || d.product?.unit_weight_kg),
        unitWeightKg: cal ? Number(cal.unit_weight_kg) : (d.product?.unit_weight_kg ? Number(d.product.unit_weight_kg) : null),
        lastReadAt: matchReading?.captured_at || d.last_seen_at
      };
    }),
    cameras: devices
      .filter(d => d.camera_code || true)
      .slice(0, 4)
      .map((d, idx) => {
        const camCode = d.camera_code || `CAM-SIM-0${idx + 1}`;
        const camReading = cameraReadings.find(r => r.sensor_code === camCode) || lastCamera;
        return {
          code: camCode,
          locationName: d.location?.name || warehouse.name,
          status: camReading?.device_status || 'online',
          simulated: true,
          source: 'simulation',
          lastDetectedSku: camReading?.detected_sku || null,
          lastDetectedUnits: camReading?.camera_units ?? 0,
          direction: camReading?.camera_direction || 'NONE',
          confidence: camReading ? Number(camReading.confidence) : 0.95,
          qualityLabel: camReading?.quality_label || 'standby',
          lastDetectedAt: camReading?.captured_at || null
        };
      }),
    agents: {
      enabled: safeParseJson(config.enabled_agents_json, DEFAULT_ENABLED_AGENTS),
      lastInspectionAt: config.last_agent_inspection_at,
      totalVerifications: await models.WarehouseAgentInspection.count({
        where: { business_id: businessId, warehouse_id: warehouse.id }
      }),
      anomaliesCount: recentInspections.filter(i => ['inconsistencia_detectada', 'error_dispositivo', 'requiere_verificacion'].includes(i.classification)).length,
      recentInspections: recentInspections.slice(0, 12).map(i => ({
        id: i.id,
        correlationId: i.correlation_id,
        agentCode: i.agent_code,
        agentRole: i.agent_role,
        classification: i.classification,
        confidence: i.confidence !== null ? Number(i.confidence) : null,
        evidence: safeParseJson(i.evidence_json, {}),
        recommendation: i.recommendation,
        executionMs: i.execution_ms,
        inspectedAt: i.inspected_at
      }))
    },
    movements: recentMovements.map(m => ({
      id: m.id,
      movementCode: m.movement_code,
      correlationId: m.correlation_id,
      source: m.source,
      movementType: m.movement_type,
      productId: m.product_id,
      productName: m.product?.name || (m.camera_detected_sku === 'SKU-DESCONOCIDO' ? 'Producto no identificado' : 'N/A'),
      sku: m.product?.sku || m.camera_detected_sku || '',
      locationName: m.location?.name || warehouse.name,
      quantityBefore: m.quantity_before !== null ? Number(m.quantity_before) : null,
      quantityDelta: Number(m.quantity_delta || 0),
      quantityAfter: m.quantity_after !== null ? Number(m.quantity_after) : null,
      weightBeforeKg: m.weight_before_kg !== null ? Number(m.weight_before_kg) : null,
      weightAfterKg: m.weight_after_kg !== null ? Number(m.weight_after_kg) : null,
      weightDeltaKg: m.weight_delta_kg !== null ? Number(m.weight_delta_kg) : null,
      weightEstimatedUnits: m.weight_estimated_units !== null ? Number(m.weight_estimated_units) : null,
      cameraCode: m.camera_code,
      cameraDetectedSku: m.camera_detected_sku,
      cameraEstimatedUnits: m.camera_estimated_units,
      validationStatus: m.validation_status,
      agentConclusion: m.agent_conclusion,
      agentConfidence: Number(m.agent_confidence || 0),
      agentSummary: m.agent_summary,
      scenarioCode: m.scenario_code,
      detectedAt: m.detected_at
    })),
    simulatedInventory: simBalances.map(sb => {
      const realQty = realByKey.get(`${sb.location_id}:${sb.product_id}`) ?? Number(sb.baseline_quantity);
      const simQty = Number(sb.simulated_quantity);
      return {
        id: sb.id,
        locationId: sb.location_id,
        locationCode: sb.location?.code || '',
        locationName: sb.location?.name || '',
        productId: sb.product_id,
        productName: sb.product?.name || '',
        sku: sb.product?.sku || '',
        realQuantity: realQty,
        simulatedQuantity: simQty,
        difference: Number((simQty - realQty).toFixed(3)),
        lastWeightKg: sb.last_weight_kg !== null ? Number(sb.last_weight_kg) : null,
        source: sb.source,
        lastMovementAt: sb.last_movement_at
      };
    }),
    sessions: sessions.map(s => ({
      id: s.id,
      status: s.status,
      operatingMode: s.operating_mode,
      startedBy: s.starter?.full_name || 'Sistema',
      stoppedBy: s.stopper?.full_name || null,
      startedAt: s.started_at,
      stoppedAt: s.stopped_at,
      durationSeconds: s.duration_seconds,
      cyclesExecuted: s.cycles_executed,
      movementsDetected: s.movements_detected,
      discrepanciesDetected: s.discrepancies_detected,
      alertsGenerated: s.alerts_generated,
      stopReason: s.stop_reason
    })),
    notifications,
    scenarios: simulationAdapter.getScenarioCatalog(),
    productsCatalog
  };
}

async function listSessions(businessId, warehouseId) {
  const { warehouse } = await resolveWarehouseSubtreeLocationIds(businessId, warehouseId);
  if (!warehouse) throw AppError.notFound('Bodega no encontrada en esta empresa.');

  const sessions = await models.WarehouseMonitoringSession.findAll({
    where: { business_id: businessId, warehouse_id: warehouse.id },
    include: [
      { model: models.User, as: 'starter', attributes: ['id', 'full_name'] },
      { model: models.User, as: 'stopper', attributes: ['id', 'full_name'] }
    ],
    order: [['started_at', 'DESC'], ['id', 'DESC']],
    limit: 50
  });

  return sessions.map(s => ({
    id: s.id,
    status: s.status,
    operatingMode: s.operating_mode,
    startedBy: s.starter?.full_name || 'Sistema',
    stoppedBy: s.stopper?.full_name || null,
    startedAt: s.started_at,
    stoppedAt: s.stopped_at,
    durationSeconds: s.duration_seconds,
    cyclesExecuted: s.cycles_executed,
    movementsDetected: s.movements_detected,
    discrepanciesDetected: s.discrepancies_detected,
    alertsGenerated: s.alerts_generated,
    stopReason: s.stop_reason
  }));
}

module.exports = {
  listWarehouses,
  getWarehouseDashboard,
  listSessions,
  listNotificationBatches,
  markBatchRead,
  activateMonitoring,
  deactivateMonitoring,
  pauseOrResumeMonitoring,
  updateConfig,
  executeMonitoringCycle,
  runScenario,
  dispatchPeriodicChangeSummary,
  resetSimulation,
  stopAllSchedulers
};
