const AppError = require('../utils/AppError');
const { PERMISSION_EQUIVALENTS } = require('../constants/permissions');

function hasEffectivePermission(userPermissions, requiredPermission) {
  if (userPermissions.has(requiredPermission)) return true;
  const aliases = PERMISSION_EQUIVALENTS[requiredPermission] || [];
  return aliases.some((alias) => userPermissions.has(alias));
}

function requireRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(AppError.unauthorized());
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        AppError.forbidden(
          `Acceso denegado. El rol '${req.user.roleName || req.user.role}' no tiene autorización para esta acción.`
        )
      );
    }
    return next();
  };
}

function requirePermission(...requiredPermissions) {
  return (req, res, next) => {
    if (!req.user) {
      return next(AppError.unauthorized());
    }
    const userPermissions = new Set(req.user.permissions || []);
    const hasAny = requiredPermissions.some((perm) => hasEffectivePermission(userPermissions, perm));
    if (!hasAny) {
      return next(
        AppError.forbidden('No cuenta con los permisos requeridos para ejecutar esta operación.')
      );
    }
    return next();
  };
}

function authorize({ roles = null, permissions = null } = {}) {
  return (req, res, next) => {
    if (!req.user) {
      return next(AppError.unauthorized());
    }
    if (Array.isArray(roles) && roles.length > 0 && !roles.includes(req.user.role)) {
      return next(
        AppError.forbidden(
          `Acceso denegado. El rol '${req.user.roleName || req.user.role}' no tiene autorización para esta acción.`
        )
      );
    }
    if (Array.isArray(permissions) && permissions.length > 0) {
      const userPermissions = new Set(req.user.permissions || []);
      const ok = permissions.some((perm) => hasEffectivePermission(userPermissions, perm));
      if (!ok) {
        return next(
          AppError.forbidden('No cuenta con los permisos granulares requeridos para esta operación.')
        );
      }
    }
    return next();
  };
}

module.exports = {
  requireRoles,
  requirePermission,
  authorize
};
