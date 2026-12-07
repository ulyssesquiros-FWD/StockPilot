# Matriz de Trazabilidad FWD — StockPilot v1.1

> Requerimientos oficiales del Anteproyecto v2.0: **32 RF**, **18 RNF** y **17 HU**.  
> **Estados oficiales estrictos utilizados en v1.1:** `Pendiente`, `En desarrollo`, `Implementado`, `Validado`, `Bloqueado`, `Pendiente de hardware`, `Pendiente de credenciales`.

---

## 1. Requerimientos Funcionales (RF-01 a RF-32)

| Código | Nombre | Módulo | HU | Endpoint / Archivo implementado | Pruebas verificadas (MySQL 9.3.0 / RTL) | Mockup | Estado v1.1 |
|---|---|---|---|---|---|---|---|
| RF-01 | Registro de empresa | Autenticación | HU-01 | `POST /api/v1/auth/register`, `RegisterPage.jsx` | `auth.integration.test.js`, `auth.test.js` | 14 | **Validado** |
| RF-02 | Inicio de sesión | Autenticación | HU-02 | `POST /api/v1/auth/login`, `LoginPage.jsx` | `auth.integration.test.js`, `auth.test.js` | 13 | **Validado** |
| RF-03 | Recuperación | Autenticación | HU-02 | `POST /api/v1/auth/forgot-password`, `/reset-password`, `ForgotPasswordPage.jsx` | `auth.integration.test.js` | 15 | **Validado** |
| RF-04 | Multiempresa | Seguridad | HU-03 | `authenticate.js`, `POST /api/v1/auth/switch-business`, `Sidebar.jsx` | `rbac_multitenant.integration.test.js`, `qa_roles_and_multitenant.integration.test.js` | 23 | **Validado** |
| RF-05 | Roles y permisos | Administración | HU-03 | `authorize.js`, `/api/v1/users`, `/api/v1/roles`, `UsersPage.jsx` | `qa_roles_and_multitenant.integration.test.js`, `permissions.test.js` | 23 | **Validado** |
| RF-06 | Productos | Catálogo | HU-04 | `/api/v1/products`, `ProductsListPage.jsx`, `ProductFormPage.jsx` | `inventory_movements.integration.test.js`, `qa_roles_and_multitenant.integration.test.js` | 02, 04 | **Validado** |
| RF-07 | Categorías | Catálogo | HU-04 | `/api/v1/categories`, `CategoriesPage.jsx` | `inventory_movements.integration.test.js`, `qa_roles_and_multitenant.integration.test.js` | 21 | **Validado** |
| RF-08 | Proveedores | Compras | HU-10 | `/api/v1/suppliers`, `/api/v1/replenishment-orders`, `SuppliersPage.jsx` | `suppliers_reports.integration.test.js`, `qa_roles_and_multitenant.integration.test.js` | 22, 25 | **Validado** |
| RF-09 | Identificadores | Catálogo | HU-04, HU-05 | `skuTaxonomy.js`, `QrCodeSvg.jsx`, `ProductDetailPage.jsx` | `taxonomy.test.js`, `inventory_movements.integration.test.js` | 02, 04 | **Validado** |
| RF-10 | Resolver escaneo | Escáner | HU-05 | `POST /api/v1/scan/resolve`, `ScannerPage.jsx` | `qa_roles_and_multitenant.integration.test.js`, `scannerAndGovernance.test.jsx` | 03, 44 | **Validado** |
| RF-11 | Registrar entrada | Movimientos | HU-06 | `POST /api/v1/movements` (`ENTRY`), `MovementsPage.jsx` | `qa_inventory_mysql_transactions.integration.test.js` | 05 | **Validado** |
| RF-12 | Registrar salida | Movimientos | HU-07 | `POST /api/v1/movements` (`EXIT`), `MovementsPage.jsx` | `qa_inventory_mysql_transactions.integration.test.js` | 05 | **Validado** |
| RF-13 | Ajustes y devoluciones | Movimientos | HU-06, HU-07 | `POST /api/v1/movements` (`ADJUSTMENT`, `RETURN`), `BulkMovementsModal.jsx` | `qa_inventory_mysql_transactions.integration.test.js`, `qa_roles_and_multitenant.integration.test.js` | 05 | **Validado** |
| RF-14 | Evitar saldo negativo | Inventario | HU-07 | `movementService.js` (`INSUFFICIENT_STOCK`), `ScannerPage.jsx` | `qa_inventory_mysql_transactions.integration.test.js` (concurrencia real MySQL) | 05 | **Validado** |
| RF-15 | Transacción de movimiento | Inventario | HU-06, HU-07, HU-12 | `sequelize.transaction()` + `LOCK.UPDATE` / `version` + rollback | `qa_inventory_mysql_transactions.integration.test.js` (rollback verificado) | 05, 11 | **Validado** |
| RF-16 | Kardex | Movimientos | HU-06, HU-08 | `GET /api/v1/movements`, `MovementsPage.jsx`, `ProductDetailPage.jsx` | `qa_inventory_mysql_transactions.integration.test.js` | 05, 04 | **Validado** |
| RF-17 | Existencias por ubicación | Inventario | HU-08 | `GET /api/v1/balances`, `/api/v1/locations`, `InventoryPage.jsx` | `qa_inventory_mysql_transactions.integration.test.js` (traslado coordinado) | 20 | **Validado** |
| RF-18 | Alertas | Alertas | HU-09 | `/api/v1/alerts`, `alertEvaluator.js`, `AlertsPage.jsx` | `suppliers_reports.integration.test.js`, `qa_inventory_mysql_transactions.integration.test.js` | 06 | **Validado** |
| RF-19 | Reportes | Reportes | HU-08 | `/api/v1/reports`, `ReportsPage.jsx`, `PdfReportModal.jsx` | `suppliers_reports.integration.test.js`, `pdfReport.test.js` | 07 | **Validado** |
| RF-20 | Dashboard por rol | Dashboard | HU-02, HU-03 | `GET /api/v1/dashboard/summary`, `DashboardPage.jsx` | `qa_roles_and_multitenant.integration.test.js` | 01, 16–19, 42 | **Validado** |
| RF-21 | Tipo de cambio USD/CRC | Integraciones | HU-13 | `/api/v1/integrations/exchange-rates` (+ compat. `/bccr`), `BccrExchangePage.jsx` | `qa_exchange_rates_multiprovider.integration.test.js` + consulta real `PaginasWeb` & `Frankfurter v2` (2026-12-03; disponibilidad continua externa `no verificado`; WS BCCR legado conservado) | 26, 27 | **Validado** |
| RF-22 | API Open Food Facts | Integraciones | HU-14 | `/api/v1/integrations/open-food-facts/:barcode`, `OpenFoodFactsPage.jsx` | `qa_external_integrations.integration.test.js` + prueba real en vivo `world.openfoodfacts.org` | 26, 28 | **Validado** |
| RF-23 | Ocho agentes IA | IA | HU-10, HU-11 | `/api/v1/agents`, `/api/v1/agents/status`, `/api/v1/agents/:code/run`, `AIAgentsCenterPage.jsx` | `qa_ai_agents.integration.test.js`, `qa_deepseek_provider.integration.test.js` + validación real en vivo DeepSeek `deepseek-flash` (8/8 `origin: "provider"`) | 08, 29–37 | **Validado** |
| RF-24 | Historial IA | IA / Auditoría | HU-11, HU-15 | `GET /api/v1/agents/runs`, `AIAgentDetailPage.jsx` | `qa_ai_agents.integration.test.js` | 29–37 | **Validado** |
| RF-25 | Aprobación de recomendaciones | IA / Seguridad | HU-10 | `ReplenishmentOrdersPage.jsx`, `AIAgentDetailPage.jsx` (`AG-03`) | `qa_ai_agents.integration.test.js`, `suppliers_reports.integration.test.js` | 25, 32 | **Validado** |
| RF-26 | Registrar evento IoT | Bodega Inteligente | HU-12 | `POST /api/v1/iot/events`, `SmartWarehousePage.jsx`, `IoTDevicesPage.jsx` | `qa_iot_simulation.integration.test.js` (simulador validado; ESP32/HX711 físico pendiente) | 09, 10 | **Pendiente de hardware** |
| RF-27 | Revisión IoT | Bodega Inteligente | HU-12 | `POST /api/v1/iot/events/:id/review`, `IoTEventReviewPage.jsx` | `qa_iot_simulation.integration.test.js`, `iot_governance.integration.test.js` | 11, 12 | **Validado** |
| RF-28 | Automatización interna y n8n | Automatización | HU-09 | `alertEvaluator.js`, `n8n/WF-01..03.json`, `recordN8nWorkflowLog` | `qa_external_integrations.integration.test.js` (JSONs y callback validados; ejecución en servidor n8n pendiente) | 06, 26 | **Implementado** |
| RF-29 | Aceptación legal | Gobernanza | HU-01, HU-16 | `/api/v1/governance/privacy`, `/terms`, `/consents` | `qa_governance_security.integration.test.js` | 14, 39, 40 | **Validado** |
| RF-30 | Solicitud de supresión | Gobernanza | HU-17 | `/api/v1/governance/deletion-requests`, `AccountDeletionPage.jsx` | `qa_governance_security.integration.test.js`, `scannerAndGovernance.test.jsx` | 38, 41 | **Validado** |
| RF-31 | Auditoría | Auditoría | HU-03, HU-09, HU-15, HU-17 | `GET /api/v1/audit-logs`, `auditService.js`, `DashboardPage.jsx` (`auditor`) | `qa_governance_security.integration.test.js`, `qa_roles_and_multitenant.integration.test.js` | 19, 38 | **Validado** |
| RF-32 | Configuración | Configuración | HU-01 | `/api/v1/settings`, `SettingsPage.jsx`, `SettingsContext.jsx` | `qa_roles_and_multitenant.integration.test.js` | 24 | **Validado** |

