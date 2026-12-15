const crypto = require('crypto');
const { Op } = require('sequelize');
const models = require('../../models');
const AppError = require('../../utils/AppError');
const { recordAudit } = require('../auditService');
const { generateReportBuffer } = require('../reports/reportGenerator');
const { savePrivateFile, readPrivateFile, getReportTtlMs } = require('../reports/reportStorageService');
const { invokeModel, getAiRuntimeConfig } = require('../agents/aiProviderAdapter');

const MIME_BY_FORMAT = {
  pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv; charset=utf-8'
};

function formatCostaRicaDateTime(date = new Date()) {
  try {
    return new Intl.DateTimeFormat('es-CR', {
      timeZone: 'America/Costa_Rica',
      dateStyle: 'short',
      timeStyle: 'short'
    }).format(date instanceof Date ? date : new Date(date));
  } catch {
    return new Date(date).toISOString();
  }
}

async function generateWarehouseReport(businessId, warehouseId, actorUser, payload = {}) {
  const warehouse = await models.Location.findOne({
    where: { id: warehouseId, business_id: businessId }
  });
  if (!warehouse) {
    throw AppError.notFound('Bodega no encontrada en esta empresa.');
  }

  const business = await models.Business.findByPk(businessId, { attributes: ['id', 'name'] });
  const format = String(payload.format || 'pdf').toLowerCase();
  if (!['pdf', 'xlsx', 'csv'].includes(format)) {
    throw AppError.badRequest('Formato inválido. Use pdf, xlsx o csv.', null, 'REPORT_FORMAT_INVALID');
  }

  const startDate = payload.startDate ? new Date(payload.startDate) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const endDate = payload.endDate ? new Date(payload.endDate) : new Date();
  const dateFilter = { [Op.between]: [startDate, endDate] };

  const movementWhere = {
    business_id: businessId,
    warehouse_id: warehouse.id,
    detected_at: dateFilter
  };
  if (payload.productId) movementWhere.product_id = Number(payload.productId);
  if (payload.movementType) movementWhere.movement_type = String(payload.movementType).toUpperCase();
  if (payload.validationStatus) movementWhere.validation_status = String(payload.validationStatus);

  const includeSensorEvents = payload.includeSensorEvents !== false;
  const includeCameraEvents = payload.includeCameraEvents !== false;
  const includeIncidents = payload.includeIncidents !== false;

  const [movements, readings, inspections, sessions, devices] = await Promise.all([
    models.WarehouseSimulatedMovement.findAll({
      where: movementWhere,
      include: [
        { model: models.Product, as: 'product', attributes: ['id', 'sku', 'name'] },
        { model: models.Location, as: 'location', attributes: ['id', 'code', 'name'] }
      ],
      order: [['detected_at', 'DESC']],
      limit: 500
    }),
    (includeSensorEvents || includeCameraEvents)
      ? models.WarehouseSensorReading.findAll({
          where: {
            business_id: businessId,
            warehouse_id: warehouse.id,
            captured_at: dateFilter,
            ...(includeSensorEvents && !includeCameraEvents ? { reading_type: 'weight' } : {}),
            ...(!includeSensorEvents && includeCameraEvents ? { reading_type: 'camera' } : {})
          },
          order: [['captured_at', 'DESC']],
          limit: 500
        })
      : Promise.resolve([]),
    models.WarehouseAgentInspection.findAll({
      where: { business_id: businessId, warehouse_id: warehouse.id, inspected_at: dateFilter },
      order: [['inspected_at', 'DESC']],
      limit: 300
    }),
    models.WarehouseMonitoringSession.findAll({
      where: { business_id: businessId, warehouse_id: warehouse.id, started_at: dateFilter },
      order: [['started_at', 'DESC']],
      limit: 100
    }),
    models.IotDevice.findAll({
      where: { business_id: businessId },
      attributes: ['id', 'device_code', 'camera_code', 'status']
    })
  ]);

  const entriesCount = movements.filter(m => m.movement_type === 'ENTRY' && m.validation_status === 'verified').length;
  const exitsCount = movements.filter(m => m.movement_type === 'EXIT' && m.validation_status === 'verified').length;
  const incidentsCount = movements.filter(m => ['discrepancy', 'requires_review', 'device_error', 'undetermined'].includes(m.validation_status)).length;
  const activeSecondsTotal = sessions.reduce((acc, s) => acc + Number(s.duration_seconds || 0), 0);
  const productsSet = new Set(movements.map(m => m.product?.sku).filter(Boolean));
  const okInspections = inspections.filter(i => i.classification === 'correcta').length;
  const anomalyInspections = inspections.filter(i => ['inconsistencia_detectada', 'error_dispositivo', 'requiere_verificacion'].includes(i.classification)).length;

  const errorReadings = readings.filter(r => r.device_status === 'offline' || r.quality_label?.includes('error') || r.quality_label?.includes('drift'));
  const silentCycles = movements.filter(m => m.movement_type === 'NO_CHANGE').length;

  let aiNarrative = null;
  if (payload.includeAiSummary && getAiRuntimeConfig().enabled) {
    try {
      const aiRes = await invokeModel({
        businessId,
        userId: actorUser.id,
        roleCode: actorUser.role,
        feature: 'warehouse_report',
        agentCode: 'AG-07',
        systemPrompt: 'Eres un analista de operaciones de StockPilot. Resume brevemente hallazgos reales en español claro sin inventar datos.',
        userPrompt: `Bodega ${warehouse.name} en MODO SIMULACIÓN: ${movements.length} registros, ${entriesCount} entradas, ${exitsCount} salidas, ${incidentsCount} incidencias, ${inspections.length} inspecciones de agentes.`
      });
      if (aiRes?.text) aiNarrative = aiRes.text;
    } catch {
      aiNarrative = null;
    }
  }

  const simulationStamp = 'INFORME GENERADO EN MODO SIMULACIÓN';
  const executiveSummary = [
    `${simulationStamp} — Bodega ${warehouse.name} (${warehouse.code}).`,
    `Se analizaron ${movements.length} eventos simulados (${entriesCount} entradas, ${exitsCount} salidas verificadas, ${incidentsCount} incidencias/discrepancias) con ${productsSet.size} producto(s) distintos.`,
    `Los agentes inteligentes ejecutaron ${inspections.length} inspecciones (${okInspections} satisfactorias, ${anomalyInspections} anomalías) sobre ${readings.length} lecturas de sensores/cámaras simuladas.`,
    ...(aiNarrative ? [`Análisis asistente IA: ${aiNarrative}`] : [])
  ].join(' ');

  const reportColumns = [
    { key: 'movementCode', label: 'Código', width: 16 },
    { key: 'detectedAt', label: 'Fecha y Hora', width: 20 },
    { key: 'productName', label: 'Producto', width: 26 },
    { key: 'sku', label: 'SKU', width: 14 },
    { key: 'movementType', label: 'Tipo', width: 13 },
    { key: 'quantityDelta', label: 'Cantidad', type: 'number', decimals: 0, width: 12 },
    { key: 'weightBeforeKg', label: 'Peso Ant (kg)', type: 'number', decimals: 2, width: 14 },
    { key: 'weightAfterKg', label: 'Peso Nuevo (kg)', type: 'number', decimals: 2, width: 14 },
    { key: 'weightDeltaKg', label: 'Delta (kg)', type: 'number', decimals: 2, width: 12 },
    { key: 'cameraCode', label: 'Cámara', width: 16 },
    { key: 'validationStatus', label: 'Conciliación', width: 18 },
    { key: 'source', label: 'Origen', width: 14 }
  ];

  const filteredMovements = includeIncidents
    ? movements
    : movements.filter(m => m.validation_status === 'verified');

  const rows = filteredMovements.map(m => ({
    movementCode: m.movement_code,
    detectedAt: formatCostaRicaDateTime(m.detected_at),
    productName: m.product?.name || (m.camera_detected_sku === 'SKU-DESCONOCIDO' ? 'Producto no identificado' : 'N/A'),
    sku: m.product?.sku || m.camera_detected_sku || 'N/A',
    movementType: m.movement_type,
    quantityDelta: Number(m.quantity_delta || 0),
    weightBeforeKg: m.weight_before_kg !== null ? Number(m.weight_before_kg) : 0,
    weightAfterKg: m.weight_after_kg !== null ? Number(m.weight_after_kg) : 0,
    weightDeltaKg: m.weight_delta_kg !== null ? Number(m.weight_delta_kg) : 0,
    cameraCode: m.camera_code || 'N/A',
    validationStatus: m.validation_status,
    source: `${m.source} (SIMULACIÓN)`
  }));

  const dataset = {
    businessName: business?.name || 'StockPilot Empresa',
    title: `${simulationStamp} · Reporte Bodega ${warehouse.name}`,
    generatedAtLabel: formatCostaRicaDateTime(new Date()),
    periodLabel: `${formatCostaRicaDateTime(startDate)} - ${formatCostaRicaDateTime(endDate)}`,
    filtersLabel: [
      `Bodega=${warehouse.code}`,
      payload.productId ? `ProductoID=${payload.productId}` : null,
      payload.movementType ? `Tipo=${payload.movementType}` : null,
      payload.validationStatus ? `Validación=${payload.validationStatus}` : null
    ].filter(Boolean).join(' · '),
    recordCount: rows.length,
    executiveSummary,
    kpis: [
      { label: 'Modo de operación', value: simulationStamp },
      { label: 'Tiempo vigilancia acumulada (s)', value: activeSecondsTotal },
      { label: 'Entradas verificadas', value: entriesCount },
      { label: 'Salidas verificadas', value: exitsCount },
      { label: 'Incidencias / Discrepancias', value: incidentsCount },
      { label: 'Inspecciones de agentes', value: inspections.length },
      { label: 'Lecturas sensores / cámaras', value: readings.length },
      { label: 'Eventos de error técnico', value: errorReadings.length },
      { label: 'Ciclos estables sin cambios', value: silentCycles }
    ],
    mainSheetName: 'Movimientos Simulados',
    columns: reportColumns,
    rows,
    secondarySheets: [
      {
        name: 'Analisis de Agentes',
        columns: [
          { key: 'agentCode', label: 'Agente', width: 12 },
          { key: 'agentRole', label: 'Rol', width: 24 },
          { key: 'classification', label: 'Clasificación', width: 24 },
          { key: 'confidence', label: 'Confianza', type: 'number', decimals: 2, width: 12 },
          { key: 'recommendation', label: 'Recomendación', width: 45 },
          { key: 'inspectedAt', label: 'Fecha', width: 20 }
        ],
        rows: inspections.map(i => ({
          agentCode: i.agent_code,
          agentRole: i.agent_role,
          classification: i.classification,
          confidence: i.confidence !== null ? Number(i.confidence) : 0,
          recommendation: i.recommendation,
          inspectedAt: formatCostaRicaDateTime(i.inspected_at)
        }))
      },
      {
        name: 'Lecturas y Estado Tecnico',
        columns: [
          { key: 'capturedAt', label: 'Fecha y Hora', width: 20 },
          { key: 'readingType', label: 'Tipo', width: 12 },
          { key: 'sensorCode', label: 'Sensor / Cámara', width: 20 },
          { key: 'deviceStatus', label: 'Estado', width: 14 },
          { key: 'qualityLabel', label: 'Calidad', width: 20 },
          { key: 'source', label: 'Procedencia', width: 16 }
        ],
        rows: readings.map(r => ({
          capturedAt: formatCostaRicaDateTime(r.captured_at),
          readingType: r.reading_type,
          sensorCode: r.sensor_code,
          deviceStatus: r.device_status,
          qualityLabel: r.quality_label,
          source: `${r.source} (SIMULACIÓN)`
        }))
      }
    ],
    observations: [
      `${simulationStamp}: Ningún evento simulado modificó balances físicos ni Kardex de producción.`,
      `Dispositivos registrados: ${devices.length} nodos (${devices.filter(d => d.camera_code).length} con cámara asociada).`,
      `Sesiones registradas en el rango: ${sessions.length} · Anomalías detectadas por agentes: ${anomalyInspections}.`
    ],
    dataSources: [
      'StockPilot Smart Warehouse Simulation (warehouse_simulated_movements)',
      'Lecturas simuladas (warehouse_sensor_readings)',
      'Inspecciones deterministas de agentes (warehouse_agent_inspections)'
    ],
    limitations: `${simulationStamp}. Hardware físico ESP32/HX711 no conectado; valores generados por adaptador SimulationHardwareAdapter.`
  };

  const buffer = generateReportBuffer(format, dataset);
  const reportUuid = `whrep_${crypto.randomUUID().replace(/-/g, '').slice(0, 18)}`;
  const dateSlug = new Date().toISOString().slice(0, 10);
  const fileName = `stockpilot-bodega-${warehouse.code.toLowerCase()}-simulacion-${dateSlug}.${format}`;

  const saved = await savePrivateFile({
    businessId,
    reportUuid,
    format,
    buffer
  });

  const expiresAt = new Date(Date.now() + getReportTtlMs());
  const record = await models.AiGeneratedReport.create({
    report_uuid: reportUuid,
    business_id: businessId,
    user_id: actorUser.id,
    report_type: 'warehouse_smart_monitoring',
    title: `Reporte Bodega Inteligente (${warehouse.code}) · ${simulationStamp}`,
    format,
    status: 'completed',
    filters_json: JSON.stringify({
      warehouseId: warehouse.id,
      warehouseCode: warehouse.code,
      mode: 'simulation',
      ...payload
    }),
    summary_json: JSON.stringify({
      simulationStamp,
      warehouseId: warehouse.id,
      warehouseName: warehouse.name,
      executiveSummary,
      kpis: dataset.kpis,
      periodLabel: dataset.periodLabel
    }),
    file_name: fileName,
    storage_path: saved.storagePath,
    mime_type: MIME_BY_FORMAT[format],
    file_size_bytes: saved.sizeBytes,
    record_count: rows.length,
    expires_at: expiresAt
  });

  await recordAudit({
    businessId,
    userId: actorUser.id,
    action: 'GENERATE_WAREHOUSE_REPORT',
    entityType: 'warehouse_report',
    entityId: record.id,
    afterData: {
      reportUuid,
      warehouseId: warehouse.id,
      format,
      simulationMode: true,
      records: rows.length
    }
  });

  return {
    id: record.report_uuid,
    numericId: record.id,
    warehouseId: warehouse.id,
    warehouseName: warehouse.name,
    title: record.title,
    format: record.format,
    status: record.status,
    simulationStamp,
    fileName: record.file_name,
    mimeType: record.mime_type,
    fileSizeBytes: record.file_size_bytes,
    recordCount: record.record_count,
    executiveSummary,
    kpis: dataset.kpis,
    downloadUrl: `/api/v1/iot/warehouses/${warehouse.id}/reports/${record.report_uuid}/download`,
    expiresAt: record.expires_at,
    createdAt: record.createdAt || record.created_at
  };
}

