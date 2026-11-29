# Matriz de Trazabilidad FWD — StockPilot

> Requerimientos oficiales del Anteproyecto v2.0: **32 RF**, **18 RNF** y **17 HU**.

---

## 1. Requerimientos Funcionales (RF-01 a RF-32)

| Código | Nombre | Módulo | HU | Endpoint / Archivo objetivo | Pruebas | Mockup | Estado | Evidencia |
|---|---|---|---|---|---|---|---|---|
| RF-01 | Registro de empresa | Autenticación | HU-01 | `POST /api/v1/auth/register` | `auth.integration.test.js` | 14 | Pendiente | — |
| RF-02 | Inicio de sesión | Autenticación | HU-02 | `POST /api/v1/auth/login` | `auth.integration.test.js` | 13 | Pendiente | — |
| RF-03 | Recuperación | Autenticación | HU-02 | `POST /api/v1/auth/forgot-password`, `/reset-password` | `auth.integration.test.js` | 15 | Pendiente | — |
| RF-04 | Multiempresa | Seguridad | HU-03 | `authenticate.js`, `authorize.js`, `POST /api/v1/auth/switch-business` | `rbac_multitenant.integration.test.js` | 23 | Pendiente | — |
| RF-05 | Roles y permisos | Administración | HU-03 | `/api/v1/users`, `/api/v1/roles` | `rbac_multitenant.integration.test.js` | 23 | Pendiente | — |
| RF-06 | Productos | Catálogo | HU-04 | `/api/v1/products` | `inventory_movements.integration.test.js` | 02, 04 | Pendiente | — |
| RF-07 | Categorías | Catálogo | HU-04 | `/api/v1/categories` | `inventory_movements.integration.test.js` | 21 | Pendiente | — |
| RF-08 | Proveedores | Compras | HU-10 | `/api/v1/suppliers`, `/api/v1/replenishment-orders` | `suppliers_reports.integration.test.js` | 22, 25 | Pendiente | — |
| RF-09 | Identificadores | Catálogo | HU-04, HU-05 | `skuTaxonomy.js`, `products.sku/barcode/qr_code` | `taxonomy.test.js` | 02, 04 | En desarrollo | Frontend base |
| RF-10 | Resolver escaneo | Escáner | HU-05 | `POST /api/v1/scan/resolve`, `ScannerPage.jsx` | `inventory_movements.integration.test.js` | 03, 44 | Pendiente | — |
| RF-11 | Registrar entrada | Movimientos | HU-06 | `POST /api/v1/movements` (`ENTRY`) | `inventory_movements.integration.test.js` | 05 | Pendiente | — |
| RF-12 | Registrar salida | Movimientos | HU-07 | `POST /api/v1/movements` (`EXIT`) | `inventory_movements.integration.test.js` | 05 | Pendiente | — |
| RF-13 | Ajustes y devoluciones | Movimientos | HU-06, HU-07 | `POST /api/v1/movements` (`ADJUSTMENT`, `RETURN`) | `inventory_movements.integration.test.js` | 05 | Pendiente | — |
| RF-14 | Evitar saldo negativo | Inventario | HU-07 | `movementService.js` (`stockAfter < 0`) | `inventory_movements.integration.test.js` | 05 | Pendiente | — |
| RF-15 | Transacción de movimiento | Inventario | HU-06, HU-07, HU-12 | `sequelize.transaction()` en `movementService.js` | `inventory_movements.integration.test.js` | 05, 11 | Pendiente | — |
| RF-16 | Kardex | Movimientos | HU-06, HU-08 | `GET /api/v1/movements` | `inventory_movements.integration.test.js` | 05, 04 | Pendiente | — |
| RF-17 | Existencias por ubicación | Inventario | HU-08 | `GET /api/v1/balances`, `/api/v1/locations` | `inventory_movements.integration.test.js` | 20 | Pendiente | — |
| RF-18 | Alertas | Alertas | HU-09 | `/api/v1/alerts`, `alertService.js` | `suppliers_reports.integration.test.js` | 06 | Pendiente | — |
| RF-19 | Reportes | Reportes | HU-08 | `/api/v1/reports` | `suppliers_reports.integration.test.js` | 07 | Pendiente | — |
| RF-20 | Dashboard por rol | Dashboard | HU-02, HU-03 | `GET /api/v1/dashboard/summary`, `DashboardPage.jsx` | `suppliers_reports.integration.test.js` | 01, 16–19, 42 | Pendiente | — |
| RF-21 | API BCCR | Integraciones | HU-13 | `/api/v1/integrations/bccr`, `bccrService.js` | `integrations_agents.integration.test.js` | 26, 27 | Pendiente | — |
| RF-22 | API Open Food Facts | Integraciones | HU-14 | `/api/v1/integrations/open-food-facts/:barcode` | `integrations_agents.integration.test.js` | 26, 28 | Pendiente | — |
| RF-23 | Ocho agentes IA | IA | HU-10, HU-11 | `/api/v1/agents`, `/api/v1/agents/:code/run` | `integrations_agents.integration.test.js` | 08, 29–37 | Pendiente | — |
| RF-24 | Historial IA | IA / Auditoría | HU-11, HU-15 | `GET /api/v1/agents/runs` (`ai_agent_runs`) | `integrations_agents.integration.test.js` | 29–37 | Pendiente | — |
| RF-25 | Aprobación de recomendaciones | IA / Seguridad | HU-10 | `POST /api/v1/replenishment-orders/:id/approve` | `integrations_agents.integration.test.js` | 25, 32 | Pendiente | — |
| RF-26 | Registrar evento IoT | Bodega Inteligente | HU-12 | `POST /api/v1/iot/events`, `smartWarehouseService.js` | `iot_governance.integration.test.js` | 09, 10 | Pendiente | — |
| RF-27 | Revisión IoT | Bodega Inteligente | HU-12 | `POST /api/v1/iot/events/:id/review` | `iot_governance.integration.test.js` | 11, 12 | Pendiente | — |
| RF-28 | Automatización interna | Automatización | HU-09 | `alertService.js`, `iot/smartWarehouseService.js` | `suppliers_reports.integration.test.js` | 06, 26 | Pendiente | — |
| RF-29 | Aceptación legal | Gobernanza | HU-01, HU-16 | `/api/v1/governance/privacy`, `/terms`, `/consents` | `iot_governance.integration.test.js` | 14, 39, 40 | Pendiente | — |
| RF-30 | Solicitud de supresión | Gobernanza | HU-17 | `/api/v1/governance/deletion-requests` | `iot_governance.integration.test.js` | 38, 41 | Pendiente | — |
| RF-31 | Auditoría | Auditoría | HU-03, HU-09, HU-15, HU-17 | `GET /api/v1/audit-logs`, `auditService.js` | `iot_governance.integration.test.js` | 19, 38 | Pendiente | — |
| RF-32 | Configuración | Configuración | HU-01 | `/api/v1/settings` | `rbac_multitenant.integration.test.js` | 24 | Pendiente | — |

