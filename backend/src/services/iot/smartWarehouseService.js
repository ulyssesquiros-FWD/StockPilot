const crypto = require('crypto');
const { Op } = require('sequelize');
const models = require('../../models');
const AppError = require('../../utils/AppError');
const tenantRepo = require('../../repositories/tenantRepository');
const { hashDeviceKey } = require('../../seeders/seedDemoData');
const { recordAudit } = require('../auditService');
const movementService = require('../inventory/movementService');

function computeStabilizedWeight(weightValueKg, readings = []) {
  if (!Array.isArray(readings) || readings.length === 0) {
    return { stabilizedKg: Number(weightValueKg), stable: true, spreadKg: 0 };
  }
  const nums = readings.map(Number).filter(n => Number.isFinite(n));
  if (nums.length === 0) {
    return { stabilizedKg: Number(weightValueKg), stable: true, spreadKg: 0 };
  }
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
  const spreadKg = Number((max - min).toFixed(4));
  return {
    stabilizedKg: Number(avg.toFixed(3)),
    stable: spreadKg <= 0.03,
    spreadKg
  };
}

async function getOverview(businessId) {
  const [devices, events, locations] = await Promise.all([
    listDevices(businessId),
    listEvents(businessId),
    models.Location.findAll({ where: { business_id: businessId }, order: [['id', 'ASC']] })
  ]);

  const pendingEvents = events.filter(e => e.status === 'pending_review');
  return {
    simulationMode: true,
    hardwareStatus: 'pending_physical_hardware',
    devices,
    events: events.slice(0, 20),
    pendingCount: pendingEvents.length,
    locations: locations.map(l => ({
      id: l.id,
      code: l.code,
      name: l.name,
      locationType: l.location_type,
      status: l.status
    }))
  };
}

async function listDevices(businessId) {
  const devices = await models.IotDevice.findAll({
    where: { business_id: businessId },
    include: [
      { model: models.Location, as: 'location', attributes: ['id', 'code', 'name'] },
      { model: models.Product, as: 'product', attributes: ['id', 'sku', 'name', 'qr_code', 'barcode'] },
      { model: models.SensorCalibration, as: 'calibrations', where: { active: true }, required: false }
    ],
    order: [['id', 'ASC']]
  });

  return devices.map(d => {
    const activeCal = d.calibrations?.[0] || null;
    return {
      id: d.id,
      deviceCode: d.device_code,
      deviceType: d.device_type,
      cameraCode: d.camera_code || null,
      sensorCapacityKg: Number(d.sensor_capacity_kg),
      status: d.status,
      lastSeenAt: d.last_seen_at,
      locationId: d.location_id,
      locationCode: d.location?.code || '',
      locationName: d.location?.name || '',
      productId: d.product_id,
      productName: d.product?.name || 'Sin producto asociado',
      productSku: d.product?.sku || '',
      calibrated: Boolean(activeCal),
      activeCalibration: activeCal
        ? {
            id: activeCal.id,
            unitWeightKg: Number(activeCal.unit_weight_kg),
            minChangeThresholdKg: Number(activeCal.min_change_threshold_kg),
            referenceWeight: Number(activeCal.reference_weight),
            calibratedAt: activeCal.calibrated_at
          }
        : null
    };
  });
}

async function registerDevice(businessId, actorUser, payload) {
  const location = await models.Location.findOne({
    where: { id: payload.locationId, business_id: businessId }
  });
  if (!location) throw AppError.notFound('Ubicación no encontrada en esta empresa.');

  if (payload.productId) {
    const prod = await models.Product.findOne({
      where: { id: payload.productId, business_id: businessId, active: true }
    });
    if (!prod) throw AppError.notFound('Producto asociado no encontrado.');
  }

  const rawApiKey = `sp_iot_${crypto.randomBytes(16).toString('hex')}`;
  const device = await models.IotDevice.create({
    business_id: businessId,
    location_id: location.id,
    product_id: payload.productId || null,
    device_code: payload.deviceCode.toUpperCase(),
    device_type: payload.deviceType || 'esp32_hx711',
    camera_code: payload.cameraCode || null,
    sensor_capacity_kg: payload.sensorCapacityKg ?? 5.0,
    api_key_hash: hashDeviceKey(rawApiKey),
    status: 'online',
    last_seen_at: new Date()
  });

  await recordAudit({
    businessId,
    userId: actorUser.id,
    action: 'REGISTER_IOT_DEVICE',
    entityType: 'iot_device',
    entityId: device.id,
    afterData: { deviceCode: device.device_code, locationId: location.id }
  });

  return {
    device: (await listDevices(businessId)).find(d => d.id === device.id),
    deviceApiKey: rawApiKey
  };
}