async function listWarehouseReports(businessId, warehouseId) {
  const rows = await models.AiGeneratedReport.findAll({
    where: {
      business_id: businessId,
      report_type: 'warehouse_smart_monitoring'
    },
    order: [['createdAt', 'DESC'], ['id', 'DESC']],
    limit: 30
  });

  return rows
    .filter(r => {
      try {
        const filters = r.filters_json ? JSON.parse(r.filters_json) : {};
        return Number(filters.warehouseId) === Number(warehouseId);
      } catch {
        return false;
      }
    })
    .map(r => {
      let summary = {};
      try {
        summary = r.summary_json ? JSON.parse(r.summary_json) : {};
      } catch {
        summary = {};
      }
      return {
        id: r.report_uuid,
        title: r.title,
        format: r.format,
        status: r.status,
        fileName: r.file_name,
        fileSizeBytes: r.file_size_bytes,
        recordCount: r.record_count,
        simulationStamp: summary.simulationStamp || 'INFORME GENERADO EN MODO SIMULACIÓN',
        executiveSummary: summary.executiveSummary || '',
        downloadUrl: `/api/v1/iot/warehouses/${warehouseId}/reports/${r.report_uuid}/download`,
        createdAt: r.createdAt || r.created_at
      };
    });
}

async function downloadWarehouseReport(businessId, warehouseId, reportUuid, actorUser) {
  const record = await models.AiGeneratedReport.findOne({
    where: {
      business_id: businessId,
      report_uuid: reportUuid,
      report_type: 'warehouse_smart_monitoring'
    }
  });
  if (!record) {
    throw AppError.notFound('Reporte de bodega no encontrado o no pertenece a su empresa.');
  }

  let filters = {};
  try {
    filters = record.filters_json ? JSON.parse(record.filters_json) : {};
  } catch {
    filters = {};
  }
  if (Number(filters.warehouseId) !== Number(warehouseId)) {
    throw AppError.notFound('El reporte no corresponde a la bodega indicada.');
  }

  const buffer = await readPrivateFile(record);
  await record.update({
    download_count: Number(record.download_count || 0) + 1,
    last_downloaded_at: new Date()
  });

  await recordAudit({
    businessId,
    userId: actorUser.id,
    action: 'DOWNLOAD_WAREHOUSE_REPORT',
    entityType: 'warehouse_report',
    entityId: record.id,
    afterData: { reportUuid, format: record.format }
  });

  return {
    buffer,
    fileName: record.file_name,
    mimeType: record.mime_type || MIME_BY_FORMAT[record.format] || 'application/octet-stream'
  };
}

module.exports = {
  generateWarehouseReport,
  listWarehouseReports,
  downloadWarehouseReport
};
