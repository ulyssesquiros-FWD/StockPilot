# Validación de Integridad de Inventario, Concurrencia y Transacciones MySQL 9.3.0

- **Fecha de ejecución:** 2026-11-30
- **Motor validado:** MySQL `9.3.0` (InnoDB) contra la base aislada `stockpilot_test_db` (`stockpilot_db` intacta)
- **Suites automatizadas:**
  - `backend/src/tests/inventory_movements.integration.test.js`
  - `backend/src/tests/qa_inventory_mysql_transactions.integration.test.js`
  - `backend/src/tests/qa_roles_and_multitenant.integration.test.js`
  - `backend/src/tests/suppliers_reports.integration.test.js`

---

## 1. Defectos Críticos Detectados y Corregidos Durante Validación en MySQL Real

1. **Bug real de aislamiento transaccional InnoDB en `createReplenishmentOrder` (`backend/src/services/operationsService.js`):**
   - **Causa:** `listReplenishmentOrders(businessId)` se invocaba dentro del callback `sequelize.transaction(...)` sin pasar `transaction`, por lo que en MySQL 9.3.0 (`REPEATABLE READ`) una segunda conexión del pool no veía el registro aún no confirmado (`commit`) y devolvía `undefined`.
   - **Corrección:** Se separó la lectura de retorno para ejecutarse inmediatamente después del `commit` atómico de la transacción.
   - **Evidencia:** `suppliers_reports.integration.test.js` pasó en verde contra MySQL 9.3.0 real.

2. **Anulación silenciosa de `DB_DIALECT=mysql` en 6 de 8 suites backend:**
   - **Causa:** 6 archivos de prueba sobrescribían `process.env.DB_DIALECT = 'sqlite'` al inicio del archivo y `backend/jest.config.js` carecía de `testTimeout` suficiente para MySQL real.
   - **Corrección:** Se eliminó la sobrescritura fija (delegando a `setupEnv.js`), se ajustó `testTimeout: 30000` y se habilitó limpieza segura con `SET FOREIGN_KEY_CHECKS` en `helpers/testDb.js`.

3. **Permiso faltante en simulación IoT autenticada (`backend/src/controllers/iotController.js`):**
   - **Causa:** `POST /api/v1/iot/events` sin `X-Device-Key` verificaba JWT pero no exigía permiso `iot:manage` o `iot:review`.
   - **Corrección:** Se exige `iot:manage` o `iot:review`, devolviendo `403 Forbidden` para roles `operator`, `purchasing` y `auditor`.

---

## 2. Matriz de Escenarios de Inventario Validados en MySQL 9.3.0

| Escenario | Operación / Endpoint | Resultado esperado | Resultado verificado |
|---|---|---|---|
| Entrada válida (`ENTRY`) | `POST /api/v1/movements` | `201`, actualiza `inventory_balances`, crea registro Kardex y `audit_logs` | **Validado** |
| Salida válida (`EXIT`) | `POST /api/v1/movements` | `201`, descuenta saldo sin negativos, evalúa alertas | **Validado** |
| Ajuste positivo y negativo (`ADJUSTMENT`) | `POST /api/v1/movements` (`manager`/`admin`) | `201`, aplica delta si saldo resultante ≥ 0 | **Validado** |
| Devolución (`RETURN`) | `POST /api/v1/movements` | `201`, suma unidades al saldo y registra trazabilidad | **Validado** |
| Operador intentando `ADJUSTMENT` | `POST /api/v1/movements` (`operator`) | `403 Forbidden` (sin permiso `movements:adjust`) | **Validado** |
| Cantidad cero (`0`) o negativa en `ENTRY` | `POST /api/v1/movements` | `422 Unprocessable Entity` / `400 Bad Request` (Zod / servicio) | **Validado** |
| Salida con stock en `0` | `POST /api/v1/movements` | `409 Conflict` (`INSUFFICIENT_STOCK`), saldo permanece en `0` | **Validado** |
| Ajuste negativo superior al stock | `POST /api/v1/movements` | `409 Conflict` (`INSUFFICIENT_STOCK`), saldo intacto | **Validado** |
| Producto inexistente (`999999`) | `POST /api/v1/movements` | `404 Not Found` | **Validado** |
| Ubicación de otra empresa | `POST /api/v1/movements` | `400 Bad Request`, sin cruce de datos | **Validado** |
| Producto de otra empresa | `POST /api/v1/movements` | `404 Not Found`, aislamiento estricto por `req.tenantId` | **Validado** |
| Doble envío con `idempotencyKey` | `POST /api/v1/movements` repetido | `200 OK` (`idempotentReplay: true`), mismo `movement.id`, sin duplicar stock | **Validado** |
| Concurrencia simultánea (`Promise.all` dos `EXIT` de 15 sobre 20 uds) | `POST /api/v1/movements` en paralelo en MySQL (`LOCK.UPDATE` + `version`) | Exactamente un `201` y un `409`; saldo final = `5` (nunca negativo) | **Validado** |
| Rollback atómico ante fallo interno | Falla inducida en `AuditLog.create` dentro de transacción | Excepción propagada; `inventory_balances.quantity` e `inventory_movements` vuelven intactos al estado previo | **Validado** |
| Traslado coordinado entre ubicaciones (`A-101 -> B-201`) | `EXIT` en `A-101` + `ENTRY` en `B-201` con mismo `referenceCode` | Saldo global del producto se mantiene exacto (`24`), desglosado en ambas ubicaciones | **Validado** |
| Recálculo automático de alertas | Caída bajo mínimo y reposición posterior | Alerta `low_stock` se activa al bajar a mínimo y se resuelve automáticamente al reponer | **Validado** |

> **Nota arquitectónica sobre traslados:** El modelo actual realiza traslados entre ubicaciones mediante par de movimientos trazables (`EXIT` origen + `ENTRY` destino con `referenceCode` compartido), garantizando coherencia de Kardex por ubicación.

---

## 3. Validación de Roles y Aislamiento Multiempresa (5 Roles)

| Rol | Permisos críticos verificados | Restricciones bloqueadas (`403`) verificadas |
|---|---|---|
| **Administrador (`admin`)** | Dashboard, CRUD usuarios/roles, configuración, catálogo, reportes, auditoría, agentes IA, gobernanza (`consents?scope=business`) | Aislado estrictamente a su `business_id` (`404` sobre tenant B) |
| **Encargado (`manager`)** | Catálogo, categorías, ubicaciones, todos los movimientos (`ENTRY`/`EXIT`/`ADJUSTMENT`/`RETURN`), alertas e IoT | `GET /users`, `PATCH /settings` |
| **Operador (`operator`)** | Escaneo QR/barras, `ENTRY`, `EXIT`, `RETURN`, consulta de catálogo | `ADJUSTMENT`, crear/eliminar producto, usuarios, configuración, simulación/revisión IoT |
| **Compras (`purchasing`)** | Proveedores, consulta `AG-03`, creación y aprobación de órdenes de reposición | Escritura de productos, auditoría, usuarios, configuración, revisión IoT |
| **Auditor (`auditor`)** | Solo lectura total (`dashboard`, `audit-logs`, `agents/runs`, `integrations/logs`, `governance/consents?scope=business`, `deletion-requests`, `movements`, `products`, `reports`) | **15/15 endpoints mutables bloqueados con `403`** |
