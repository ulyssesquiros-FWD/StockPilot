# Matriz de Trazabilidad FWD — StockPilot

> Requerimientos oficiales del Anteproyecto v2.0: **32 RF**, **18 RNF** y **17 HU** verificados con código real y suites automatizadas en verde.

---

## 1. Requerimientos Funcionales (RF-01 a RF-32)

| Código | Nombre | Módulo | HU | Endpoint / Archivo implementado | Pruebas verificadas | Mockup | Estado |
|---|---|---|---|---|---|---|---|
| RF-01 | Registro de empresa | Autenticación | HU-01 | `POST /api/v1/auth/register`, `RegisterPage.jsx` | `auth.integration.test.js`, `auth.test.js` | 14 | **Implementado y verificado** |
| RF-02 | Inicio de sesión | Autenticación | HU-02 | `POST /api/v1/auth/login`, `LoginPage.jsx` | `auth.integration.test.js`, `auth.test.js` | 13 | **Implementado y verificado** |
| RF-03 | Recuperación | Autenticación | HU-02 | `POST /api/v1/auth/forgot-password`, `/reset-password`, `ForgotPasswordPage.jsx` | `auth.integration.test.js` | 15 | **Implementado y verificado** |
| RF-04 | Multiempresa | Seguridad | HU-03 | `authenticate.js`, `POST /api/v1/auth/switch-business`, `Sidebar.jsx` | `rbac_multitenant.integration.test.js` | 23 | **Implementado y verificado** |
| RF-05 | Roles y permisos | Administración | HU-03 | `authorize.js`, `/api/v1/users`, `/api/v1/roles`, `UsersPage.jsx` | `rbac_multitenant.integration.test.js`, `permissions.test.js` | 23 | **Implementado y verificado** |
| RF-06 | Productos | Catálogo | HU-04 | `/api/v1/products`, `ProductsListPage.jsx`, `ProductFormPage.jsx` | `inventory_movements.integration.test.js` | 02, 04 | **Implementado y verificado** |
| RF-07 | Categorías | Catálogo | HU-04 | `/api/v1/categories`, `CategoriesPage.jsx` | `inventory_movements.integration.test.js` | 21 | **Implementado y verificado** |
| RF-08 | Proveedores | Compras | HU-10 | `/api/v1/suppliers`, `/api/v1/replenishment-orders`, `SuppliersPage.jsx` | `suppliers_reports.integration.test.js` | 22, 25 | **Implementado y verificado** |
| RF-09 | Identificadores | Catálogo | HU-04, HU-05 | `skuTaxonomy.js`, `QrCodeSvg.jsx`, `ProductDetailPage.jsx` | `taxonomy.test.js`, `inventory_movements.integration.test.js` | 02, 04 | **Implementado y verificado** |
| RF-10 | Resolver escaneo | Escáner | HU-05 | `POST /api/v1/scan/resolve`, `ScannerPage.jsx` | `inventory_movements.integration.test.js`, `scannerAndGovernance.test.jsx` | 03, 44 | **Implementado y verificado** |
| RF-11 | Registrar entrada | Movimientos | HU-06 | `POST /api/v1/movements` (`ENTRY`), `MovementsPage.jsx` | `inventory_movements.integration.test.js` | 05 | **Implementado y verificado** |
| RF-12 | Registrar salida | Movimientos | HU-07 | `POST /api/v1/movements` (`EXIT`), `MovementsPage.jsx` | `inventory_movements.integration.test.js` | 05 | **Implementado y verificado** |
| RF-13 | Ajustes y devoluciones | Movimientos | HU-06, HU-07 | `POST /api/v1/movements` (`ADJUSTMENT`, `RETURN`), `BulkMovementsModal.jsx` | `inventory_movements.integration.test.js` | 05 | **Implementado y verificado** |
| RF-14 | Evitar saldo negativo | Inventario | HU-07 | `movementService.js` (`INSUFFICIENT_STOCK`), `ScannerPage.jsx` | `inventory_movements.integration.test.js`, `scannerAndGovernance.test.jsx` | 05 | **Implementado y verificado** |
| RF-15 | Transacción de movimiento | Inventario | HU-06, HU-07, HU-12 | `sequelize.transaction()` + `LOCK.UPDATE` / `version` | `inventory_movements.integration.test.js` | 05, 11 | **Implementado y verificado** |
| RF-16 | Kardex | Movimientos | HU-06, HU-08 | `GET /api/v1/movements`, `MovementsPage.jsx`, `ProductDetailPage.jsx` | `inventory_movements.integration.test.js` | 05, 04 | **Implementado y verificado** |
| RF-17 | Existencias por ubicación | Inventario | HU-08 | `GET /api/v1/balances`, `/api/v1/locations`, `InventoryPage.jsx` | `inventory_movements.integration.test.js` | 20 | **Implementado y verificado** |
| RF-18 | Alertas | Alertas | HU-09 | `/api/v1/alerts`, `alertEvaluator.js`, `AlertsPage.jsx` | `suppliers_reports.integration.test.js` | 06 | **Implementado y verificado** |
| RF-19 | Reportes | Reportes | HU-08 | `/api/v1/reports`, `ReportsPage.jsx`, `PdfReportModal.jsx` | `suppliers_reports.integration.test.js`, `pdfReport.test.js` | 07 | **Implementado y verificado** |
| RF-20 | Dashboard por rol | Dashboard | HU-02, HU-03 | `GET /api/v1/dashboard/summary`, `DashboardPage.jsx` | `suppliers_reports.integration.test.js` | 01, 16–19, 42 | **Implementado y verificado** |
| RF-21 | API BCCR | Integraciones | HU-13 | `/api/v1/integrations/bccr`, `BccrExchangePage.jsx` | `integrations_agents.integration.test.js`, `currency.test.js` | 26, 27 | **Implementado y verificado** |
| RF-22 | API Open Food Facts | Integraciones | HU-14 | `/api/v1/integrations/open-food-facts/:barcode`, `OpenFoodFactsPage.jsx` | `integrations_agents.integration.test.js` | 26, 28 | **Implementado y verificado** |
| RF-23 | Ocho agentes IA | IA | HU-10, HU-11 | `/api/v1/agents`, `/api/v1/agents/:code/run`, `AIAgentsCenterPage.jsx` | `integrations_agents.integration.test.js` | 08, 29–37 | **Implementado y verificado** |
| RF-24 | Historial IA | IA / Auditoría | HU-11, HU-15 | `GET /api/v1/agents/runs`, `AIAgentDetailPage.jsx` | `integrations_agents.integration.test.js` | 29–37 | **Implementado y verificado** |
| RF-25 | Aprobación de recomendaciones | IA / Seguridad | HU-10 | `ReplenishmentOrdersPage.jsx`, `AIAgentDetailPage.jsx` (`AG-03`) | `integrations_agents.integration.test.js` | 25, 32 | **Implementado y verificado** |
| RF-26 | Registrar evento IoT | Bodega Inteligente | HU-12 | `POST /api/v1/iot/events`, `SmartWarehousePage.jsx`, `IoTDevicesPage.jsx` | `iot_governance.integration.test.js` | 09, 10 | **Implementado y verificado** |
| RF-27 | Revisión IoT | Bodega Inteligente | HU-12 | `POST /api/v1/iot/events/:id/review`, `IoTEventReviewPage.jsx` | `iot_governance.integration.test.js` | 11, 12 | **Implementado y verificado** |
| RF-28 | Automatización interna y n8n | Automatización | HU-09 | `alertEvaluator.js`, `n8n/WF-01..03.json`, `recordN8nWorkflowLog` | `suppliers_reports.integration.test.js` | 06, 26 | **Implementado y verificado** |
| RF-29 | Aceptación legal | Gobernanza | HU-01, HU-16 | `/api/v1/governance/privacy`, `/terms`, `/consents` | `iot_governance.integration.test.js` | 14, 39, 40 | **Implementado y verificado** |
| RF-30 | Solicitud de supresión | Gobernanza | HU-17 | `/api/v1/governance/deletion-requests`, `AccountDeletionPage.jsx` | `iot_governance.integration.test.js`, `scannerAndGovernance.test.jsx` | 38, 41 | **Implementado y verificado** |
| RF-31 | Auditoría | Auditoría | HU-03, HU-09, HU-15, HU-17 | `GET /api/v1/audit-logs`, `auditService.js`, `DashboardPage.jsx` (`auditor`) | `iot_governance.integration.test.js` | 19, 38 | **Implementado y verificado** |
| RF-32 | Configuración | Configuración | HU-01 | `/api/v1/settings`, `SettingsPage.jsx`, `SettingsContext.jsx` | `rbac_multitenant.integration.test.js` | 24 | **Implementado y verificado** |

