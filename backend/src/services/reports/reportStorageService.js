const fs = require('fs');
const path = require('path');
const { Op } = require('sequelize');
const AppError = require('../../utils/AppError');
const models = require('../../models');

const DEFAULT_PRIVATE_STORAGE_ROOT = path.resolve(__dirname, '../../../storage/private_reports');
const ALLOWED_EXTENSIONS = new Set(['pdf', 'xlsx', 'csv']);

function getPrivateStorageRoot() {
  const customDir = String(process.env.PRIVATE_REPORTS_DIR || '').trim();
  return customDir ? path.resolve(customDir) : DEFAULT_PRIVATE_STORAGE_ROOT;
}
const MIME_BY_FORMAT = {
  pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv; charset=utf-8'
};

function getReportTtlMs() {
  const hours = Number.parseFloat(process.env.AI_REPORT_TTL_HOURS || '24');
  const safeHours = Number.isFinite(hours) && hours > 0 ? Math.min(168, hours) : 24;
  return safeHours * 60 * 60 * 1000;
}

function resolveTenantFilePath(businessId, reportUuid, format) {
  const ext = String(format || '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw AppError.badRequest('Formato de archivo no permitido.', null, 'REPORT_FORMAT_INVALID');
  }
  const safeBiz = String(Number(businessId));
  const safeUuid = String(reportUuid || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeUuid) {
    throw AppError.badRequest('Identificador de reporte inválido.');
  }
  const tenantDir = path.resolve(getPrivateStorageRoot(), safeBiz);
  const fullPath = path.resolve(tenantDir, `${safeUuid}.${ext}`);
  if (!fullPath.startsWith(tenantDir + path.sep) && fullPath !== tenantDir) {
    throw AppError.forbidden('Ruta de almacenamiento inválida.');
  }
  return { tenantDir, fullPath, ext };
}

async function savePrivateFile({ businessId, reportUuid, format, buffer }) {
  const { tenantDir, fullPath, ext } = resolveTenantFilePath(businessId, reportUuid, format);
  await fs.promises.mkdir(tenantDir, { recursive: true });
  await fs.promises.writeFile(fullPath, buffer);
  const stat = await fs.promises.stat(fullPath);

  return {
    storagePath: path.relative(getPrivateStorageRoot(), fullPath),
    absolutePath: fullPath,
    sizeBytes: stat.size,
    mimeType: MIME_BY_FORMAT[ext]
  };
}

function resolveStoredPath(storagePath) {
  if (!storagePath || typeof storagePath !== 'string') return null;
  const rootDir = getPrivateStorageRoot();
  const resolved = path.resolve(rootDir, storagePath);
  if (!resolved.startsWith(rootDir + path.sep)) {
    return null;
  }
  return resolved;
}

async function readPrivateFile(reportRecord) {
  const format = String(reportRecord.format || '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(format)) {
    throw AppError.forbidden('Tipo de archivo no permitido para descarga.');
  }
  if (reportRecord.expires_at && new Date(reportRecord.expires_at).getTime() <= Date.now()) {
    await reportRecord.update({ status: 'expired' }).catch(() => {});
    throw new AppError('El enlace del reporte ha expirado. Solicita generar uno nuevo.', 410, 'REPORT_EXPIRED');
  }
  const fullPath = resolveStoredPath(reportRecord.storage_path);
  if (!fullPath || !fs.existsSync(fullPath)) {
    throw AppError.notFound('El archivo físico del reporte ya no se encuentra disponible.');
  }
  return await fs.promises.readFile(fullPath);
}

async function cleanupExpiredReports() {
  const now = new Date();
  const expired = await models.AiGeneratedReport.findAll({
    where: {
      status: 'completed',
      expires_at: { [Op.lt]: now }
    },
    limit: 50
  });

  let cleaned = 0;
  for (const rep of expired) {
    const fullPath = resolveStoredPath(rep.storage_path);
    if (fullPath && fs.existsSync(fullPath)) {
      await fs.promises.unlink(fullPath).catch(() => {});
    }
    await rep.update({ status: 'expired' }).catch(() => {});
    cleaned += 1;
  }
  return cleaned;
}

module.exports = {
  getPrivateStorageRoot,
  PRIVATE_STORAGE_ROOT: getPrivateStorageRoot(),
  ALLOWED_EXTENSIONS,
  MIME_BY_FORMAT,
  getReportTtlMs,
  resolveTenantFilePath,
  resolveStoredPath,
  savePrivateFile,
  readPrivateFile,
  cleanupExpiredReports
};
