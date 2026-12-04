# Auditoría Integral Pre-Producción — StockPilot v1.2.0

**Fecha de auditoría:** 2026-12-03  
**Repositorio:** `https://github.com/ulyssesquiros-FWD/StockPilot`  
**Código base inspeccionado:** `origin/main` (`78930f1`, coincidente en árbol con `origin/develop` @ `2af626e`, incluyendo PR #10 y PR #11)  
**Rama de auditoría:** `audit/pre-production-v1.2.0` (solo documentación de auditoría; cero modificaciones al código fuente ni a datos de `stockpilot_db`)  
**Alcance:** Evaluación integral de Seguridad, Multi-tenancy, Inventario transaccional, Inteligencia Artificial, Base de Datos MySQL, IoT y Bodega Inteligente, Integraciones Externas, Frontend y Despliegue.

---

## 1. Veredicto Ejecutivo

> **DICTAMEN GLOBAL: `NO APTO PARA PRODUCCIÓN INMEDIATA (NO-GO)`**  
> **Estado recomendado:** **Apto únicamente para entorno de Staging / Demostración controlada.**  
> **Motivo bloqueante:** Se identificaron **2 hallazgos `CRÍTICO`** y **15 hallazgos `ALTO`** en Seguridad, Aislamiento Multi-tenant, Integridad de Inventario, Dependencias de Producción, Recuperación de Contraseña, Firmware IoT, Integraciones y Gobernanza de Despliegue que impiden operar con empresas reales hasta su remediación y verificación reproducible.

| Dimensión Auditada | Estado | Nivel de Riesgo Máximo | Reporte Detallado |
|---|---|---|---|
| **A. Seguridad de Aplicación y Dependencias** | Condicional / Bloqueado | **CRÍTICO (`SEC-01`)** / **ALTO (`SEC-02..06`)** | [`SECURITY_AUDIT.md`](./SECURITY_AUDIT.md) |
| **B. Arquitectura Multi-tenant** | Condicional / Bloqueado | **CRÍTICO (`MT-01`)** / **ALTO (`MT-02..03`)** | [`MULTITENANCY_AUDIT.md`](./MULTITENANCY_AUDIT.md) |
| **C. Inventario y Concurrencia Transaccional** | Funcional con brechas P1 | **ALTO (`INV-01..02`)** | Sección 4.C abajo |
| **D. Inteligencia Artificial (8 Agentes + DeepSeek)** | Funcional con hardening pendiente | **MEDIO (`AI-01..02`)** | Sección 4.D abajo |
| **E. Base de Datos MySQL 9.3.0** | Sólida en 3FN; hardening pendiente | **ALTO (`DB-01`)** / **MEDIO (`DB-02`)** | Sección 4.E abajo |
| **F. IoT y Bodega Inteligente** | Simulador validado; hardware y firmware incompletos | **ALTO (`IOT-01..02`)** | Sección 4.F abajo |
| **G. Integraciones Externas y n8n** | Multi-proveedor listo con dependencias externas pendientes | **ALTO (`INT-01..02`)** | [`INTEGRATION_STATUS.md`](./INTEGRATION_STATUS.md) |
| **H. Frontend React + Vite** | Compilado y probado; bugs visuales y XSS PDF | **ALTO (`SEC-02`)** / **MEDIO (`FE-01..02`)** | Sección 4.H abajo |
| **I. Despliegue, CI/CD y Operación** | Documentado, sin infraestructura ni artefactos Docker/TLS | **ALTO (`OPS-01`)** | Sección 4.I abajo |

---

## 2. Sincronización Git y Estado Real del Repositorio

1. **Ramas oficiales sincronizadas:**
   - `main` (`origin/main`): `78930f1` — incluye PR #11 (`develop` → `main`, fusionado `2026-12-03T19:50:19Z`).
   - `develop` (`origin/develop`): `2af626e` — incluye PR #10 (`feature/exchange-rate-provider-integration` → `develop`, fusionado `2026-12-03T19:48:13Z`).
   - Comparación `git diff origin/develop origin/main --stat`: vacía (árbol de código idéntico).
2. **Aislamiento del trabajo de auditoría:**
   - Rama creada: `audit/pre-production-v1.2.0` desde `origin/main` (`78930f1`).
   - Cumpliendo la restricción de alcance, **no se realizaron cambios en `src/`, `backend/src/`, `iot/`, `n8n/` ni en `stockpilot_db`**.

---

## 3. Evidencia Real de Pruebas, Build, Linter, Cobertura y Rendimiento (2026-12-03)

Todas las ejecuciones se realizaron nuevamente en esta sesión sobre el código integrado (`78930f1`), deshabilitando llamadas pagadas LLM (`AI_ENABLED=false`):

| Verificación | Comando / Alcance | Resultado | Tiempo | Cobertura / Detalle |
|---|---|---|---|---|
| **Backend Tests (MySQL 9.3.0 real)** | `DB_DIALECT=mysql`, `AI_ENABLED=false`, `stockpilot_test_db` | **16 / 16 suites PASS · 53 / 53 pruebas PASS** | `99.374 s` | Stmts **81.11%** (`2376/2929`), Branches **60.07%** (`1330/2214`), Funcs **81.27%** (`356/438`), Lines **83.10%** (`2283/2747`) |
| **Backend Tests (SQLite por defecto)** | `npm --prefix backend test` (`setupEnv.js` fuerza SQLite `:memory:`) | **16 / 16 suites PASS · 53 / 53 pruebas PASS** | `52.826 s` | Requiere `BypassSandbox` / loopback local permitido |
| **Frontend Tests (Jest + RTL)** | `npm test -- --watchAll=false` (`jsdom`) | **11 / 11 suites PASS · 75 / 75 pruebas PASS** | `17.553 s` | Sobre módulos cubiertos: Stmts **62.45%** (`484/775`), Branches **59.79%** (`574/960`), Funcs **57.71%** (`101/175`), Lines **63.57%** (`445/700`) *(nota: `jest.config.cjs` no define `collectCoverageFrom` global, por lo que páginas no importadas en tests no entran al denominador)* |
| **Linter (`oxlint`)** | `npm run lint` | **0 errores · 65 advertencias heredadas** | `212 ms` | `248` archivos analizados, `104` reglas |
| **Build Producción (`vite v8.3.1`)** | `npm run build` | **EXIT 0 · 1990 módulos transformados** | `1.63 s` | Entry `index-*.js`: `88.57 kB` (`24.06 kB` gzip); `react-vendor`: `259.25 kB` (`82.29 kB` gzip); **`xlsx-vendor`: `424.03 kB` (`141.31 kB` gzip)** |
| **Auditoría de dependencias (`npm audit`)** | Raíz (frontend) + `backend/` | **Raíz: 25 total (`3 high` en prod)** · **Backend: 15 total (`1 high`, `2 mod` en prod)** | — | Ver detalle CVE/GHSA en [`SECURITY_AUDIT.md`](./SECURITY_AUDIT.md) |
| **Inspección MySQL `stockpilot_db`** | Solo lectura vía `mysql2` (`SHOW TABLES`, `SELECT COUNT(*)`, `information_schema`) | **28 tablas · 5 migraciones · 55 FKs · 93 entradas índice** | — | Cero alteraciones en `stockpilot_db` |

### Medición de Latencia HTTP y Concurrencia Local (`stockpilot_test_db` MySQL 9.3.0)
Ejecución mediante `supertest` sobre `createApp()` con datos semilla (`~9 productos`, `5 movimientos`, `pool.max: 10`):

| Endpoint | Concurrencia | Códigos HTTP | Wall Total | Min | p50 | p95 | Max |
|---|---|---|---|---|---|---|---|
| `POST /api/v1/auth/login` | 1 | `200` (1/1) | `171 ms` | `171 ms` | `171 ms` | `171 ms` | `171 ms` |
| `GET /api/v1/health` | 20 | `200` (20/20) | `67 ms` | `49 ms` | `64 ms` | `67 ms` | `67 ms` |
| `GET /api/v1/products` | 20 | `200` (20/20) | `221 ms` | `197 ms` | `216 ms` | `221 ms` | `221 ms` |
| `GET /api/v1/movements` | 20 | `200` (20/20) | `162 ms` | `149 ms` | `151 ms` | `162 ms` | `162 ms` |
| `GET /api/v1/dashboard/summary` | 15 | `200` (15/15) | `253 ms` | `156 ms` | `250 ms` | `252 ms` | `252 ms` |
| `GET /api/v1/alerts` | 15 | `200` (15/15) | `113 ms` | `111 ms` | `112 ms` | `113 ms` | `113 ms` |
| `GET /api/v1/audit-logs` | 15 | `200` (15/15) | `107 ms` | `100 ms` | `101 ms` | `107 ms` | `107 ms` |

> **Limitación explícita de prueba:** Esta medición valida funcionalidad y ausencia de bloqueos bajo concurrencia baja con catálogo semilla pequeño; **no sustituye** pruebas de carga con `10,000+` SKUs / `100,000+` movimientos ni pool distribuido.

---

## 4. Hallazgos Detallados por Dominio (C, D, E, F, H, I)

*(Los dominios **A. Seguridad**, **B. Multi-tenancy** y **G. Integraciones** se detallan por completo en sus documentos dedicados y se resumen en el Plan de Acción.)*

### C. Inventario y Kardex Transaccional

#### `INV-01` · Creación concurrente de balance inicial + ausencia de transferencias atómicas y reservas
- **Severidad:** `ALTO`
- **Evidencia:**
  1. `backend/migrations/202611280002-create-inventory-core.js` (líneas 127–158): la tabla `inventory_balances` solo contiene `quantity` y `version`; **no existe columna ni lógica de `reserved_quantity`** ni flujos de reserva.
  2. `backend/src/services/inventory/movementService.js` (líneas 188–205): cuando no existe fila previa en `inventory_balances` para `(product_id, location_id)`, la consulta retorna `null` (bloqueando 0 filas) y el código ejecuta `InventoryBalance.create(...)`; dos `ENTRY` concurrentes iniciales provocan colisión `409` sobre `uq_inventory_balances_product_location`.
  3. **Sin transferencia atómica (`TRANSFER`):** Un traslado entre bodegas/estantes requiere dos llamadas independientes (`EXIT` + `ENTRY`); si `ENTRY` falla tras cometerse `EXIT`, la mercadería queda descontada sin destino.
- **Archivos afectados:** `backend/migrations/202611280002-create-inventory-core.js`, `backend/src/services/inventory/movementService.js` (L188–205, L288–312).
- **Riesgo:** Pérdida de coherencia inter-ubicación ante fallos parciales, errores en alta inicial concurrente e imposibilidad de comprometer stock previo al despacho (`reserved_quantity`).
- **Recomendación:** Implementar operación atómica `TRANSFER` en una única transacción InnoDB (orden determinista de locks por `location_id` para evitar deadlocks), manejar `INSERT ... ON DUPLICATE KEY` / retry ante creación inicial de balance, evaluar `atomicBatch` opcional en `createBatchMovements` y agregar columna `reserved_quantity` si el negocio maneja pedidos comprometidos.
- **Estado:** `Abierto`

#### `INV-02` · Condiciones de carrera en códigos secuenciales y recepción de órdenes / alertas
- **Severidad:** `ALTO`
- **Evidencia:**
  1. `backend/src/services/operationsService.js` (L164–165): `createReplenishmentOrder` genera `orderCode` usando `count()` fuera de lock transaccional (`OC-${orderCount + 46}`), propenso a colisiones concurrentes.
  2. `backend/src/services/operationsService.js` (L268–273): `receiveReplenishmentOrder` lee `order` antes de abrir transacción; dos peticiones paralelas a `/receive` pueden validar `status === 'approved'` simultáneamente.
  3. `backend/src/services/inventory/alertEvaluator.js` (L17–43): movimientos simultáneos sobre distintas ubicaciones de un mismo producto no tienen constraint único para alertas activas por `(business_id, product_id, alert_type)`, pudiendo duplicar alertas activas.
- **Archivos afectados:** `backend/src/services/operationsService.js` (L164–165, L268–273), `backend/src/services/inventory/alertEvaluator.js` (L17–43).
- **Riesgo:** Errores 409 intermitentes en órdenes, doble recepción lógica y duplicación de alertas críticas.
- **Recomendación:** Bloquear la fila de `replenishment_orders` con `LOCK.UPDATE` dentro de la transacción de recepción; sustituir contadores `COUNT(*)+offset` por secuencias/UUID cortos o tabla de folios; agregar control contra alertas activas duplicadas por producto/tipo.
- **Estado:** `Abierto`

#### `INV-03` · Carga masiva no atómica (`createBatchMovements`) y códigos QR/Barras no únicos
- **Severidad:** `MEDIO`
- **Evidencia:** `backend/src/services/inventory/movementService.js` (L288–312) itera secuencialmente llamando `createMovement` en transacciones separadas; `mysql_schema.json` muestra `products.idx_products_business_barcode` como índice no único (`NON_UNIQUE=1`) y sin unicidad en `qr_code`.
- **Archivos afectados:** `backend/src/services/inventory/movementService.js`, `backend/migrations/202611280002-create-inventory-core.js`.
- **Riesgo:** Lotes Excel/CSV parcialmente aplicados si falla la fila `N`, y ambigüedad al escanear un código de barras/QR compartido entre dos productos de la misma empresa.
- **Recomendación:** Soportar modo `allOrNothing` en cargas masivas e índices únicos condicionales `(business_id, barcode)` / `(business_id, qr_code)` cuando no sean nulos.
- **Estado:** `Abierto`

---

### D. Inteligencia Artificial (`AG-01`..`AG-08` + DeepSeek)

#### `AI-01` · Ausencia de verificación de `AI_API_KEY` en `assertProductionSecurity()` y costo de caché no persistente
- **Severidad:** `MEDIO`
- **Evidencia:** `backend/src/config/env.js` (L61–83) permite iniciar en `NODE_ENV=production` con `AI_ENABLED=true` y `AI_API_KEY` vacía (degradando silenciosamente a `rules_engine`); la deduplicación/control de concurrencia en `aiProviderAdapter.js` reside únicamente en memoria de proceso (`Map`), sin caché de respuestas ni cuota económica por empresa (`business_id`).
- **Archivos afectados:** `backend/src/config/env.js`, `backend/src/services/agents/aiProviderAdapter.js`, `backend/src/services/agents/agentService.js`.
- **Riesgo:** Consumo desproporcionado de cuota DeepSeek si un tenant envía múltiples prompts distintos dentro del rate limit general o si hay múltiples réplicas Node.
- **Recomendación:** Añadir cuota diaria de tokens/ejecuciones por `business_id` sobre `ai_agent_runs`, validar configuración coherente cuando `AI_ENABLED=true` en arranque de producción y evaluar caché corto de contexto agregado.
- **Estado:** `Abierto`

#### `AI-02` · Cumplimiento base de IA verificada (informativo)
- **Severidad:** `INFORMATIVO`
- **Evidencia:** `agentService.js` valida permisos por rol (`AG-01`..`AG-08`), respeta `AI_ENABLED=false`, redacta PII antes de llamar al proveedor externo, exige aprobación humana antes de compras/ajustes y persiste ejecuciones en `ai_agent_runs`. Tests `integrations_agents`, `qa_ai_agents` y `qa_deepseek_provider` pasan al 100 % contra MySQL (`stockpilot_test_db`) con `AI_ENABLED=false`. (Nota: en esta auditoría **no se realizaron llamadas reales de pago a DeepSeek** cumpliendo la restricción de costos; la validación en vivo se documentó en PR #8 / v1.2.0).
- **Estado:** `Validado (modo mock/determinista en esta auditoría; proveedor real validado en v1.2.0 sin re-ejecución de pago)`

---

### E. Base de Datos MySQL 9.3.0

#### `DB-01` · Sin configuración TLS/SSL en cliente Sequelize ni `pool` parametrizado por entorno + arranque permisivo sin BD
- **Severidad:** `ALTO`
- **Evidencia:**
  1. `backend/src/config/database.js` / `database.cjs` no configuran `dialectOptions.ssl` para conexiones MySQL remotas/gestionadas.
  2. `backend/src/server.js` (L13–15): ante fallo de conexión a MySQL al arrancar, emite únicamente `logger.warn('Database not reachable during startup')` e inicia el servidor HTTP escuchando tráfico igualmente; tampoco implementa graceful shutdown ante `SIGTERM`/`SIGINT`.
  3. `.env` local opera con `DB_USER=root`.
- **Archivos afectados:** `backend/src/config/database.js`, `backend/src/config/database.cjs`, `backend/src/server.js` (L13–31).
- **Riesgo:** Tráfico BD sin cifrar entre app y MySQL administrado, pods/instancias marcadas como vivas cuando MySQL es inaccesible y cierre abrupto de transacciones vivas en reinicios.
- **Recomendación:** Exigir conexión BD exitosa en `NODE_ENV=production` antes de abrir el puerto (o fail-fast configurable), soportar `DB_SSL=true` + CA en `dialectOptions`, usar usuario MySQL de mínimo privilegio (`stockpilot_app`) y cerrar `server` + `sequelize.close()` en `SIGTERM`/`SIGINT`.
- **Estado:** `Abierto`

#### `DB-02` · Reversión incompleta en seeder `down()` y desfase menor de documentación de respaldo
- **Severidad:** `MEDIO`
- **Evidencia:**
  - `backend/seeders/202611280001-demo-seed.js` (L15–37): `down()` limpia 21 tablas, omitiendo las tablas agregadas posteriormente (`exchange_rates`, `ai_agent_runs`, `external_api_logs`, `password_reset_tokens`, `user_sessions`, `account_deletion_requests`), lo que puede fallar por FK o dejar residuos al hacer `db:seed:undo`.
  - `docs/deployment/BACKUP_AND_RESTORE.md` (L75–94) reporta 27 tablas y 4 migraciones, mientras `stockpilot_db` actual tras PR #10/#11 posee **28 tablas** y **5 migraciones** (`202612030001-create-exchange-rates.js`).
  - `/api/v1/health` (`backend/src/routes/index.js` L38) sigue respondiendo `version: '1.0.0'` en lugar de `1.2.0`.
- **Archivos afectados:** `backend/seeders/202611280001-demo-seed.js`, `docs/deployment/BACKUP_AND_RESTORE.md`, `backend/src/routes/index.js`.
- **Riesgo:** Fallo operativo en rollbacks/resets de entorno de QA y confusión diagnóstica en monitoreo (`/health`).
- **Recomendación:** Completar `down()` respetando orden FK, leer versión desde `package.json` en `/health` y actualizar `BACKUP_AND_RESTORE.md` a 28 tablas / 5 migraciones.
- **Estado:** `Abierto`

---

### F. IoT y Bodega Inteligente

#### `IOT-01` · Transacción dividida en aprobación IoT + spoofing de `origin` y colisión de folios
- **Severidad:** `ALTO`
- **Evidencia:**
  1. `backend/src/services/iot/smartWarehouseService.js` (L542–559): `reviewEvent` llama `movementService.createMovement(...)` (que abre y confirma su propia transacción) y **luego** actualiza `device_events.status = 'approved'` y resuelve alertas con `LIKE '%EVT-...%'` fuera de la misma transacción; además L495 verifica `pending_review` sin bloqueo de fila (`LOCK.UPDATE`).
  2. `smartWarehouseService.js` (L286): `const eventOrigin = payload.origin || (deviceKey ? 'hardware' : 'simulation');` permite a un cliente autenticado por `X-Device-Key` enviar `origin: 'simulation'` y falsificar el origen real del evento.
  3. `smartWarehouseService.js` (L302–303): `EVT-${1043 + count}` no es atómico bajo ingesta concurrente.
- **Archivos afectados:** `backend/src/services/iot/smartWarehouseService.js` (L286, L302–303, L495, L522, L542–568).
- **Riesgo:** Si falla la actualización del evento tras `createMovement`, el stock cambia en Kardex pero el evento permanece `pending_review`, permitiendo una segunda aprobación duplicada; una llave comprometida puede ocultar eventos físicos como simulación.
- **Recomendación:** Envolver aprobación IoT + movimiento + resolución de alertas en una sola transacción Sequelize con `LOCK.UPDATE`; derivar `origin` estrictamente de la vía de autenticación (`deviceKey ? 'hardware' : 'simulation'`); generar códigos únicos atómicos y ligar alertas por FK o entidad directa en lugar de `LIKE`.
- **Estado:** `Abierto`

#### `IOT-02` · Firmware ESP32 no apto para despliegue físico en producción
- **Severidad:** `ALTO`
- **Evidencia:** `iot/esp32_hx711_pilot/esp32_stockpilot_pilot.ino`:
  - L53: `http.begin(API_URL)` sin `WiFiClientSecure` ni validación de certificado CA para HTTPS.
  - L57: `eventKey = DEVICE_CODE + "-" + millis() + "-" + eventSeq` — `millis()` y `eventSeq` se reinician a `0` tras cada corte eléctrico/reboot, provocando rechazos idempotentes contra eventos previos o colisiones.
  - L33–35 & L51–70: bucle infinito bloqueante si falla Wi-Fi al iniciar, ausencia de reconexión automática en `loop()`, y **L70 actualiza `lastReportedKg = avgKg;` incluso si el `POST` HTTP falla o no hay red**, perdiendo el delta físico definitivamente.
- **Archivos afectados:** `iot/esp32_hx711_pilot/esp32_stockpilot_pilot.ino` (L33–70).
- **Riesgo:** Pérdida silenciosa de lecturas físicas ante caídas Wi-Fi, bloqueo del nodo y tráfico de `X-Device-Key` sin verificación TLS.
- **Recomendación:** Implementar `WiFiClientSecure` con CA raíz (o TLS pin), cola/retry local con `lastReportedKg` actualizado solo tras `HTTP 2xx`, `epoch` NTP o identificador persistido en NVS/Preferences para `eventKey`, y backoff exponencial con watchdog (`esp_task_wdt`).
- **Estado:** `Abierto`

---

### H. Frontend React + Vite

#### `FE-01` · Etiqueta rota en selector multi-empresa (`Sidebar.jsx`) y desajuste en exportación CSV de auditoría (`DashboardPage.jsx`)
- **Severidad:** `MEDIO`
- **Evidencia:**
  1. `src/components/layout/Sidebar.jsx` (L201): renderiza `{b.businessName} ({b.role})`, pero el backend (`/auth/login`, `authService.js`) entrega `{ businessId, name, currency, role, roleName }`; `b.businessName` queda `undefined`.
  2. `src/pages/dashboard/DashboardPage.jsx` (L91–96): `exportAuditCsv` accede a `entity_type` y `entity_id` inconsistentes frente a respuestas normalizadas camelCase en otros endpoints.
  3. `src/pages/auth/ForgotPasswordPage.jsx` (L32): espera `res?.resetTokenDemo` mientras `backend/src/services/authService.js` (L391) devuelve `demoResetToken`.
- **Archivos afectados:** `src/components/layout/Sidebar.jsx` (L201), `src/pages/dashboard/DashboardPage.jsx` (L91–96), `src/pages/auth/ForgotPasswordPage.jsx` (L32).
- **Riesgo:** Selector multi-empresa ilegible en UI, campos vacíos en auditoría exportada y flujo de demostración de recuperación roto.
- **Recomendación:** Alinear los contratos DTO (`b.name || b.businessName`, normalización camelCase en resumen de auditoría y `demoResetToken`) con pruebas RTL específicas.
- **Estado:** `Abierto`

#### `FE-02` · Símbolo de moneda `$` hardcodeado en pantallas operativas y paginación truncada en cliente
- **Severidad:** `MEDIO`
- **Evidencia:**
  1. Símbolo `$` fijo sin respetar moneda de empresa (`CRC`/`₡` vs `USD`/`$`) en `DashboardPage.jsx` (L160, L197), `ReportsPage.jsx` (L93), `ProductFormPage.jsx` (L245–246) y `ReplenishmentOrdersPage.jsx` (L152).
  2. `ProductsListPage.jsx` (L53): solicita `{ limit: 200 }` y filtra solo en navegador, ocultando silenciosamente productos si el catálogo supera 200 registros; además `dist/assets/xlsx-vendor-iJMskejc.js` pesa `424.03 kB` (`141.31 kB` gzip) y `ImportMovementsModal.jsx` (L2) importa `xlsx` estáticamente cuando el modal se carga.
- **Archivos afectados:** `src/pages/dashboard/DashboardPage.jsx`, `src/pages/reports/ReportsPage.jsx`, `src/pages/products/ProductFormPage.jsx`, `src/pages/suppliers/ReplenishmentOrdersPage.jsx`, `src/pages/products/ProductsListPage.jsx` (L53), `src/components/ui/ImportMovementsModal.jsx` (L2).
- **Riesgo:** Confusión financiera entre USD y CRC para empresas costarricenses y catálogo truncado en empresas medianas/grandes.
- **Recomendación:** Usar formateador centralizado según moneda del tenant, migrar búsqueda/paginación a parámetros backend reales y reemplazar `xlsx` por parser CSV/Excel seguro o lazy import dinámico sin CVEs.
- **Estado:** `Abierto`

#### `FE-03` · Calidad visual y build SPA (informativo + verificación Chrome pendiente)
- **Severidad:** `BAJO`
- **Evidencia:** Build Vite v8.3.1 exitoso (`1.63 s`), 11/11 suites RTL (`75/75` pruebas), `0` errores `oxlint` (65 warnings heredados en `only-export-components`, `no-unused-vars`, `set-state-in-effect`). En `docs/qa/FINAL_READINESS_REPORT.md` se constató bloqueo anterior para render real en Chrome headless (`DevToolsActivePort`); tampoco se ejecutó E2E real con navegador en esta sesión de auditoría.
- **Estado:** `Pendiente verificación E2E en navegador real`

---

### I. Despliegue, CI/CD y Operación

#### `OPS-01` · Ausencia de artefactos de despliegue, TLS/reverse proxy, monitoreo y escaneo de seguridad en CI
- **Severidad:** `ALTO`
- **Evidencia:**
  1. El repositorio **no contiene** `Dockerfile`, `docker-compose.yml`, configuración Nginx/Caddy, manifiestos `systemd` ni scripts de backup cron automatizado; existen únicamente guías textuales en `docs/deployment/`.
  2. `.github/workflows/ci.yml` (L61) y `.github/workflows/tests.yml` (L19) usan `npm --prefix backend install` en lugar de `npm --prefix backend ci` (no determinista respecto al lockfile); ninguno de los workflows ejecuta `npm audit`, escaneo de secretos ni pruebas bajo `NODE_ENV=production`.
  3. No existe integración de monitoreo externo (Sentry/OpenTelemetry/Prometheus) ni endpoint `/readyz` separado de `/health` (liveness vs readiness).
- **Archivos afectados:** `.github/workflows/ci.yml`, `.github/workflows/tests.yml`, raíz del proyecto.
- **Riesgo:** Despliegues manuales propensos a errores humanos, deriva de dependencias entre CI y producción, e incapacidad de detectar incidentes/latencia o vulnerabilidades conocidas antes de fusionar.
- **Recomendación:** Incorporar `npm --prefix backend ci`, gate `npm audit --omit=dev --audit-level=high` en CI, `Dockerfile` multi-stage + `docker-compose.yml` con Nginx TLS y healthchecks diferenciados `/healthz` y `/readyz`.
- **Estado:** `Abierto`

---

## 5. Anexos y Documentación Relacionada

- **Auditoría de Seguridad:** [`docs/audit/SECURITY_AUDIT.md`](./SECURITY_AUDIT.md)
- **Auditoría Multi-tenancy:** [`docs/audit/MULTITENANCY_AUDIT.md`](./MULTITENANCY_AUDIT.md)
- **Estado Real de Integraciones:** [`docs/audit/INTEGRATION_STATUS.md`](./INTEGRATION_STATUS.md)
- **Plan de Acción Priorizado (P0–P3):** [`docs/audit/PRODUCTION_ACTION_PLAN.md`](./PRODUCTION_ACTION_PLAN.md)
