const AppError = require('../../utils/AppError');
const {
  ROLE_CANONICAL_PERMISSIONS,
  PERMISSION_EQUIVALENTS
} = require('../../constants/permissions');

function getUserEffectivePermissions(user) {
  const role = String(user?.role || '').toLowerCase();
  const base = Array.isArray(user?.permissions) && user.permissions.length > 0
    ? user.permissions
    : (ROLE_CANONICAL_PERMISSIONS[role] || []);

  const expanded = new Set(base);
  for (const perm of base) {
    const eq = PERMISSION_EQUIVALENTS[perm];
    if (Array.isArray(eq)) {
      eq.forEach(p => expanded.add(p));
    }
  }
  return expanded;
}

function hasAllPermissions(user, requiredPermissions = []) {
  if (!user || !user.role) return false;
  if (String(user.role).toLowerCase() === 'admin') return true;
  const effective = getUserEffectivePermissions(user);
  return requiredPermissions.every(perm => effective.has(perm));
}

function assertCanGenerateReport(user, reportDef) {
  if (!reportDef) {
    throw AppError.badRequest('Tipo de reporte no reconocido o no autorizado en el catálogo.', null, 'REPORT_TYPE_INVALID');
  }
  const required = reportDef.requiredPermissions || ['reports:read'];
  if (!hasAllPermissions(user, required)) {
    throw AppError.forbidden(
      `Tu rol '${user?.role || 'desconocido'}' no tiene permiso para generar "${reportDef.title}".`,
      'REPORT_PERMISSION_DENIED'
    );
  }
}

function assertCanAccessReportRecord(reportRecord, businessId, user, reportDef = null) {
  if (!reportRecord) {
    throw AppError.notFound('Reporte no encontrado.');
  }
  if (Number(reportRecord.business_id) !== Number(businessId)) {
    throw AppError.forbidden('Acceso denegado: el reporte pertenece a otra empresa.', 'REPORT_TENANT_FORBIDDEN');
  }

  const role = String(user?.role || '').toLowerCase();
  const isOwner = Number(reportRecord.user_id) === Number(user?.id);
  const canAuditAll = role === 'admin' || role === 'auditor';

  if (!isOwner && !canAuditAll) {
    throw AppError.forbidden('Solo el propietario del reporte o un administrador/auditor puede descargarlo.', 'REPORT_OWNER_FORBIDDEN');
  }

  if (reportDef) {
    assertCanGenerateReport(user, reportDef);
  }
}

module.exports = {
  getUserEffectivePermissions,
  hasAllPermissions,
  assertCanGenerateReport,
  assertCanAccessReportRecord
};