async function listCalibrations(businessId, deviceId) {
  const device = await models.IotDevice.findOne({
    where: { id: deviceId, business_id: businessId }
  });
  if (!device) throw AppError.notFound('Dispositivo IoT no encontrado.');

  const rows = await models.SensorCalibration.findAll({
    where: { business_id: businessId, device_id: device.id },
    include: [{ model: models.User, as: 'calibrator', attributes: ['id', 'full_name'] }],
    order: [['calibrated_at', 'DESC']]
  });

  return rows.map(c => ({
    id: c.id,
    deviceId: c.device_id,
    productId: c.product_id,
    referenceWeight: Number(c.reference_weight),
    unitWeightKg: Number(c.unit_weight_kg),
    minChangeThresholdKg: Number(c.min_change_threshold_kg),
    rawValue: Number(c.raw_value),
    factor: Number(c.factor),
    active: c.active,
    calibratedBy: c.calibrator?.full_name || 'Sistema',
    calibratedAt: c.calibrated_at
  }));
}

async function saveCalibration(businessId, deviceId, actorUser, payload) {
  const device = await models.IotDevice.findOne({
    where: { id: deviceId, business_id: businessId }
  });
  if (!device) throw AppError.notFound('Dispositivo IoT no encontrado.');

  const rawValue = payload.rawValue ?? Math.round(payload.referenceWeight * 100000);
  const factor = rawValue !== 0 ? Number((payload.referenceWeight / rawValue).toFixed(6)) : 1;

  return await models.sequelize.transaction(async (transaction) => {
    await models.SensorCalibration.update(
      { active: false },
      { where: { business_id: businessId, device_id: device.id, active: true }, transaction }
    );

    const cal = await models.SensorCalibration.create(
      {
        business_id: businessId,
        device_id: device.id,
        product_id: payload.productId ?? device.product_id,
        reference_weight: payload.referenceWeight,
        unit_weight_kg: payload.unitWeightKg,
        min_change_threshold_kg: payload.minChangeThresholdKg ?? 0.08,
        raw_value: rawValue,
        factor,
        active: true,
        calibrated_by: actorUser.id,
        calibrated_at: new Date()
      },
      { transaction }
    );

    if (payload.productId) {
      await device.update({ product_id: payload.productId }, { transaction });
    }

    await recordAudit({
      businessId,
      userId: actorUser.id,
      action: 'CALIBRATE_IOT_SENSOR',
      entityType: 'sensor_calibration',
      entityId: cal.id,
      afterData: { deviceCode: device.device_code, unitWeightKg: payload.unitWeightKg },
      transaction
    });

    return cal;
  });
}

async function listEvents(businessId, query = {}) {
  const where = { business_id: businessId };
  if (query.status) where.status = query.status;

  const events = await models.DeviceEvent.findAll({
    where,
    include: [
      {
        model: models.IotDevice,
        as: 'device',
        attributes: ['id', 'device_code', 'camera_code'],
        include: [{ model: models.Location, as: 'location', attributes: ['id', 'code', 'name'] }]
      },
      { model: models.Product, as: 'product', attributes: ['id', 'sku', 'name', 'qr_code', 'barcode'] },
      { model: models.User, as: 'reviewer', attributes: ['id', 'full_name'] }
    ],
    order: [['captured_at', 'DESC'], ['id', 'DESC']]
  });

  return events.map(e => ({
    id: e.id,
    eventCode: e.event_code,
    eventKey: e.event_key,
    deviceId: e.device_id,
    deviceCode: e.device?.device_code || '',
    locationId: e.device?.location?.id || null,
    locationName: e.device?.location?.name || '',
    productId: e.product_id,
    productName: e.product?.name || 'Producto no identificado',
    productSku: e.product?.sku || '',
    weightBeforeKg: e.weight_before_kg !== null ? Number(e.weight_before_kg) : null,
    weightValueKg: Number(e.weight_value_kg),
    weightDeltaKg: e.weight_delta_kg !== null ? Number(e.weight_delta_kg) : null,
    estimatedUnits: e.estimated_units,
    barcode: e.barcode || '',
    qrDetected: e.qr_detected || '',
    cameraEvidenceNote: e.camera_evidence_note || '',
    origin: e.event_origin || 'simulation',
    isSimulation: (e.event_origin || 'simulation') === 'simulation',
    simulationScenario: e.simulation_scenario || null,
    confidence: Number(e.confidence),
    status: e.status,
    capturedAt: e.captured_at,
    reviewedBy: e.reviewer?.full_name || null,
    reviewedAt: e.reviewed_at,
    movementId: e.movement_id
  }));
}

