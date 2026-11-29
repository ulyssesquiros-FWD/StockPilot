const AppError = require('../utils/AppError');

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
    const hasAny = requiredPermissions.some(perm => userPermissions.has(perm));
    if (!hasAny) {
      return next(
        AppError.forbidden('No cuenta con los permisos requeridos para ejecutar esta operación.')
      );
    }
    return next();
  };
}

module.exports = {
  requireRoles,
  requirePermission
};