---

## 2. Requerimientos No Funcionales (RNF-01 a RNF-18)

| Código | Atributo | Descripción verificable | Archivo / Control objetivo | Pruebas | Estado | Evidencia |
|---|---|---|---|---|---|---|
| RNF-01 | Contraseñas | Hash `bcryptjs` en almacenamiento y comparación | `backend/src/services/authService.js` | `auth.integration.test.js` | Pendiente | — |
| RNF-02 | JWT | Firma con secreto `.env`, expiración y revocación de sesión | `authService.js`, `authenticate.js` | `auth.integration.test.js` | Pendiente | — |
| RNF-03 | Autorización | RBAC backend en todos los endpoints protegidos | `backend/src/middlewares/authorize.js` | `rbac_multitenant.integration.test.js` | Pendiente | — |
| RNF-04 | Aislamiento tenant | Validación de `req.tenantId` por empresa | `authenticate.js`, servicios de dominio | `rbac_multitenant.integration.test.js` | Pendiente | — |
| RNF-05 | Validación | Esquemas `Zod` en entradas backend + validadores UI | `backend/src/validators/*`, `validate.js` | Todas las suites | Pendiente | — |
| RNF-06 | Integridad | Transacciones, bloqueo/versionado e `idempotency_key` | `movementService.js`, migraciones | `inventory_movements.integration.test.js` | Pendiente | — |
| RNF-07 | Rendimiento | Consultas frecuentes < 2s con índices SQL | Índices en migraciones MySQL | Pruebas de integración | Pendiente | — |
| RNF-08 | Responsive | Soporte `375px`, `768px`, `1280px+` | `responsive.css`, `MobileNavigation.jsx` | Validación build + tests UI | Pendiente | — |
| RNF-09 | Accesibilidad | HTML semántico, labels, teclado, contraste y texto+icono | `accessibility.css`, `StatusBadge.jsx` | `uiComponents.test.jsx` | En desarrollo | Frontend base |
| RNF-10 | Mantenibilidad | Capas separadas rutas/controladores/servicios/modelos/docs | `backend/src/*`, `docs/` | `oxlint`, estructura | Pendiente | — |
| RNF-11 | Disponibilidad | Timeout, manejo de errores y fallback en APIs/IA | `bccrService.js`, `openFoodFactsService.js`, `aiProviderAdapter.js` | `integrations_agents.integration.test.js` | Pendiente | — |
| RNF-12 | Protección de datos | Minimización PII, retención y derechos Ley 8968 | `governanceService.js`, `aiService` redacción | `iot_governance.integration.test.js` | Pendiente | — |
| RNF-13 | Trazabilidad | Registro de movimientos, auditoría, APIs e IA sin secretos | `audit_logs`, `external_api_logs`, `ai_agent_runs` | `iot_governance.integration.test.js` | Pendiente | — |
| RNF-14 | Pruebas | Suite automatizada con comando único (`npm run test:all`) | `package.json`, `jest.config.cjs`, CI | Jest + Supertest + RTL | En desarrollo | 9 suites front |
| RNF-15 | Configuración segura | Secretos fuera de Git (`.gitignore` + `.env.example`) | `.gitignore`, `.env.example`, `backend/.env.example` | Inspección Git | En desarrollo | `.gitignore` |
| RNF-16 | Transporte seguro | Helmet, CORS restringido, rate limiting, guía HTTPS | `backend/src/app.js`, `rateLimiter.js` | `health.test.js` | Pendiente | — |
| RNF-17 | Respaldo | Procedimiento backup, restauración y rollback MySQL | `docs/deployment/PRODUCTION_GUIDE.md` | Revisión documental | Pendiente | — |
| RNF-18 | Observabilidad | Logger estructurado con correlación `X-Request-Id` y redacción | `backend/src/utils/logger.js` | `health.test.js` | Pendiente | — |

