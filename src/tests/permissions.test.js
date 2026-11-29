import {
  canAccessRoute,
  canCreate,
  canEdit,
  canDelete,
  hasPermission,
  ROLES
} from '../utils/permissions';

describe('Permissions & 5-Role RBAC Engine (T-02 Frontend)', () => {
  const adminUser = { id: 1, name: 'Admin', role: ROLES.ADMIN };
  const managerUser = { id: 2, name: 'Manager', role: ROLES.MANAGER };
  const operatorUser = { id: 3, name: 'Operator', role: ROLES.OPERATOR };
  const employeeAlias = { id: 4, name: 'Employee', role: ROLES.EMPLOYEE };
  const purchasingUser = { id: 5, name: 'Purchasing', role: ROLES.PURCHASING };
  const auditorUser = { id: 6, name: 'Auditor', role: ROLES.AUDITOR };

  describe('Route Access Control (5 official roles)', () => {
    test('Admin can access every route including /usuarios and /bodega-inteligente/calibracion', () => {
      expect(canAccessRoute(adminUser, '/dashboard')).toBe(true);
      expect(canAccessRoute(adminUser, '/usuarios')).toBe(true);
      expect(canAccessRoute(adminUser, '/reportes')).toBe(true);
      expect(canAccessRoute(adminUser, '/productos/nuevo')).toBe(true);
      expect(canAccessRoute(adminUser, '/bodega-inteligente/calibracion')).toBe(true);
    });

    test('Manager can access inventory, products, reports, IoT, but NOT /usuarios', () => {
      expect(canAccessRoute(managerUser, '/dashboard')).toBe(true);
      expect(canAccessRoute(managerUser, '/productos')).toBe(true);
      expect(canAccessRoute(managerUser, '/reportes')).toBe(true);
      expect(canAccessRoute(managerUser, '/bodega-inteligente/calibracion')).toBe(true);
      expect(canAccessRoute(managerUser, '/usuarios')).toBe(false);
    });

    test('Operator (and employee alias) can scan and view movements, but NOT /usuarios, /reportes or /productos/nuevo', () => {
      for (const u of [operatorUser, employeeAlias]) {
        expect(canAccessRoute(u, '/dashboard')).toBe(true);
        expect(canAccessRoute(u, '/escanear')).toBe(true);
        expect(canAccessRoute(u, '/movimientos')).toBe(true);
        expect(canAccessRoute(u, '/usuarios')).toBe(false);
        expect(canAccessRoute(u, '/reportes')).toBe(false);
        expect(canAccessRoute(u, '/productos/nuevo')).toBe(false);
      }
    });

    test('Purchasing can access suppliers, replenishment orders, BCCR & reports, but NOT /usuarios or /escanear', () => {
      expect(canAccessRoute(purchasingUser, '/proveedores')).toBe(true);
      expect(canAccessRoute(purchasingUser, '/ordenes-reposicion')).toBe(true);
      expect(canAccessRoute(purchasingUser, '/integraciones/bccr')).toBe(true);
      expect(canAccessRoute(purchasingUser, '/reportes')).toBe(true);
      expect(canAccessRoute(purchasingUser, '/usuarios')).toBe(false);
      expect(canAccessRoute(purchasingUser, '/escanear')).toBe(false);
    });

    test('Auditor can read dashboard, reports, AI center and IoT events, but NOT /usuarios or /productos/nuevo', () => {
      expect(canAccessRoute(auditorUser, '/dashboard')).toBe(true);
      expect(canAccessRoute(auditorUser, '/reportes')).toBe(true);
      expect(canAccessRoute(auditorUser, '/agentes-ia')).toBe(true);
      expect(canAccessRoute(auditorUser, '/bodega-inteligente/eventos')).toBe(true);
      expect(canAccessRoute(auditorUser, '/usuarios')).toBe(false);
      expect(canAccessRoute(auditorUser, '/productos/nuevo')).toBe(false);
    });
  });

  describe('Action Permissions (CRUD)', () => {
    test('Admin can create, edit and delete any operational resource', () => {
      expect(canCreate(adminUser, 'products')).toBe(true);
      expect(canCreate(adminUser, 'users')).toBe(true);
      expect(canEdit(adminUser, 'users')).toBe(true);
      expect(canDelete(adminUser, 'products')).toBe(true);
    });

    test('Manager can create/edit products and suppliers, but cannot manage users', () => {
      expect(canCreate(managerUser, 'products')).toBe(true);
      expect(canCreate(managerUser, 'suppliers')).toBe(true);
      expect(canCreate(managerUser, 'users')).toBe(false);
      expect(canEdit(managerUser, 'users')).toBe(false);
      expect(canDelete(managerUser, 'users')).toBe(false);
    });

    test('Operator can create movements only', () => {
      expect(canCreate(operatorUser, 'movements')).toBe(true);
      expect(canCreate(operatorUser, 'products')).toBe(false);
      expect(canEdit(operatorUser, 'products')).toBe(false);
      expect(canDelete(operatorUser, 'products')).toBe(false);
    });

    test('Purchasing can create/edit suppliers and replenishment orders only', () => {
      expect(canCreate(purchasingUser, 'suppliers')).toBe(true);
      expect(canCreate(purchasingUser, 'replenishment')).toBe(true);
      expect(canCreate(purchasingUser, 'movements')).toBe(false);
      expect(canCreate(purchasingUser, 'products')).toBe(false);
    });

    test('Auditor is strictly read-only across all entities', () => {
      expect(canCreate(auditorUser, 'movements')).toBe(false);
      expect(canCreate(auditorUser, 'products')).toBe(false);
      expect(canEdit(auditorUser, 'settings')).toBe(false);
      expect(canDelete(auditorUser, 'products')).toBe(false);
      expect(hasPermission(auditorUser, 'read', 'products')).toBe(true);
    });
  });
});
