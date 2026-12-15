/**
 * StockPilot Role-Based Access Control (RBAC) Engine
 * Official Roles:
 *  - admin (Administrador)
 *  - manager (Encargado de inventario)
 *  - operator (Operador de almacén, alias: 'employee')
 *  - purchasing (Responsable de compras)
 *  - auditor (Auditor - solo lectura y gobernanza)
 */

export const ROLES = {
  ADMIN: 'admin',
  MANAGER: 'manager',
  OPERATOR: 'operator',
  PURCHASING: 'purchasing',
  AUDITOR: 'auditor',
  EMPLOYEE: 'employee'
};

export const ROLE_LABELS = {
  admin: 'Administrador',
  manager: 'Encargado de inventario',
  operator: 'Operador de almacén',
  purchasing: 'Responsable de compras',
  auditor: 'Auditor',
  employee: 'Operador de almacén'
};

export function normalizeRole(role) {
  if (!role) return null;
  return role === ROLES.EMPLOYEE ? ROLES.OPERATOR : role;
}

const ALL_AUTHENTICATED_ROLES = [
  ROLES.ADMIN,
  ROLES.MANAGER,
  ROLES.OPERATOR,
  ROLES.PURCHASING,
  ROLES.AUDITOR
];

// Route access rules per normalized role
const ROUTE_PERMISSIONS = {
  '/dashboard': ALL_AUTHENTICATED_ROLES,
  '/productos': ALL_AUTHENTICATED_ROLES,
  '/productos/nuevo': [ROLES.ADMIN, ROLES.MANAGER],
  '/productos/:id': ALL_AUTHENTICATED_ROLES,
  '/productos/:id/editar': [ROLES.ADMIN, ROLES.MANAGER],
  '/escanear': [ROLES.ADMIN, ROLES.MANAGER, ROLES.OPERATOR],
  '/inventario': ALL_AUTHENTICATED_ROLES,
  '/categorias': [ROLES.ADMIN, ROLES.MANAGER],
  '/movimientos': ALL_AUTHENTICATED_ROLES,
  '/proveedores': [ROLES.ADMIN, ROLES.MANAGER, ROLES.PURCHASING],
  '/ordenes-reposicion': [ROLES.ADMIN, ROLES.MANAGER, ROLES.PURCHASING, ROLES.AUDITOR],
  '/alertas': ALL_AUTHENTICATED_ROLES,
  '/reportes': [ROLES.ADMIN, ROLES.MANAGER, ROLES.PURCHASING, ROLES.AUDITOR],
  '/bodega-inteligente': [ROLES.ADMIN, ROLES.MANAGER, ROLES.OPERATOR, ROLES.AUDITOR],
  '/bodega-inteligente/dispositivos': [ROLES.ADMIN, ROLES.MANAGER, ROLES.AUDITOR],
  '/bodega-inteligente/eventos': [ROLES.ADMIN, ROLES.MANAGER, ROLES.OPERATOR, ROLES.AUDITOR],
  '/bodega-inteligente/calibracion': [ROLES.ADMIN, ROLES.MANAGER],
  '/asistente-ia': ALL_AUTHENTICATED_ROLES,
  '/agentes-ia': ALL_AUTHENTICATED_ROLES,
  '/agentes-ia/consumo': ALL_AUTHENTICATED_ROLES,
  '/agentes-ia/:code': ALL_AUTHENTICATED_ROLES,
  '/integraciones': [ROLES.ADMIN, ROLES.MANAGER, ROLES.PURCHASING, ROLES.AUDITOR],
  '/integraciones/bccr': [ROLES.ADMIN, ROLES.MANAGER, ROLES.PURCHASING, ROLES.AUDITOR],
  '/integraciones/open-food-facts': [ROLES.ADMIN, ROLES.MANAGER, ROLES.PURCHASING],
  '/usuarios': [ROLES.ADMIN],
  '/configuracion': ALL_AUTHENTICATED_ROLES,
  '/perfil': ALL_AUTHENTICATED_ROLES,
  '/privacidad': ALL_AUTHENTICATED_ROLES,
  '/terminos': ALL_AUTHENTICATED_ROLES,
  '/eliminar-cuenta': ALL_AUTHENTICATED_ROLES
};