---

## 2. Requerimientos No Funcionales (RNF-01 a RNF-18)

| Código | Atributo | Control implementado | Archivo / Evidencia | Estado v1.1 |
|---|---|---|---|---|
| RNF-01 | Contraseñas | Hash `bcryptjs` en registro, usuarios semilla y verificación | `authService.js`, `governanceService.js` (`auth.integration.test.js`) | **Validado** |
| RNF-02 | JWT | Firma con `JWT_SECRET`, expiración y revocación `jti` en `user_sessions` | `authenticate.js`, `qa_governance_security.integration.test.js` | **Validado** |
| RNF-03 | Autorización | RBAC backend en todas las rutas con 5 roles (incl. simulación IoT) | `authorize.js`, `qa_roles_and_multitenant.integration.test.js` | **Validado** |
| RNF-04 | Aislamiento tenant | `req.tenantId` obligatorio en queries SQL y bloqueos cross-tenant | `authenticate.js`, `qa_roles_and_multitenant.integration.test.js` | **Validado** |
| RNF-05 | Validación | Esquemas `Zod` (`422`) + validadores frontend | `backend/src/validators/*`, `validators.test.js` | **Validado** |
| RNF-06 | Integridad | Transacciones InnoDB, `LOCK.UPDATE`, versión optimista, rollback e `idempotencyKey` | `movementService.js` (`qa_inventory_mysql_transactions.integration.test.js`) | **Validado** |
| RNF-07 | Rendimiento | Índices SQL compuestos en migraciones + paginación catálogo | `backend/migrations/*`, `database.test.js` | **Validado** |
| RNF-08 | Responsive | Breakpoints `375px`, `768px`, `1280px+`, cards móviles y bottom bar | `responsive.css`, `VISUAL_QA_REPORT.md` (inspección en Chrome pendiente) | **Implementado** |
| RNF-09 | Accesibilidad | Labels asociados, `role="alert"`, `role="status"`, skip link, contraste, focus ring | `accessibility.css`, `visualQaAndLogos.test.jsx`, `uiComponents.test.jsx` | **Validado** |
| RNF-10 | Mantenibilidad | Capas Express separadas + arquitectura React modular + `oxlint` (0 errores) | `backend/src/`, `src/`, `docs/` | **Validado** |
| RNF-11 | Disponibilidad | Timeouts, caché BCCR y motor determinista `AI_ENABLED=false` | `bccrService.js`, `openFoodFactsService.js`, `aiProviderAdapter.js` | **Validado** |
| RNF-12 | Protección de datos | Redacción PII en IA, consentimientos y anonimización Ley N.° 8968 | `governanceService.js`, `qa_governance_security.integration.test.js` | **Validado** |
| RNF-13 | Trazabilidad | `audit_logs`, `external_api_logs`, `ai_agent_runs` y Kardex sin secretos | `logger.js`, `qa_governance_security.integration.test.js` | **Validado** |
| RNF-14 | Pruebas | Suites frontend RTL/Jest + suites backend contra **MySQL 9.3.0 real** + CI | `docs/qa/TEST_EXECUTION_REPORT.md`, `.github/workflows/{ci,tests}.yml` | **Validado** |
| RNF-15 | Configuración segura | `.env` ignorado, guardas `NODE_ENV=production`, demo UI oculto en `PROD` | `env.js`, `LoginPage.jsx`, `qa_governance_security.integration.test.js` | **Validado** |
| RNF-16 | Transporte seguro | `helmet`, `cors`, `rateLimiter` y guía TLS/HTTPS en producción | `app.js`, `docs/deployment/PRODUCTION_READINESS.md` | **Implementado** |
| RNF-17 | Respaldo | Prueba real ejecutada `mysqldump` + restauración en BD temporal MySQL 9.3.0 | `docs/deployment/BACKUP_AND_RESTORE.md` (`27/27` tablas exactas) | **Validado** |
| RNF-18 | Observabilidad | `requestContext` (`X-Request-Id`), logger JSON redactado y `/health` | `logger.js`, `health.test.js`, `qa_governance_security.integration.test.js` | **Validado** |