async function ingestDeviceEvent({ tenantId = null, deviceKey = null, payload, forcedOrigin = null }) {
  let device = null;
  if (deviceKey) {
    const keyHash = hashDeviceKey(deviceKey);
    device = await models.IotDevice.findOne({
      where: {
        api_key_hash: keyHash,
        ...(payload.deviceCode ? { device_code: payload.deviceCode.toUpperCase() } : {})
      }
    });
    if (!device) {
      throw AppError.unauthorized('Credencial X-Device-Key inválida para dispositivo IoT.');
    }
  } else {
    device = await models.IotDevice.findOne({
      where: {
        business_id: tenantId,
        ...(payload.deviceId ? { id: payload.deviceId } : { device_code: String(payload.deviceCode || '').toUpperCase() })
      }
    });
    if (!device) {
      throw AppError.notFound('Dispositivo IoT no encontrado en la empresa.');
    }
  }

  // IOT-01: Origin is strictly server-enforced; client-supplied payload.origin is never trusted
  const eventOrigin = forcedOrigin || (deviceKey ? 'device_http' : 'simulation');
  const scenario = eventOrigin === 'simulation' ? (payload.simulationScenario || null) : null;
  const businessId = device.business_id;
  const eventKey = payload.eventKey || `${eventOrigin === 'simulation' ? 'sim' : 'iot'}-${device.id}-${crypto.randomUUID()}`;

  // Tenant-scoped idempotency guard (MT-04)
  const existing = await models.DeviceEvent.findOne({
    where: { business_id: businessId, event_key: eventKey }
  });
  if (existing) {
    return {
      idempotentReplay: true,
      stockModified: false,
      origin: existing.event_origin || eventOrigin,
      event: (await listEvents(businessId)).find(e => e.id === existing.id)
    };
  }

  const count = await models.DeviceEvent.count({ where: { business_id: businessId } });
  const eventCode = `EVT-${1043 + count}`;

  // Scenario: simulated/reported device disconnection (offline)
  if (scenario === 'device_disconnected') {
    await device.update({ status: 'offline' });
    const offlineEvent = await models.DeviceEvent.create({
      business_id: businessId,
      device_id: device.id,
      product_id: device.product_id || null,
      event_code: eventCode,
      event_key: eventKey,
      weight_before_kg: payload.weightBeforeKg ?? payload.weightValueKg,
      weight_value_kg: payload.weightValueKg,
      weight_delta_kg: 0,
      estimated_units: 0,
      barcode: payload.barcode || null,
      qr_detected: payload.qrDetected || null,
      camera_evidence_note:
        payload.cameraEvidenceNote ||
        '[SIMULACIÓN] Dispositivo desconectado / pérdida de latido ESP32. Requiere verificación física.',
      event_origin: eventOrigin,
      simulation_scenario: scenario,
      confidence: 0,
      status: 'pending_review',
      captured_at: new Date()
    });

    await models.Alert.create({
      business_id: businessId,
      product_id: device.product_id || null,
      device_event_id: offlineEvent.id,
      alert_type: 'iot_review',
      severity: 'warning',
      status: 'active',
      rule_description: 'Dispositivo IoT desconectado (simulación)',
      message: `Evento IoT ${eventCode} (${device.device_code}) reporta dispositivo fuera de línea [${eventOrigin}].`
    });

    return {
      idempotentReplay: false,
      stockModified: false,
      origin: eventOrigin,
      simulationScenario: scenario,
      calibrated: false,
      event: (await listEvents(businessId)).find(e => e.id === offlineEvent.id)
    };
  }

  const { stabilizedKg, stable: readingsStable, spreadKg } = computeStabilizedWeight(payload.weightValueKg, payload.readings);
  const stable = scenario === 'unstable_reading' ? false : readingsStable;
  await device.update({ status: 'online', last_seen_at: new Date() });

  const activeCalibration = await models.SensorCalibration.findOne({
    where: { business_id: businessId, device_id: device.id, active: true },
    order: [['calibrated_at', 'DESC']]
  });

  const previousEvent = await models.DeviceEvent.findOne({
    where: { business_id: businessId, device_id: device.id },
    order: [['captured_at', 'DESC'], ['id', 'DESC']]
  });

  const weightBefore = payload.weightBeforeKg ?? (previousEvent ? Number(previousEvent.weight_value_kg) : stabilizedKg);
  const weightDelta = Number((stabilizedKg - weightBefore).toFixed(3));

  const codeProvided = Boolean(payload.qrDetected || payload.barcode);
  let matchedProduct = null;
  let unknownCode = scenario === 'unknown_code';
  let conflictDetected = scenario === 'reading_conflict';

  if (codeProvided && !unknownCode) {
    matchedProduct = await models.Product.findOne({
      where: {
        business_id: businessId,
        active: true,
        ...(payload.qrDetected ? { qr_code: payload.qrDetected } : { barcode: payload.barcode })
      }
    });
    if (!matchedProduct) {
      unknownCode = true;
    } else if (device.product_id && matchedProduct.id !== device.product_id) {
      conflictDetected = true;
    }
  }

  if (!unknownCode && !matchedProduct && (activeCalibration?.product_id || device.product_id)) {
    matchedProduct = await tenantRepo.findProductById(
      businessId,
      activeCalibration?.product_id || device.product_id,
      { activeOnly: true }
    );
  }

  let estimatedUnits = null;
  let confidence = 0.25;

  if (unknownCode) {
    estimatedUnits = 0;
    confidence = 0.2;
  } else if (activeCalibration && Number(activeCalibration.unit_weight_kg) > 0) {
    const absDelta = Math.abs(weightDelta);
    const threshold = Number(activeCalibration.min_change_threshold_kg || 0.08);
    if (absDelta >= threshold) {
      estimatedUnits = Math.max(1, Math.round(absDelta / Number(activeCalibration.unit_weight_kg)));
      confidence = stable ? 0.72 : 0.42;
      if (conflictDetected) {
        confidence = 0.35;
      } else if (!stable) {
        confidence = 0.42;
      } else if (matchedProduct && codeProvided) {
        const codeMatches =
          (payload.qrDetected && matchedProduct.qr_code === payload.qrDetected) ||
          (payload.barcode && matchedProduct.barcode === payload.barcode);
        confidence = codeMatches ? 0.94 : 0.55;
      }
    } else {
      estimatedUnits = 0;
      confidence = 0.5;
    }
  }

  const originPrefix = eventOrigin === 'simulation' ? '[SIMULACIÓN] ' : '';
  let defaultNote = activeCalibration
    ? `${originPrefix}Lectura capturada; sujeta a revisión humana.`
    : `${originPrefix}Dispositivo sin calibración vigente; requiere calibración y revisión humana.`;

  if (unknownCode) {
    defaultNote = `${originPrefix}Código QR/barras desconocido (${payload.qrDetected || payload.barcode || 'N/A'}); no coincide con el catálogo.`;
  } else if (conflictDetected) {
    defaultNote = `${originPrefix}Conflicto detectado entre código visual y producto calibrado en estante; revisión obligatoria.`;
  } else if (!stable) {
    defaultNote = `${originPrefix}Lectura inestable en celda HX711 (dispersión ${spreadKg} kg > 0.03 kg); requiere confirmación manual.`;
  }

  const finalConfidence =
    unknownCode || conflictDetected || !stable
      ? Math.min(confidence, payload.visualConfidence ?? confidence)
      : payload.visualConfidence ?? confidence;

  // Never alter inventory directly on raw IoT events: keep pending_review for human validation
  const createdEvent = await models.DeviceEvent.create({
    business_id: businessId,
    device_id: device.id,
    product_id: unknownCode ? null : matchedProduct?.id || null,
    event_code: eventCode,
    event_key: eventKey,
    weight_before_kg: weightBefore,
    weight_value_kg: stabilizedKg,
    weight_delta_kg: weightDelta,
    estimated_units: estimatedUnits,
    barcode: payload.barcode || null,
    qr_detected: payload.qrDetected || null,
    camera_evidence_note: payload.cameraEvidenceNote || defaultNote,
    event_origin: eventOrigin,
    simulation_scenario: scenario,
    confidence: finalConfidence,
    status: 'pending_review',
    captured_at: new Date()
  });

  await models.Alert.create({
    business_id: businessId,
    product_id: unknownCode ? null : matchedProduct?.id || null,
    device_event_id: createdEvent.id,
    alert_type: 'iot_review',
    severity: unknownCode || conflictDetected || !activeCalibration ? 'warning' : 'medium',
    status: 'active',
    rule_description: unknownCode
      ? 'Código desconocido en lectura IoT'
      : conflictDetected
        ? 'Conflicto de lectura peso/código'
        : !stable
          ? 'Lectura de peso inestable'
          : activeCalibration
            ? 'Verificación cámara y peso'
            : 'Sensor sin calibración',
    message: `Evento IoT ${eventCode} (${device.device_code}) [${eventOrigin}] pendiente de revisión (${weightDelta} kg).`
  });

  return {
    idempotentReplay: false,
    stockModified: false,
    origin: eventOrigin,
    simulationScenario: scenario,
    stable,
    unknownCode,
    conflictDetected,
    calibrated: Boolean(activeCalibration),
    event: (await listEvents(businessId)).find(e => e.id === createdEvent.id)
  };
}