export function canAccessRoute(user, routePath) {
  const role = normalizeRole(user?.role);
  if (!role) return false;
  if (role === ROLES.ADMIN) return true;

  if (ROUTE_PERMISSIONS[routePath]) {
    return ROUTE_PERMISSIONS[routePath].includes(role);
  }

  if (routePath.includes('/editar')) {
    return [ROLES.ADMIN, ROLES.MANAGER].includes(role);
  }
  if (routePath.startsWith('/productos/')) {
    return ALL_AUTHENTICATED_ROLES.includes(role);
  }
  if (routePath.startsWith('/agentes-ia/')) {
    return ALL_AUTHENTICATED_ROLES.includes(role);
  }

  return true;
}

export function canCreate(user, resource) {
  const role = normalizeRole(user?.role);
  if (!role) return false;
  if (role === ROLES.ADMIN) return true;
  if (role === ROLES.AUDITOR) return false;

  if (resource === 'users' || resource === 'settings') return false;
  if (resource === 'products' || resource === 'categories' || resource === 'locations') {
    return role === ROLES.MANAGER;
  }
  if (resource === 'suppliers' || resource === 'replenishment') {
    return role === ROLES.MANAGER || role === ROLES.PURCHASING;
  }
  if (resource === 'movements') {
    return role === ROLES.MANAGER || role === ROLES.OPERATOR;
  }
  if (resource === 'iot') {
    return role === ROLES.MANAGER;
  }
  return false;
}

export function canEdit(user, resource) {
  const role = normalizeRole(user?.role);
  if (!role) return false;
  if (role === ROLES.ADMIN) return true;
  if (role === ROLES.AUDITOR) return false;

  if (resource === 'users') return false;
  if (resource === 'products' || resource === 'categories' || resource === 'settings' || resource === 'alerts' || resource === 'iot') {
    return role === ROLES.MANAGER;
  }
  if (resource === 'suppliers' || resource === 'replenishment') {
    return role === ROLES.MANAGER || role === ROLES.PURCHASING;
  }
  return false;
}

export function canDelete(user, resource) {
  const role = normalizeRole(user?.role);
  if (!role) return false;
  if (role === ROLES.ADMIN) return true;
  if (role === ROLES.MANAGER && (resource === 'products' || resource === 'suppliers')) return true;
  return false;
}

export function hasPermission(user, action, resource) {
  switch (action?.toLowerCase()) {
    case 'create':
      return canCreate(user, resource);
    case 'edit':
    case 'update':
      return canEdit(user, resource);
    case 'delete':
      return canDelete(user, resource);
    case 'read':
    case 'view':
      return Boolean(user?.role);
    default:
      return false;
  }
}

export const CANONICAL_PERMISSIONS = [
  'products:create',
  'products:update',
  'products:delete',
  'categories:manage',
  'inventory:read',
  'inventory:adjust',
  'inventory:transfer',
  'movements:read',
  'movements:create',
  'suppliers:manage',
  'orders:manage',
  'alerts:read',
  'alerts:resolve',
  'reports:read',
  'reports:export',
  'iot:read',
  'iot:manage',
  'warehouse_monitoring:read',
  'warehouse_monitoring:manage',
  'warehouse_monitoring:simulate',
  'agents:execute',
  'ai_usage:read',
  'ai_usage:detail',
  'ai_pricing:manage',
  'ai_budget:read',
  'ai_budget:manage',
  'ai_alert:read',
  'ai_alert:manage',
  'ai_budget_request:create',
  'ai_budget_request:approve',
  'integrations:read',
  'users:manage',
  'company:manage',
  'governance:manage'
];

export function hasGranularPermission(user, permissionCode) {
  const role = normalizeRole(user?.role);
  if (!role) return false;
  if (role === ROLES.ADMIN) return true;
  if (Array.isArray(user?.permissions) && user.permissions.includes(permissionCode)) {
    return true;
  }
  const [resource, action] = String(permissionCode || '').split(':');
  if (!resource || !action) return false;
  return hasPermission(user, action, resource);
}