---

## 3. Historias de Usuario (HU-01 a HU-17)

| Código | Actor | Resumen | RF / RNF | Pruebas que la validan | Mockup | Estado v1.1 |
|---|---|---|---|---|---|---|
| HU-01 | Administrador | Registrar empresa y cuenta admin inicial con aceptación legal | RF-01, RF-29, RNF-01 | `auth.integration.test.js`, `auth.test.js` | 14 | **Validado** |
| HU-02 | Usuario | Iniciar sesión segura con JWT y recuperación | RF-02, RF-03, RNF-01, RNF-02 | `auth.integration.test.js`, `auth.test.js` | 13, 15 | **Validado** |
| HU-03 | Administrador | Asignar roles y permisos por empresa | RF-04, RF-05, RNF-03, RNF-04 | `qa_roles_and_multitenant.integration.test.js`, `permissions.test.js` | 23 | **Validado** |
| HU-04 | Encargado | Crear y mantener productos y categorías | RF-06, RF-07, RF-09, RNF-05 | `qa_roles_and_multitenant.integration.test.js`, `taxonomy.test.js` | 02, 21 | **Validado** |
| HU-05 | Operador | Escanear QR/barcode con fallback manual y confirmación | RF-09, RF-10, RNF-06 | `qa_roles_and_multitenant.integration.test.js`, `scannerAndGovernance.test.jsx` | 03, 44 | **Validado** |
| HU-06 | Operador | Registrar entradas con transacción e idempotencia | RF-11, RF-15, RF-16, RNF-06 | `qa_inventory_mysql_transactions.integration.test.js` | 05 | **Validado** |
| HU-07 | Operador | Registrar salidas evitando saldo negativo | RF-12, RF-14, RF-15, RNF-06 | `qa_inventory_mysql_transactions.integration.test.js` | 05 | **Validado** |
| HU-08 | Encargado | Consultar saldos por producto y ubicación y exportar reportes | RF-16, RF-17, RF-19 | `qa_inventory_mysql_transactions.integration.test.js`, `suppliers_reports.integration.test.js` | 20, 07 | **Validado** |
| HU-09 | Administrador | Recibir alertas de mínimos y agotados sin duplicados | RF-18, RF-28, RF-31 | `qa_inventory_mysql_transactions.integration.test.js`, `suppliers_reports.integration.test.js` | 06 | **Validado** |
| HU-10 | Compras | Recibir sugerencias de reposición sujetas a aprobación | RF-23, RF-25, RNF-11 | `qa_ai_agents.integration.test.js`, `suppliers_reports.integration.test.js` | 25, 32 | **Validado** |
| HU-11 | Usuario autorizado | Consultar 8 agentes IA con contexto y trazabilidad | RF-23, RF-24, RNF-12, RNF-13 | `qa_deepseek_provider.integration.test.js` + validación real en vivo DeepSeek `deepseek-flash` (8/8) | 08, 29–37 | **Validado** |
| HU-12 | Encargado | Revisar eventos IoT ambiguos antes de alterar saldo | RF-26, RF-27, RF-15 | `qa_iot_simulation.integration.test.js` (simulación validada; hardware físico pendiente) | 09–12 | **Pendiente de hardware** |
| HU-13 | Encargado | Consultar tipo de cambio USD/CRC multi-proveedor desde backend | RF-21, RNF-11, RNF-15 | `qa_exchange_rates_multiprovider.integration.test.js` + consulta real `PaginasWeb` & `Frankfurter v2` (2026-12-03; disponibilidad continua externa `no verificado`) | 27 | **Validado** |
| HU-14 | Encargado | Completar ficha de producto con Open Food Facts | RF-22, RF-06, RNF-11 | `qa_external_integrations.integration.test.js` + prueba en vivo | 28 | **Validado** |
| HU-15 | Auditor | Consultar auditoría e historial IA en solo lectura | RF-24, RF-31, RNF-03 | `qa_roles_and_multitenant.integration.test.js`, `qa_governance_security.integration.test.js` | 19 | **Validado** |
| HU-16 | Usuario | Consultar y aceptar política y términos vigentes | RF-29, RNF-12 | `qa_governance_security.integration.test.js` | 39, 40 | **Validado** |
| HU-17 | Usuario | Solicitar eliminación de cuenta verificando identidad | RF-30, RF-31, RNF-12 | `qa_governance_security.integration.test.js`, `scannerAndGovernance.test.jsx`, `security_p0_n8n_and_multitenant_deletion.integration.test.js` | 38, 41 | **Validado** |

