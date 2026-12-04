# RBAC y permisos

Roles: `admin`, `manager`, `operator`, `purchasing`, `auditor` (`employee` es alias de `operator` en el frontend).

## Catálogo
Definido en `backend/src/constants/permissions.js` (`CANONICAL_PERMISSIONS`, `ROLE_CANONICAL_PERMISSIONS`) y sembrado por `backend/src/seeders/seedDemoData.js` y `seedCoreCatalog.js`.

Se conservaron los códigos anteriores (`products:write`, `settings:write`, `agents:run`, …) y se añadieron los granulares (`products:create`, `products:update`, `inventory:transfer`, `company:manage`, `agents:execute`, …). `PERMISSION_EQUIVALENTS` permite que ambos convivan sin romper rutas existentes.

## Middleware
- `requireRoles(...)`, `requirePermission(...)` (acepta equivalencias).
- `authorize({ roles, permissions })` para reglas combinadas.

## Rutas con permiso granular
- `POST /products` → `products:create`; `PATCH /products/:id` → `products:update`.
- `POST /movements/transfer` → `inventory:transfer` o `movements:create`.
- `PATCH /settings` → `company:manage`.

## Frontend
`PublicOnlyRoute`, `PermissionProtectedRoute`, `CompanyProtectedRoute`, `ForbiddenState` en `frontend/src/routes/` y `components/ui/`. `frontend/src/utils/permissions.js` expone `hasGranularPermission`.

Pruebas: `security_p2_rbac_owasp_ai.integration.test.js`, `frontend/src/tests/permissions.test.js`.
