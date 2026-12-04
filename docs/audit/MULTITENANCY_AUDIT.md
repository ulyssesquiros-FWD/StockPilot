# Auditoría de Arquitectura Multi-Tenant — StockPilot v1.2.0

**Fecha:** 2026-12-03  
**Base auditada:** `origin/main` (`78930f1`) / rama `audit/pre-production-v1.2.0`  
**Alcance:** Dominio **B. Multi-tenancy** — revisión de modelo de datos, autenticación, aislamiento en consultas Sequelize, caché, integraciones, IoT, IA y gobernanza de usuarios compartidos.

---

## 1. Modelo Multi-Tenant Actual Verificado

1. **Identificación de empresa (`req.tenantId`):**
   - El JWT firmado incluye la membresía activa (`businessId` / `jti`).
   - `backend/src/middlewares/authenticate.js` resuelve `req.tenantId` exclusivamente desde la sesión y tabla `business_user_roles` verificada en BD, ignorando parámetros `businessId` enviados por el cliente en body o query en rutas autenticadas operativas.
2. **Esquema MySQL `stockpilot_db` (28 tablas inspeccionadas):**
   - Entidad raíz: `businesses`.
   - Tabla puente muchos-a-muchos: `business_user_roles` (índice único compuesto `uq_business_user_roles_tenant_user`), permitiendo que **un mismo registro en `users` pertenezca a múltiples empresas**.
   - **Punto arquitectónico crítico descubierto:** El diseño comparte la tabla global `users` (PII + credenciales + `status`) y `user_sessions` entre múltiples `businesses`, mientras varias operaciones administrativas y de gobernanza mutan la fila global `users` asumiendo implícitamente que un usuario solo pertenece a la empresa activa.

---

## 2. Matriz de Revisión por Módulo / Tabla

| Módulo / Servicio | Aislamiento por `business_id` | Estado | Hallazgo Asociado |
|---|---|---|---|
| **Autenticación (`authService.js`)** | Membresía verificada + switcher `/switch-business` | Parcial (PII compartida) | Base OK; `register` crea empresa propia |
| **Gobernanza / Eliminación (`governanceService.js`)** | **Falla entre tenants** | **`CRÍTICO`** | **`MT-01`**: Anonimiza `users` globalmente y revoca sesiones en otras empresas |
| **Gestión de Usuarios (`userManagementService.js`)** | **Falla entre tenants** | **`ALTO`** | **`MT-02`**: Adjunta cuentas existentes sin invitación/consentimiento y muta PII global; lock faltante (`MT-05`) |
| **Bodega Inteligente IoT (`smartWarehouseService.js`)** | Parcial | **`ALTO`** | **`MT-03`**: `Product.findByPk()` sin `business_id`; **`MT-04`**: `device_events.event_key` único global |
| **Movimientos / Inventario (`movementService.js`)** | Bueno en general; faltan filtros defensivos | **`ALTO` / `MEDIO`** | **`MT-03`**: `Location.findByPk()` y query de balance sin `business_id`; **`MT-04`**: `idempotency_key` único global |
| **Catálogo, Categorías, Proveedores (`catalogService.js`)** | Estricto (`business_id = req.tenantId`) | Cumple | Índices `uq_categories_business_name`, `uq_products_business_sku`, `uq_locations_business_code` |
| **Órdenes, Alertas, Reportes (`operationsService.js`)** | Estricto (`business_id = req.tenantId`) | Cumple | Verificado en `qa_roles_and_multitenant` |
| **Agentes IA (`agentService.js`)** | Estricto (`business_id = req.tenantId`) | Cumple | Consultas SQL agregadas por empresa + `ai_agent_runs.business_id` |
| **Tipo de cambio (`exchangeRateCache.js`)** | Estricto (`buildTenantWhere(businessId)`) | Cumple | Caché memoria (`businessId:provider`) y filas MySQL aisladas por `business_id` |
| **Auditoría (`audit_logs`, `DashboardPage.jsx`)** | Estricto en backend; desajuste DTO en frontend | **`BAJO` / `MEDIO`** | **`MT-06`**, **`MT-07`** |

---

## 3. Hallazgos Multi-Tenant Detallados (`MT-01` a `MT-08`)

