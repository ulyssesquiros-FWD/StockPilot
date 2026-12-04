const { CANONICAL_PERMISSIONS, PERMISSION_EQUIVALENTS, ROLE_CANONICAL_PERMISSIONS } = require('../constants/permissions');

function evaluateRolePermission(user, requiredPermission) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  const effective = new Set(user.permissions || ROLE_CANONICAL_PERMISSIONS[user.role] || []);
  if (effective.has(requiredPermission)) return true;
  const aliases = PERMISSION_EQUIVALENTS[requiredPermission] || [];
  return aliases.some((alias) => effective.has(alias));
}

function assertTenantBoundary(user, resourceBusinessId) {
  return Boolean(user && Number(user.businessId) === Number(resourceBusinessId));
}

module.exports = {
  CANONICAL_PERMISSIONS,
  evaluateRolePermission,
  assertTenantBoundary
};