---

## 3. Historias de Usuario (HU-01 a HU-17)

| Código | Actor | Resumen | RF / RNF | Pruebas | Mockup | Estado |
|---|---|---|---|---|---|---|
| HU-01 | Administrador | Registrar empresa y cuenta admin inicial con aceptación legal | RF-01, RF-29, RNF-01 | `auth.integration.test.js` | 14 | Pendiente |
| HU-02 | Usuario | Iniciar sesión segura con JWT y recuperación | RF-02, RF-03, RNF-01, RNF-02 | `auth.integration.test.js` | 13, 15 | Pendiente |
| HU-03 | Administrador | Asignar roles y permisos por empresa | RF-04, RF-05, RNF-03, RNF-04 | `rbac_multitenant.integration.test.js` | 23 | Pendiente |
| HU-04 | Encargado | Crear y mantener productos y categorías | RF-06, RF-07, RF-09, RNF-05 | `inventory_movements.integration.test.js` | 02, 21 | Pendiente |
| HU-05 | Operador | Escanear QR/barcode con fallback manual | RF-09, RF-10, RNF-06 | `inventory_movements.integration.test.js` | 03, 44 | Pendiente |
| HU-06 | Operador | Registrar entradas con transacción e idempotencia | RF-11, RF-15, RF-16, RNF-06 | `inventory_movements.integration.test.js` | 05 | Pendiente |
| HU-07 | Operador | Registrar salidas evitando saldo negativo | RF-12, RF-14, RF-15, RNF-06 | `inventory_movements.integration.test.js` | 05 | Pendiente |
| HU-08 | Encargado | Consultar saldos por producto y ubicación | RF-16, RF-17, RNF-04 | `inventory_movements.integration.test.js` | 20 | Pendiente |
| HU-09 | Administrador | Recibir alertas de mínimos y agotados sin duplicados | RF-18, RF-31 | `suppliers_reports.integration.test.js` | 06 | Pendiente |
| HU-10 | Compras | Recibir sugerencias de reposición sujetas a aprobación | RF-23, RF-25, RNF-11 | `integrations_agents.integration.test.js` | 25, 32 | Pendiente |
| HU-11 | Usuario autorizado | Consultar agentes IA con contexto y trazabilidad | RF-23, RF-24, RNF-12, RNF-13 | `integrations_agents.integration.test.js` | 08, 29–37 | Pendiente |
| HU-12 | Encargado | Revisar eventos IoT ambiguos antes de alterar saldo | RF-26, RF-27, RF-15 | `iot_governance.integration.test.js` | 09–12 | Pendiente |
| HU-13 | Encargado | Consultar tipo de cambio BCCR desde backend | RF-21, RNF-11, RNF-15 | `integrations_agents.integration.test.js` | 27 | Pendiente |
| HU-14 | Encargado | Completar ficha de producto con Open Food Facts | RF-22, RF-06, RNF-11 | `integrations_agents.integration.test.js` | 28 | Pendiente |
| HU-15 | Auditor | Consultar auditoría e historial IA en solo lectura | RF-24, RF-31, RNF-03 | `iot_governance.integration.test.js` | 19 | Pendiente |
| HU-16 | Usuario | Consultar y aceptar política y términos vigentes | RF-29, RNF-12 | `iot_governance.integration.test.js` | 39, 40 | Pendiente |
| HU-17 | Usuario | Solicitar eliminación de cuenta verificando identidad | RF-30, RF-31, RNF-12 | `iot_governance.integration.test.js` | 38, 41 | Pendiente |