### `MT-01` · Anonimización global de cuenta compartida destruye acceso y PII en otras empresas (`processDeletionRequest`)
- **Identificador:** `MT-01`
- **Severidad:** **`CRÍTICO`**
- **Evidencia:**
  - `backend/src/services/governanceService.js` L170–220 (`processDeletionRequest`): busca `AccountDeletionRequest` filtrando por `{ id: requestId, business_id: businessId }`, pero acto seguido ejecuta sobre la tabla global `users` (L199–209):
    `targetUser.update({ full_name: ..., email: anonymizedEmail, phone: null, avatar_url: null, status: 'anonymized', anonymized_at: new Date() })`
    y revoca **todas** las sesiones activas del `user_id` en **todos** los negocios (L216–219: `{ where: { user_id: targetUser.id, revoked_at: null } }`).
  - **No verifica** si `targetUser` posee membresías activas en otras empresas dentro de `business_user_roles`.
- **Archivo(s) afectado(s):** `backend/src/services/governanceService.js` (L170–220).
- **Riesgo:** Un administrador de la Empresa A que procesa una eliminación de cuenta **bloquea irreversiblemente y borra el correo/nombre de un usuario legítimo en la Empresa B** (denegación de servicio multi-tenant y destrucción cruzada de identidad).
- **Recomendación:**
  1. Si el usuario tiene membresías activas en otros tenants, `processDeletionRequest` debe **desactivar/desvincular únicamente la membresía `business_user_roles` y las sesiones de esa empresa (`business_id`)**, manteniendo intacta la cuenta global `users` en las demás empresas.
  2. Anonimizar la fila global `users` únicamente cuando no reste ninguna otra membresía activa (o el usuario solicite eliminación global autenticada de toda la plataforma).
- **Estado:** `Abierto`

### `MT-02` · Adjunto silencioso de usuarios de otros tenants y mutación cruzada de PII
- **Identificador:** `MT-02`
- **Severidad:** **`ALTO`**
- **Evidencia:** `backend/src/services/userManagementService.js`:
  - `createOrInviteUser` (L48–69): si el `email` ya existe en el sistema (pertenece a otra empresa B), el administrador de Empresa A **vincula directamente ese `user.id`** creando una fila en `business_user_roles` sin confirmación/invitación aceptada por el usuario ni validación de contraseña (`payload.password` es ignorada en silencio).
  - `listBusinessUsers` (L24–37): expone `phone` y `last_login_at` del usuario existente al administrador de Empresa A (enumeración/extracción de metadatos de usuarios de otras empresas).
  - `updateBusinessUser` (L136–144): el administrador de Empresa A actualiza directamente `membership.user.update({ full_name, phone })` sobre la tabla global `users`, **sobrescribiendo la información del usuario vista en Empresa B**.
- **Archivo(s) afectado(s):** `backend/src/services/userManagementService.js` (L24–37, L48–69, L136–144).
- **Riesgo:** Secuestro silencioso de identidad o espionaje organizacional entre competidores (un admin crea un correo conocido para averiguar si existe/ver teléfono o forzar su ingreso a otro tenant sin consentimiento) y alteración de datos personales visibles por terceros tenants.
- **Recomendación:** Reemplazar la vinculación directa automática de emails existentes por un **flujo real de invitación por token** (requiere aceptación del usuario antes de activar `business_user_roles` y sin filtrar datos antes de aceptar) y mover nombre/teléfono operativo por empresa o impedir que el admin de Empresa A edite PII global compartida.
- **Estado:** `Abierto`

### `MT-03` · Consultas Sequelize puntuales (`findByPk` / `where`) sin filtro defensivo de `business_id`
- **Identificador:** `MT-03`
- **Severidad:** **`ALTO`**
- **Evidencia:**
  - `backend/src/services/iot/smartWarehouseService.js` (L387–389): `matchedProduct = await models.Product.findByPk(activeCalibration?.product_id || device.product_id);` carece de filtro `business_id` y de validación `active: true` (a diferencia de L373).
  - `backend/src/services/inventory/movementService.js` (L172): `location = await models.Location.findByPk(existingBalance.location_id, { transaction });` y L188–192 (`InventoryBalance` where `{ product_id, location_id }`) omiten `business_id: businessId` como defensa en profundidad.
- **Archivo(s) afectado(s):** `backend/src/services/iot/smartWarehouseService.js` (L387–389), `backend/src/services/inventory/movementService.js` (L172, L188–192).
- **Riesgo:** Aunque el vínculo previo mitiga el acceso directo hoy, cualquier inconsistencia de calibración o refactorización futura podría cruzar productos/ubicaciones entre tenants al faltar el predicado `business_id` en la query final.
- **Recomendación:** Usar siempre `findOne({ where: { id, business_id: businessId, ... } })` en todo modelo con `business_id` y verificar `active: true` en eventos IoT.
- **Estado:** `Abierto`