async function reviewEvent(businessId, eventId, actorUser, payload) {
  const { withTransactionRetry } = require('../../utils/withTransactionRetry');
  const isMysql = models.sequelize.getDialect() === 'mysql';

  const txResult = await withTransactionRetry(async (transaction) => {
    const lockOpt = isMysql ? { lock: transaction.LOCK.UPDATE } : {};
    const event = await models.DeviceEvent.findOne({
      where: { id: eventId, business_id: businessId },
      ...lockOpt,
      transaction
    });
    if (!event) throw AppError.notFound('Evento IoT no encontrado.');
    if (event.status !== 'pending_review') {
      throw AppError.conflict(
        `El evento ${event.event_code} ya fue revisado (${event.status}).`,
        null,
        'EVENT_ALREADY_REVIEWED'
      );
    }

    const resolveAlertsForEvent = async () => {
      await models.Alert.update(
        { status: 'resolved', resolved_by: actorUser.id, resolved_at: new Date() },
        {
          where: {
            business_id: businessId,
            alert_type: 'iot_review',
            status: 'active',
            [models.Sequelize.Op.or]: [
              { device_event_id: event.id },
              { message: { [Op.like]: `%${event.event_code}%` } }
            ]
          },
          transaction
        }
      );
    };

    if (payload.action === 'reject') {
      await event.update(
        {
          status: 'rejected',
          reviewed_by: actorUser.id,
          reviewed_at: new Date()
        },
        { transaction }
      );

      await recordAudit({
        businessId,
        userId: actorUser.id,
        action: 'REJECT_IOT_EVENT',
        entityType: 'device_event',
        entityId: event.id,
        afterData: {
          eventCode: event.event_code,
          origin: event.event_origin || 'simulation',
          notes: payload.notes || ''
        },
        transaction
      });

      await resolveAlertsForEvent();

      return {
        stockModified: false,
        movement: null,
        eventId: event.id
      };
    }

    // Approve -> transactional inventory movement inside same transaction (IOT-02)
    if (!event.product_id) {
      throw AppError.badRequest('No se puede aprobar un evento sin producto asociado.');
    }

    const device = await models.IotDevice.findOne({
      where: { id: event.device_id, business_id: businessId },
      transaction
    });

    const inferredType = Number(event.weight_delta_kg || 0) >= 0 ? 'ENTRY' : 'EXIT';
    const movementType = payload.movementType || inferredType;
    const quantity = payload.quantity || Math.max(1, Math.abs(Number(event.estimated_units || 1)));

    const movResult = await movementService.createMovement(
      businessId,
      actorUser,
      {
        productId: event.product_id,
        locationId: device?.location_id,
        type: movementType,
        quantity,
        source: 'iot',
        reason: `Evento IoT ${event.event_code} [${event.event_origin || 'simulation'}] aprobado por ${actorUser.fullName}`,
        referenceCode: event.event_code,
        notes: payload.notes || event.camera_evidence_note || '',
        idempotencyKey: `iot-approve-${event.id}`
      },
      transaction
    );

    await event.update(
      {
        status: 'approved',
        reviewed_by: actorUser.id,
        reviewed_at: new Date(),
        movement_id: movResult.movement.id
      },
      { transaction }
    );

    await resolveAlertsForEvent();

    return {
      stockModified: true,
      movement: movResult.movement,
      eventId: event.id
    };
  });

  return {
    stockModified: txResult.stockModified,
    ...(txResult.movement ? { movement: txResult.movement } : {}),
    event: (await listEvents(businessId)).find(e => e.id === txResult.eventId)
  };
}

module.exports = {
  getOverview,
  listDevices,
  registerDevice,
  listCalibrations,
  saveCalibration,
  listEvents,
  ingestDeviceEvent,
  reviewEvent
};
