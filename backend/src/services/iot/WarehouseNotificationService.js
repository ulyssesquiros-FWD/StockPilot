const { Op } = require('sequelize');
const models = require('../../models');
const emailService = require('../email/emailService');
const { publishWarehouseEvent } = require('./warehouseEvents');

/**
 * WarehouseNotificationService
 * Change-only periodic summary notifications & critical immediate alerts.
 * Strictly follows:
 * - Zero notification emitted when zero movements/discrepancies occurred since last summary.
 * - Deterministic deduplication key per (business_id, warehouse_id, event window).
 * - Email dispatched ONLY when SMTP is configured and enabled on warehouse config.
 */
async function createImmediateCriticalAlert({
  businessId,
  warehouseName,
  productId = null,
  severity = 'warning',
  ruleDescription,
  message,
  transaction = null
}) {
  const alert = await models.Alert.create(
    {
      business_id: businessId,
      product_id: productId || null,
      alert_type: 'iot_review',
      severity,
      status: 'active',
      rule_description: ruleDescription || `[SIMULACIÓN] Vigilancia ${warehouseName}`,
      message: `[SIMULACIÓN] ${warehouseName}: ${message}`
    },
    { transaction }
  );

  publishWarehouseEvent(businessId, 'warehouse_alert', {
    warehouseName,
    severity,
    message: alert.message,
    alertId: alert.id
  });

  return alert;
}

async function dispatchPeriodicChangeSummary({ businessId, warehouseId, forceManualCheck = false }) {
  const config = await models.WarehouseMonitoringConfig.findOne({
    where: { business_id: businessId, warehouse_id: warehouseId }
  });
  const warehouse = await models.Location.findOne({
    where: { id: warehouseId, business_id: businessId },
    attributes: ['id', 'code', 'name']
  });
  if (!config || !warehouse) {
    return { dispatched: false, reason: 'warehouse_not_configured' };
  }

  if (!config.is_active && !forceManualCheck) {
    return { dispatched: false, reason: 'monitoring_inactive' };
  }

  const lastEventId = Number(config.last_notified_event_id || 0);
  const newEvents = await models.WarehouseSimulatedMovement.findAll({
    where: {
      business_id: businessId,
      warehouse_id: warehouseId,
      id: { [Op.gt]: lastEventId },
      notified_in_batch_id: null,
      movement_type: { [Op.in]: ['ENTRY', 'EXIT', 'DISCREPANCY', 'ERROR'] }
    },
    include: [{ model: models.Product, as: 'product', attributes: ['id', 'sku', 'name'] }],
    order: [['id', 'ASC']]
  });

  if (newEvents.length === 0) {
    return { dispatched: false, reason: 'no_changes', checkedAt: new Date().toISOString() };
  }

  const maxEventId = Number(newEvents[newEvents.length - 1].id);
  const notificationKey = `wh-${warehouseId}-from-${lastEventId}-to-${maxEventId}`;

  // Duplicate guard across concurrent timers/requests
  const existingBatch = await models.WarehouseNotificationBatch.findOne({
    where: { business_id: businessId, notification_key: notificationKey }
  });
  if (existingBatch) {
    return {
      dispatched: false,
      duplicatePrevented: true,
      reason: 'already_notified',
      batch: existingBatch
    };
  }

  let entriesUnits = 0;
  let exitsUnits = 0;
  let discrepanciesCount = 0;
  let alertsCount = 0;

  const productSummaryMap = new Map();
  for (const ev of newEvents) {
    const label = ev.product?.name || ev.camera_detected_sku || 'Producto no identificado';
    if (!productSummaryMap.has(label)) {
      productSummaryMap.set(label, { product: label, entries: 0, exits: 0, discrepancies: 0 });
    }
    const bucket = productSummaryMap.get(label);
    const absDelta = Math.abs(Number(ev.quantity_delta || 0));

    if (ev.movement_type === 'ENTRY' && ev.validation_status === 'verified') {
      entriesUnits += absDelta;
      bucket.entries += absDelta;
    } else if (ev.movement_type === 'EXIT' && ev.validation_status === 'verified') {
      exitsUnits += absDelta;
      bucket.exits += absDelta;
    } else {
      discrepanciesCount += 1;
      alertsCount += 1;
      bucket.discrepancies += 1;
    }
  }

  const lines = [];
  for (const b of productSummaryMap.values()) {
    if (b.entries > 0) lines.push(`${b.entries} unidades de ${b.product} ingresaron.`);
    if (b.exits > 0) lines.push(`${b.exits} unidades de ${b.product} salieron.`);
    if (b.discrepancies > 0) lines.push(`${b.discrepancies} discrepancia(s) o incidencia(s) en ${b.product} requieren revisión.`);
  }

  const windowStart = new Date(newEvents[0].detected_at || Date.now());
  const windowEnd = new Date();
  const modeLabel = config.operating_mode === 'physical' ? 'Físico' : 'Simulación';
  const summaryTitle = `${warehouse.name} — Cambios detectados`;
  const summaryBody = [
    `Durante el último período (${lines.length > 0 ? newEvents.length : 0} eventos):`,
    ...lines.map(l => `• ${l}`),
    `Estado de vigilancia: ${config.is_active ? 'Activa' : 'Inactiva'} · Modo: ${modeLabel}.`,
    'Acceso directo: /bodega-inteligente'
  ].join('\n');

  const channels = ['in_app', 'sse'];
  let emailSent = false;

  if (config.email_notifications_enabled && emailService.isSmtpConfigured()) {
    const adminMembership = await models.BusinessUserRole.findOne({
      where: { business_id: businessId, status: 'active' },
      include: [
        { model: models.Role, as: 'role', where: { code: { [Op.in]: ['admin', 'manager'] } } },
        { model: models.User, as: 'user', where: { active: true }, attributes: ['id', 'email', 'full_name'] }
      ]
    });
    if (adminMembership?.user?.email) {
      const mailRes = await emailService.sendEmail({
        to: adminMembership.user.email,
        subject: `[StockPilot ${modeLabel}] ${summaryTitle}`,
        text: summaryBody,
        html: `<pre style="font-family:sans-serif;white-space:pre-wrap">${summaryBody}</pre>`,
        meta: { template: 'warehouse_periodic_summary', warehouseId }
      }).catch(() => ({ sent: false }));
      if (mailRes?.sent) {
        emailSent = true;
        channels.push('smtp_email');
      }
    }
  }

  let batch;
  try {
    batch = await models.sequelize.transaction(async (transaction) => {
      const created = await models.WarehouseNotificationBatch.create(
        {
          business_id: businessId,
          warehouse_id: warehouseId,
          session_id: config.active_session_id || null,
          notification_key: notificationKey,
          window_start: windowStart,
          window_end: windowEnd,
          last_event_id: maxEventId,
          movements_count: newEvents.length,
          entries_units: Number(entriesUnits.toFixed(3)),
          exits_units: Number(exitsUnits.toFixed(3)),
          discrepancies_count: discrepanciesCount,
          alerts_count: alertsCount,
          summary_title: summaryTitle,
          summary_body: summaryBody,
          details_json: JSON.stringify(Array.from(productSummaryMap.values())),
          channels_json: JSON.stringify(channels),
          email_sent: emailSent
        },
        { transaction }
      );

      await models.WarehouseSimulatedMovement.update(
        { notified_in_batch_id: created.id },
        {
          where: {
            business_id: businessId,
            warehouse_id: warehouseId,
            id: { [Op.in]: newEvents.map(e => e.id) }
          },
          transaction
        }
      );

      const nextNotificationAt = new Date(
        Date.now() + Math.max(1, Number(config.notification_interval_min || 5)) * 60 * 1000
      );

      await config.update(
        {
          last_notification_at: windowEnd,
          last_notified_event_id: maxEventId,
          next_notification_at: config.is_active ? nextNotificationAt : null
        },
        { transaction }
      );

      return created;
    });
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      const raced = await models.WarehouseNotificationBatch.findOne({
        where: { business_id: businessId, notification_key: notificationKey }
      });
      return { dispatched: false, duplicatePrevented: true, reason: 'already_notified', batch: raced };
    }
    throw err;
  }

  publishWarehouseEvent(businessId, 'warehouse_notification', {
    warehouseId,
    warehouseName: warehouse.name,
    batchId: batch.id,
    summaryTitle: batch.summary_title,
    movementsCount: batch.movements_count
  });

  return {
    dispatched: true,
    batch
  };
}