---

## 4. Trazabilidad de Remediación de Seguridad y Concurrencia (2026-12-04)

| Hallazgo | Control implementado | Evidencia automatizada | Documento detallado | Estado |
|---|---|---|---|---|
| `SEC-01` | Webhook n8n fail-closed, `timingSafeEqual`, Zod y anti-replay `n8n_webhook_events` | `security_p0_n8n_and_multitenant_deletion.integration.test.js` | [`SECURITY_ARCHITECTURE.md`](../security/SECURITY_ARCHITECTURE.md) | **Validado** |
| `MT-01`, `MT-02`, `MT-05` | Eliminación `tenant`/`global`, invitaciones multiempresa `UserInvitation`, `LOCK.UPDATE` último admin | `security_p0_n8n_and_multitenant_deletion`, `security_p1_auth_sessions_multitenancy` | [`MULTI_TENANCY_ISOLATION.md`](../security/MULTI_TENANCY_ISOLATION.md) | **Validado** |
| `SEC-02`, `SEC-03`, `SEC-06`, `SEC-07` | Cookies HttpOnly, CSRF, rotación/reuso de refresh token, bloqueo 5 fallos, SMTP reset + XSS PDF | `security_p1_auth_sessions_multitenancy`, `pdfReport.test.js`, `auth.test.js` | [`AUTHENTICATION_AND_SESSIONS.md`](../security/AUTHENTICATION_AND_SESSIONS.md) | **Validado** |
| `SEC-04`, `SEC-08`, `SEC-10` | Reemplazo `xlsx` -> `read-excel-file`/`write-excel-file`, neutralización CSV, esquema URL seguro | `spreadsheetSafe.test.js`, `security_p2_rbac_owasp_ai` | [`OWASP_CONTROLS_MATRIX.md`](../security/OWASP_CONTROLS_MATRIX.md) | **Validado** |
| `INV-01..02`, `MT-04`, `IOT-01..02` | Traslados atómicos, reservas, secuencias, claves únicas por empresa, origen y revisión IoT bloqueada | `security_p1_inventory_iot_concurrency.integration.test.js` | [`INVENTORY_CONCURRENCY_AND_TRANSFERS.md`](../architecture/INVENTORY_CONCURRENCY_AND_TRANSFERS.md) | **Validado (hardware ESP32 pendiente)** |
| RBAC granular, OWASP API, IA | Permisos canónicos `authorize()`, CORS `403`, `DENY`, `no-store`, `aiSecurityGuard.js` (anti-inyección y cuota) | `security_p2_rbac_owasp_ai.integration.test.js` | [`AI_AGENT_SECURITY.md`](../security/AI_AGENT_SECURITY.md) | **Validado (`AI_ENABLED=false`)** |
| **AI Intelligence Experience (`2026-12-07`)** | Conversación natural (`ai_conversations`/`ai_messages`), reportes privados PDF/XLSX/CSV (`/api/v1/ai/reports`), bienvenida móvil 72h (`ai_welcome_briefings`), toolkit 13 herramientas con RBAC y confirmación humana | `ai_intelligence_experience.integration.test.js` (`15/15`), `aiIntelligenceExperience.test.jsx` (`3/3`) + DeepSeek `deepseek-flash` en vivo | [`AI_INTELLIGENCE_VALIDATION.md`](../qa/AI_INTELLIGENCE_VALIDATION.md) | **Validado** |