### `MT-04` · Índices `UNIQUE` globales en `idempotency_key` y `event_key` permiten colisiones entre tenants
- **Identificador:** `MT-04`
- **Severidad:** **`MEDIO`**
- **Evidencia:** Inspección de `information_schema` en `stockpilot_db`:
  - `inventory_movements.idempotency_key` tiene índice `UNIQUE` **global**, no compuesto `(business_id, idempotency_key)`.
  - `device_events.event_key` tiene índice `UNIQUE` **global**, mientras `iot_devices` tiene índice único **por tenant** (`uq_iot_devices_business_code`: `business_id + code`). Por ende, Empresa A y Empresa B pueden registrar ambas un dispositivo llamado `BASCULA-01` y colisionar si generan el mismo `event_key`.
- **Archivo(s) afectado(s):** `backend/migrations/202611280002-create-inventory-core.js`, `backend/migrations/202611280003-create-iot-ai-governance.js`, servicios de movimiento/IoT.
- **Riesgo:** Colisión `409 DUPLICATE_ENTRY` o fallo de idempotencia entre clientes distintos que utilicen el mismo código de dispositivo o patrón de clave idempotente.
- **Recomendación:** Convertir ambos índices en únicos compuestos `(business_id, idempotency_key)` y `(business_id, event_key)` mediante nueva migración y verificar siempre `business_id` en búsquedas de idempotencia.
- **Estado:** `Abierto`

### `MT-05` · Protección de último administrador sin bloqueo pesimista de fila (`LOCK.UPDATE`)
- **Identificador:** `MT-05`
- **Severidad:** **`MEDIO`**
- **Evidencia:** `backend/src/services/userManagementService.js` (L125–133) valida si el usuario objetivo es el único `admin` activo mediante un conteo previo sin transacción con `LOCK.UPDATE`.
- **Archivo(s) afectado(s):** `backend/src/services/userManagementService.js` (L125–133).
- **Riesgo:** Dos administradores (o dos peticiones simultáneas) desactivándose al mismo tiempo pueden dejar la empresa huérfana sin ningún `admin` activo.
- **Recomendación:** Ejecutar conteo y desactivación/cambio de rol dentro de `sequelize.transaction` con bloqueo de filas de `business_user_roles` del tenant.
- **Estado:** `Abierto`

### `MT-06` · Asociaciones Sequelize faltantes en IoT (`DeviceEvent` / `SensorCalibration`) y desajuste en `audit_logs`
- **Identificador:** `MT-06`
- **Severidad:** **`MEDIO`**
- **Evidencia:**
  - `backend/src/models/index.js` (L116–125) omite `belongsTo(Business)` en `DeviceEvent` y `SensorCalibration` (a pesar de existir `business_id` en MySQL).
  - En resumen de dashboard vs listado de auditoría, el formato de atributos (`entity_type` snake_case vs `entityType` camelCase) es inconsistente, afectando `src/pages/dashboard/DashboardPage.jsx` L91–96.
- **Archivo(s) afectado(s):** `backend/src/models/index.js` (L116–125), `src/pages/dashboard/DashboardPage.jsx` (L91–96).
- **Riesgo:** Dificultad para auditar/limpiar registros por empresa mediante ORM y exportación incompleta de logs por empresa en Dashboard.
- **Recomendación:** Declarar asociaciones `Business.hasMany` / `belongsTo` faltantes y unificar DTOs de `AuditLog`.
- **Estado:** `Abierto`

### `MT-07` · Selector multi-empresa en `Sidebar.jsx` muestra nombre en blanco
- **Identificador:** `MT-07`
- **Severidad:** **`BAJO`**
- **Evidencia:** `src/components/layout/Sidebar.jsx` L201 intenta imprimir `{b.businessName} ({b.role})`, mientras el arreglo `businesses` retornado por `/auth/login` expone `{ businessId, name, currency, role, roleName }`.
- **Archivo(s) afectado(s):** `src/components/layout/Sidebar.jsx` (L201).
- **Riesgo:** Mala experiencia multiempresa: usuarios con acceso a 2 o más empresas ven opciones vacías como ` (admin)`.
- **Recomendación:** Renderizar `{b.name || b.businessName} ({b.roleName || b.role})`.
- **Estado:** `Abierto`

### `MT-08` · Aislamiento base verificado en rutas operativas (informativo)
- **Identificador:** `MT-08`
- **Severidad:** **`INFORMATIVO`**
- **Evidencia:** `rbac_multitenant.integration.test.js` y `qa_roles_and_multitenant.integration.test.js` aprueban en MySQL (`53/53`) verificando bloqueo `403`/`404` ante manipulación de `businessId` en payload/URL en endpoints de productos, movimientos, órdenes, IA, alertas, IoT y tasas de cambio.
- **Estado:** `Validado en pruebas de integración`