---

## 2. Requerimientos No Funcionales (RNF-01 a RNF-18)

| Código | Atributo | Control implementado | Archivo / Evidencia | Estado |
|---|---|---|---|---|
| RNF-01 | Contraseñas | Hash `bcryptjs` en registro, usuarios semilla y verificación | `authService.js`, `governanceService.js` (`auth.integration.test.js`) | **Verificado** |
| RNF-02 | JWT | Firma con `JWT_SECRET`, expiración y revocación `jti` en `user_sessions` | `authenticate.js`, `authService.js` (`auth.integration.test.js`) | **Verificado** |
| RNF-03 | Autorización | RBAC backend en todas las rutas con 5 roles | `authorize.js`, `rbac_multitenant.integration.test.js` | **Verificado** |
| RNF-04 | Aislamiento tenant | `req.tenantId` obligatorio en queries SQL y bloqueos cross-tenant | `authenticate.js`, servicios de dominio (`rbac_multitenant.integration.test.js`) | **Verificado** |
| RNF-05 | Validación | Esquemas `Zod` + middleware `validate` + validadores frontend | `backend/src/validators/*`, `validators.test.js` | **Verificado** |
| RNF-06 | Integridad | Transacciones, `LOCK.UPDATE`, versión optimista e `idempotencyKey` | `movementService.js` (`inventory_movements.integration.test.js`) | **Verificado** |
| RNF-07 | Rendimiento | Índices SQL compuestos en migraciones + paginación catálogo | `backend/migrations/202611280001..0003*.js`, `database.test.js` | **Verificado** |
| RNF-08 | Responsive | Breakpoints `375px`, `768px`, `1280px+`, cards móviles y bottom bar | `responsive.css`, `MobileNavigation.jsx`, `vite build` | **Verificado** |
| RNF-09 | Accesibilidad | Labels asociados, `role="alert"`, skip link, contraste, tamaño texto | `accessibility.css`, `uiComponents.test.jsx`, `scannerAndGovernance.test.jsx` | **Verificado** |
| RNF-10 | Mantenibilidad | Capas Express separadas + arquitectura React modular + `oxlint` (0 errores) | `backend/src/`, `src/`, `docs/` | **Verificado** |
| RNF-11 | Disponibilidad | Timeouts, caché BCCR y fallback SQL determinista en los 8 agentes | `bccrService.js`, `openFoodFactsService.js`, `aiProviderAdapter.js` | **Verificado** |
| RNF-12 | Protección de datos | Redacción PII en IA, consentimientos y anonimización Ley N.° 8968 | `governanceService.js`, `agentService.js` | **Verificado** |
| RNF-13 | Trazabilidad | `audit_logs`, `external_api_logs`, `ai_agent_runs` y Kardex sin secretos | `logger.js`, `iot_governance.integration.test.js` | **Verificado** |
| RNF-14 | Pruebas | 18 suites / 91 pruebas automatizadas + GitHub Actions CI/CD | `npm run test:all`, `.github/workflows/{ci,tests}.yml` | **Verificado** |
| RNF-15 | Configuración segura | `.env` ignorado por Git + plantillas `.env.example` sin secretos | `.gitignore`, `.env.example`, `backend/.env.example` | **Verificado** |
| RNF-16 | Transporte seguro | `helmet`, `cors`, `rateLimiter` y guía HTTPS en producción | `backend/src/app.js`, `docs/deployment/PRODUCTION_GUIDE.md` | **Verificado** |
| RNF-17 | Respaldo | Procedimientos `mysqldump`, restauración y rollback Sequelize | `docs/deployment/PRODUCTION_GUIDE.md` | **Verificado** |
| RNF-18 | Observabilidad | `requestContext` (`X-Request-Id`), logger JSON redactado y `/health` | `backend/src/utils/logger.js`, `health.test.js` | **Verificado** |

