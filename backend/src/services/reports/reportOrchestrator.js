const crypto = require('crypto');
const models = require('../../models');
const AppError = require('../../utils/AppError');
const { recordAudit } = require('../auditService');
const { getReportDefinition, listReportCatalog } = require('./reportCatalog');
const { assertCanGenerateReport, assertCanAccessReportRecord, hasAllPermissions } = require('./reportPermissionService');
const { buildAuthorizedReportDataset } = require('./reportDataService');
const { generateReportBuffer } = require('./reportGenerator');
const {
  savePrivateFile,
  readPrivateFile,
  cleanupExpiredReports,
  getReportTtlMs
} = require('./reportStorageService');

function formatReportDto(record) {
  let summary = null;
  let filters = {};
  try {
    if (record.summary_json) summary = JSON.parse(record.summary_json);
  } catch {
    summary = null;
  }
  try {
    if (record.filters_json) filters = JSON.parse(record.filters_json);
  } catch {
    filters = {};
  }

  return {
    id: record.report_uuid,
    numericId: record.id,
    reportType: record.report_type,
    title: record.title,
    format: record.format,
    status: record.status,
    fileName: record.file_name,
    mimeType: record.mime_type,
    fileSizeBytes: record.file_size_bytes,
    recordCount: record.record_count,
    periodLabel: summary?.periodLabel || filters?.period || '30d',
    executiveSummary: summary?.executiveSummary || '',
    kpis: summary?.kpis || [],
    downloadUrl: `/api/v1/ai/reports/${record.report_uuid}/download`,
    expiresAt: record.expires_at,
    downloadCount: record.download_count,
    createdAt: record.createdAt || record.created_at
  };
}

function getAuthorizedCatalogForUser(user) {
  return listReportCatalog().map(item => ({
    ...item,
    authorized: hasAllPermissions(user, item.requiredPermissions)
  }));
}

async function generateReport({ businessId, user, reportType, format = null, period = '30d', filters = {}, conversationId = null }) {
  const def = getReportDefinition(reportType);
  assertCanGenerateReport(user, def);

  const chosenFormat = String(format || def.defaultFormat || 'pdf').toLowerCase();
  if (!['pdf', 'xlsx', 'csv'].includes(chosenFormat)) {
    throw AppError.badRequest('Formato inválido. Valores permitidos: pdf, xlsx, csv.', null, 'REPORT_FORMAT_INVALID');
  }

  const business = await models.Business.findByPk(businessId, { attributes: ['id', 'name'] });
  const businessName = business?.name || user?.businessName || 'StockPilot Empresa';

  const reportUuid = `rep_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
  const timestampSlug = new Date().toISOString().slice(0, 10);
  const safeFileName = `stockpilot-${def.type.replace(/_/g, '-')}-${timestampSlug}.${chosenFormat}`;

  const record = await models.AiGeneratedReport.create({
    report_uuid: reportUuid,
    business_id: businessId,
    user_id: user.id,
    conversation_id: conversationId || null,
    report_type: def.type,
    title: def.title,
    format: chosenFormat,
    status: 'pending',
    filters_json: JSON.stringify({ period, ...filters }),
    file_name: safeFileName
  });

  try {
    await record.update({ status: 'processing' });
    // Opportunistic expired file cleanup
    await cleanupExpiredReports().catch(() => {});

    const dataset = await buildAuthorizedReportDataset({
      businessId,
      businessName,
      user,
      reportDef: def,
      period,
      filters
    });

    const buffer = generateReportBuffer(chosenFormat, dataset);
    const saved = await savePrivateFile({
      businessId,
      reportUuid,
      format: chosenFormat,
      buffer
    });

    const expiresAt = new Date(Date.now() + getReportTtlMs());
    await record.update({
      status: 'completed',
      storage_path: saved.storagePath,
      mime_type: saved.mimeType,
      file_size_bytes: saved.sizeBytes,
      record_count: Number(dataset.recordCount || 0),
      summary_json: JSON.stringify({
        periodLabel: dataset.periodLabel,
        executiveSummary: dataset.executiveSummary,
        kpis: dataset.kpis || [],
        dataSources: dataset.dataSources || []
      }),
      expires_at: expiresAt
    });

    await recordAudit({
      businessId,
      userId: user.id,
      action: 'GENERATE_AI_REPORT',
      entityType: 'ai_generated_report',
      entityId: record.id,
      afterData: {
        reportUuid,
        reportType: def.type,
        format: chosenFormat,
        status: 'completed',
        recordCount: Number(dataset.recordCount || 0)
      }
    });

    return formatReportDto(record);
  } catch (err) {
    await record.update({
      status: 'failed',
      error_message: String(err.message || 'Error generando el reporte').slice(0, 500)
    }).catch(() => {});
    throw err;
  }
}

async function getReportMetadata(businessId, user, reportId) {
  const record = await models.AiGeneratedReport.findOne({
    where: { report_uuid: String(reportId || '').trim() }
  });
  const def = record ? getReportDefinition(record.report_type) : null;
  assertCanAccessReportRecord(record, businessId, user, def);
  return formatReportDto(record);
}

async function listReportHistory(businessId, user, limit = 25) {
  const role = String(user?.role || '').toLowerCase();
  const where = { business_id: businessId };
  if (role !== 'admin' && role !== 'auditor') {
    where.user_id = user.id;
  }
  const rows = await models.AiGeneratedReport.findAll({
    where,
    order: [['created_at', 'DESC'], ['id', 'DESC']],
    limit: Math.min(100, Math.max(1, Number(limit) || 25))
  });
  return rows.map(formatReportDto);
}

async function downloadReportFile(businessId, user, reportId) {
  const record = await models.AiGeneratedReport.findOne({
    where: { report_uuid: String(reportId || '').trim() }
  });
  const def = record ? getReportDefinition(record.report_type) : null;
  assertCanAccessReportRecord(record, businessId, user, def);

  if (record.status === 'failed') {
    throw AppError.conflict('Este reporte falló durante su generación y no tiene archivo disponible.');
  }
  if (record.status === 'expired') {
    throw new AppError('El archivo de este reporte expiró. Solicita regenerarlo.', 410, 'REPORT_EXPIRED');
  }
  if (record.status !== 'completed') {
    throw AppError.conflict('El reporte aún se encuentra en procesamiento.');
  }

  const buffer = await readPrivateFile(record);
  await record.update({
    download_count: Number(record.download_count || 0) + 1,
    last_downloaded_at: new Date()
  });

  await recordAudit({
    businessId,
    userId: user.id,
    action: 'DOWNLOAD_AI_REPORT',
    entityType: 'ai_generated_report',
    entityId: record.id,
    afterData: {
      reportUuid: record.report_uuid,
      reportType: record.report_type,
      format: record.format
    }
  });

  return {
    buffer,
    fileName: record.file_name,
    mimeType: record.mime_type,
    report: formatReportDto(record)
  };
}

module.exports = {
  getAuthorizedCatalogForUser,
  generateReport,
  getReportMetadata,
  listReportHistory,
  downloadReportFile,
  formatReportDto
};