async function listNotificationBatches(businessId, { warehouseId = null, unreadOnly = false, limit = 25 } = {}) {
  const where = { business_id: businessId };
  if (warehouseId) where.warehouse_id = warehouseId;
  if (unreadOnly) where.read_at = null;

  const rows = await models.WarehouseNotificationBatch.findAll({
    where,
    include: [{ model: models.Location, as: 'warehouse', attributes: ['id', 'code', 'name'] }],
    order: [['createdAt', 'DESC'], ['id', 'DESC']],
    limit: Math.min(100, Math.max(1, Number(limit || 25)))
  });

  return rows.map(b => ({
    id: b.id,
    warehouseId: b.warehouse_id,
    warehouseCode: b.warehouse?.code || '',
    warehouseName: b.warehouse?.name || '',
    summaryTitle: b.summary_title,
    summaryBody: b.summary_body,
    movementsCount: b.movements_count,
    entriesUnits: Number(b.entries_units),
    exitsUnits: Number(b.exits_units),
    discrepanciesCount: b.discrepancies_count,
    alertsCount: b.alerts_count,
    emailSent: Boolean(b.email_sent),
    channels: safeParseJson(b.channels_json, ['in_app']),
    details: safeParseJson(b.details_json, []),
    windowStart: b.window_start,
    windowEnd: b.window_end,
    readAt: b.read_at,
    createdAt: b.createdAt || b.created_at
  }));
}

async function markBatchRead(businessId, batchId) {
  const row = await models.WarehouseNotificationBatch.findOne({
    where: { id: batchId, business_id: businessId }
  });
  if (!row) return null;
  if (!row.read_at) {
    await row.update({ read_at: new Date() });
  }
  return row;
}

function safeParseJson(raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

module.exports = {
  createImmediateCriticalAlert,
  dispatchPeriodicChangeSummary,
  listNotificationBatches,
  markBatchRead
};