---

## 3. Historias de Usuario (HU-01 a HU-17)

| Código | Actor | Resumen | RF / RNF | Pruebas que la validan | Mockup | Estado |
|---|---|---|---|---|---|---|
| HU-01 | Administrador | Registrar empresa y cuenta admin inicial con aceptación legal | RF-01, RF-29, RNF-01 | `auth.integration.test.js`, `auth.test.js` | 14 | **Completa** |
| HU-02 | Usuario | Iniciar sesión segura con JWT y recuperación | RF-02, RF-03, RNF-01, RNF-02 | `auth.integration.test.js`, `auth.test.js` | 13, 15 | **Completa** |
| HU-03 | Administrador | Asignar roles y permisos por empresa | RF-04, RF-05, RNF-03, RNF-04 | `rbac_multitenant.integration.test.js`, `permissions.test.js` | 23 | **Completa** |
| HU-04 | Encargado | Crear y mantener productos y categorías | RF-06, RF-07, RF-09, RNF-05 | `inventory_movements.integration.test.js`, `taxonomy.test.js` | 02, 21 | **Completa** |
| HU-05 | Operador | Escanear QR/barcode con fallback manual y confirmación | RF-09, RF-10, RNF-06 | `inventory_movements.integration.test.js`, `scannerAndGovernance.test.jsx` | 03, 44 | **Completa** |
| HU-06 | Operador | Registrar entradas con transacción e idempotencia | RF-11, RF-15, RF-16, RNF-06 | `inventory_movements.integration.test.js` | 05 | **Completa** |
| HU-07 | Operador | Registrar salidas evitando saldo negativo | RF-12, RF-14, RF-15, RNF-06 | `inventory_movements.integration.test.js`, `scannerAndGovernance.test.jsx` | 05 | **Completa** |
| HU-08 | Encargado | Consultar saldos por producto y ubicación y exportar reportes | RF-16, RF-17, RF-19 | `inventory_movements.integration.test.js`, `suppliers_reports.integration.test.js` | 20, 07 | **Completa** |
| HU-09 | Administrador | Recibir alertas de mínimos y agotados sin duplicados | RF-18, RF-28, RF-31 | `suppliers_reports.integration.test.js` | 06 | **Completa** |
| HU-10 | Compras | Recibir sugerencias de reposición sujetas a aprobación | RF-23, RF-25, RNF-11 | `integrations_agents.integration.test.js` | 25, 32 | **Completa** |
| HU-11 | Usuario autorizado | Consultar 8 agentes IA con contexto y trazabilidad | RF-23, RF-24, RNF-12, RNF-13 | `integrations_agents.integration.test.js` | 08, 29–37 | **Completa** |
| HU-12 | Encargado | Revisar eventos IoT ambiguos antes de alterar saldo | RF-26, RF-27, RF-15 | `iot_governance.integration.test.js` | 09–12 | **Completa** |
| HU-13 | Encargado | Consultar tipo de cambio BCCR desde backend | RF-21, RNF-11, RNF-15 | `integrations_agents.integration.test.js`, `currency.test.js` | 27 | **Completa** |
| HU-14 | Encargado | Completar ficha de producto con Open Food Facts | RF-22, RF-06, RNF-11 | `integrations_agents.integration.test.js` | 28 | **Completa** |
| HU-15 | Auditor | Consultar auditoría e historial IA en solo lectura | RF-24, RF-31, RNF-03 | `iot_governance.integration.test.js` | 19 | **Completa** |
| HU-16 | Usuario | Consultar y aceptar política y términos vigentes | RF-29, RNF-12 | `iot_governance.integration.test.js` | 39, 40 | **Completa** |
| HU-17 | Usuario | Solicitar eliminación de cuenta verificando identidad | RF-30, RF-31, RNF-12 | `iot_governance.integration.test.js`, `scannerAndGovernance.test.jsx` | 38, 41 | **Completa** |
