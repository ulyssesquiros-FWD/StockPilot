# Changelog — StockPilot

Todos los cambios relevantes de StockPilot se documentan en este archivo siguiendo [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y [Versionado Semántico](https://semver.org/lang/es/).

---

## [1.8.0-smart-warehouse] - 2026-12-15 (Smart Warehouse Simulation & Intelligent Monitoring)

### Agregado
- **Arquitectura Desacoplada de Adaptadores de Hardware (`backend/src/services/iot/hardware/`):**
  - [`HardwareAdapterInterface.js`](backend/src/services/iot/hardware/HardwareAdapterInterface.js), [`SimulationHardwareAdapter.js`](backend/src/services/iot/hardware/SimulationHardwareAdapter.js) (activo) y [`ESP32HardwareAdapter.js`](backend/src/services/iot/hardware/ESP32HardwareAdapter.js) (preparado para futuro hardware físico, marcado `pending_physical_hardware`).
- **Vigilancia por Bodega, Sensores, Agentes, Inventario Aislado y Notificaciones:**
  - Modelos `warehouse_monitoring_configs`, `warehouse_monitoring_sessions`, `warehouse_sensor_readings`, `warehouse_simulated_balances`, `warehouse_simulated_movements`, `warehouse_agent_inspections` y `warehouse_notification_batches` mediante migración idempotente `202612150001-smart-warehouse-simulation.js`.
  - [`WeightSensorService.js`](backend/src/services/iot/WeightSensorService.js) (pesos unitarios y rechazo de redondeo silencioso en variaciones ambiguas), [`CameraDetectionService.js`](backend/src/services/iot/CameraDetectionService.js), [`WarehouseAgentSupervisor.js`](backend/src/services/iot/WarehouseAgentSupervisor.js) (`AG-07`, `AG-01`, `AG-06`, `ORCH`), [`WarehouseMonitoringService.js`](backend/src/services/iot/WarehouseMonitoringService.js) (ciclos cada 15s configurables, bloqueo anti-duplicados y reinicio aislado `REINICIAR`), [`WarehouseNotificationService.js`](backend/src/services/iot/WarehouseNotificationService.js) (resúmenes periódicos solo cuando hay cambios + SSE + SMTP condicional) y [`WarehouseReportService.js`](backend/src/services/iot/WarehouseReportService.js) (`PDF`/`XLSX`/`CSV` con marca `INFORME GENERADO EN MODO SIMULACIÓN`).
- **Interfaz Interactiva y Simulador de Presentación:**
  - Renovación de [`SmartWarehousePage.jsx`](frontend/src/pages/iot/SmartWarehousePage.jsx) con botón de activar/desactivar vigilancia por bodega, `WarehouseMonitoringOverview`, `WarehouseSimulatorPanel` (11 escenarios + secuencia guiada de presentación), `WarehouseConfigPanel`, `WarehouseReportPanel`, streaming SSE (`useWarehouseRealtime`) y alertas de bodega en [`Header.jsx`](frontend/src/components/layout/Header.jsx).
- **Pruebas y Documentación:** [`SMART_WAREHOUSE_SIMULATION.md`](docs/iot/SMART_WAREHOUSE_SIMULATION.md), [`SMART_WAREHOUSE_SIMULATION_VALIDATION.md`](docs/qa/SMART_WAREHOUSE_SIMULATION_VALIDATION.md), `smart_warehouse_simulation.integration.test.js` (`5/5` bloques / 22 escenarios) y `smartWarehouseSimulation.test.jsx` (`2/2` pruebas).

---

## [1.7.0-ai-budgets] - 2026-12-07 (AI Usage Budgets, Token Limits & Smart Alerts)

### Agregado
- **Presupuestos, Reservas Atómicas y Precedencia de Límites (`ai_usage_budgets`, `ai_usage_reservations`):**
  - Control centralizado previo y posterior a cada llamada en [`aiProviderAdapter.js`](backend/src/services/agents/aiProviderAdapter.js) mediante [`aiBudgetService.js`](backend/src/services/agents/aiBudgetService.js) con soporte por empresa, rol e individual, precedencia estricta (el límite más restrictivo prevalece; excepciones documentadas no superan el tope empresarial), bloqueos de fila en MySQL (`withTransactionRetry` + `LOCK.UPDATE`) y 4 políticas (`monitor_only`, `warn`, `block`, `block_with_approval`).
- **Alertas Inteligentes Deduplicadas, Solicitudes de Ampliación y Tiempo Real (`ai_usage_alerts`, `ai_budget_requests`, `ai_budget_change_logs`):**
  - Evaluación de umbrales configurables (`50%`, `75%`, `90%`, `100%`) sin duplicación por período en [`aiAlertService.js`](backend/src/services/agents/aiAlertService.js), eventos SSE (`budget_alert`, `budget_updated`) en [`aiUsageEvents.js`](backend/src/services/agents/aiUsageEvents.js), envío SMTP opcional solo si está configurado y bitácora de cambios administrativos.
- **API, Permisos e Interfaz Completa:**
  - Endpoints `/api/v1/ai/budgets*`, `/api/v1/ai/alerts*` y `/api/v1/ai/budget-requests*` en [`aiBudgetController.js`](backend/src/controllers/aiBudgetController.js) protegidos con 6 permisos granulares (`ai_budget:read`, `ai_budget:manage`, `ai_alert:read`, `ai_alert:manage`, `ai_budget_request:create`, `ai_budget_request:approve`).
  - Nueva pestaña administrativa **«Presupuestos y alertas»** ([`BudgetsAdminPanel.jsx`](frontend/src/components/ai/budgets/BudgetsAdminPanel.jsx)) y vista propia ([`MyAiBudgetPanel.jsx`](frontend/src/components/ai/budgets/MyAiBudgetPanel.jsx)) en [`AIUsageCostPage.jsx`](frontend/src/pages/ai/AIUsageCostPage.jsx), avisos discretos en Dashboard, chat y campana global en [`Header.jsx`](frontend/src/components/layout/Header.jsx).
- **Migración, Pruebas y Docs:** `202612070003-ai-usage-budgets-alerts.js`, [`AI_USAGE_BUDGETS_ALERTS.md`](docs/ai/AI_USAGE_BUDGETS_ALERTS.md), [`AI_USAGE_BUDGETS_VALIDATION.md`](docs/qa/AI_USAGE_BUDGETS_VALIDATION.md), `ai_usage_budgets_alerts.integration.test.js` (`6/6` bloques / 24 escenarios) y `aiUsageBudgetsAlerts.test.jsx` (`4/4` tests).

---

## [1.6.0-ai-usage] - 2026-12-07 (AI Usage & Token Cost Intelligence)

### Agregado
- **Contabilidad Centralizada y Tarifas Versionadas (`ai_usage_logs`, `ai_model_pricing`):**
  - Instrumentación única en [`aiProviderAdapter.js`](backend/src/services/agents/aiProviderAdapter.js) mediante [`aiUsageService.js`](backend/src/services/agents/aiUsageService.js) y [`aiPricingService.js`](backend/src/services/agents/aiPricingService.js) con idempotencia por `request_id`, vinculación por `parent_request_id`, separación de `usage_source` (`provider_reported` vs `usage_unavailable`), captura de caché/razonamiento cuando el proveedor los reporta, instantánea inmutable de tarifas aplicadas y equivalencia informativa USD -> CRC.
  - Migración idempotente `202612070002-ai-usage-cost-intelligence.js`, permisos RBAC granulares (`ai_usage:read`, `ai_usage:detail`, `ai_pricing:manage`) y catálogo inicial verificado para `deepseek-flash` y `deepseek-v4-pro`.
- **APIs de Consumo, Tarifas, Exportación y Streaming SSE (`/api/v1/ai/usage/*`, `/api/v1/ai/pricing*`):**
  - Resúmenes, historial paginado/ordenable, detalle con fórmula explicada paso a paso, agregaciones por funcionalidad/agente/modelo, línea temporal diaria/mensual, consumo por sesión/conversación, streaming SSE ([`aiUsageEvents.js`](backend/src/services/agents/aiUsageEvents.js)) con caché 30s invalidable y exportación CSV/XLSX.
- **Experiencia Frontend en 3 Niveles:**
  - Nivel 1: [`WelcomeUsageIndicator.jsx`](frontend/src/components/briefing/WelcomeUsageIndicator.jsx) integrado en [`WelcomeBriefing.jsx`](frontend/src/components/briefing/WelcomeBriefing.jsx).
  - Nivel 2: [`ChatUsagePopover.jsx`](frontend/src/components/ai/ChatUsagePopover.jsx) en [`AIAssistantPage.jsx`](frontend/src/pages/ai/AIAssistantPage.jsx) y [`AIChatWidget.jsx`](frontend/src/components/ui/AIChatWidget.jsx).
  - Nivel 3: Sección «Consumo y costos» en [`AIUsageCostPage.jsx`](frontend/src/pages/ai/AIUsageCostPage.jsx) (`/agentes-ia/consumo`) con gráficos `recharts`, desgloses, panel contable y gestión administrativa de tarifas.
- **Pruebas y Documentación:** [`AI_USAGE_COST_INTELLIGENCE.md`](docs/ai/AI_USAGE_COST_INTELLIGENCE.md), [`AI_USAGE_COST_VALIDATION.md`](docs/qa/AI_USAGE_COST_VALIDATION.md), `ai_usage_cost_intelligence.integration.test.js` (`8/8` bloques) y `aiUsageCostIntelligence.test.jsx` (`4/4` tests).

---

## [1.5.0-ai] - 2026-12-07 (AI Intelligence Experience, Reportes desde Chat, Briefing 72h y Workflows n8n Gmail)

### Agregado
- **Experiencia Conversacional Natural y Memoria Multi-Turno (`/api/v1/ai/chat`, `/conversations`):**
  - Política conversacional [`conversationalPolicy.js`](backend/src/services/agents/conversationalPolicy.js) en español natural sin Markdown crudo (`##`, `###`, `**`), soporte de últimos 8 turnos sanitizados en [`aiProviderAdapter.js`](backend/src/services/agents/aiProviderAdapter.js) y render tipográfico limpio en [`NaturalMessageContent.jsx`](frontend/src/components/ai/NaturalMessageContent.jsx).
- **Generación Segura de Reportes Descargables (`PDF`, `XLSX`, `CSV`) desde el Chat (`/api/v1/ai/reports*`):**
  - Subsistema modular en `backend/src/services/reports/` con catálogo autorizado (6 familias), verificación RBAC por empresa, almacenamiento privado (`backend/storage/private_reports/`, TTL configurable y auditoría `GENERATE_AI_REPORT` / `DOWNLOAD_AI_REPORT`) y tarjetas interactivas [`ReportDownloadCard.jsx`](frontend/src/components/ai/ReportDownloadCard.jsx).
- **Bienvenida Inteligente 72 Horas (`/api/v1/ai/briefing*`):**
  - Servicio [`welcomeBriefingService.js`](backend/src/services/agents/welcomeBriefingService.js) con ventana móvil de 72 horas en zona horaria `America/Costa_Rica`, respeto estricto de RBAC, separación de IoT simulado vs hardware físico y componente modular [`WelcomeBriefing.jsx`](frontend/src/components/briefing/WelcomeBriefing.jsx) integrado al Dashboard.
- **Toolkit de 13 Herramientas, Orquestador y Observabilidad (`/api/v1/ai/toolkit`, `/actions/:id/confirm`, `/metrics`):**
  - Selección selectiva de agentes en [`agentOrchestrator.js`](backend/src/services/agents/agentOrchestrator.js), confirmación humana explícita para acciones sensibles y métricas reales en [`AIAgentsCenterPage.jsx`](frontend/src/pages/ai/AIAgentsCenterPage.jsx) y [`AIAgentDetailPage.jsx`](frontend/src/pages/ai/AIAgentDetailPage.jsx).
- **Migración idempotente:** `202612070001-ai-intelligence-experience.js` (`ai_conversations`, `ai_messages`, `ai_generated_reports`, `ai_welcome_briefings` y extensión auditable en `ai_agent_runs`).
- **Documentación y Pruebas:** 6 documentos técnicos en `docs/ai/`, reporte de validación [`docs/qa/AI_INTELLIGENCE_VALIDATION.md`](docs/qa/AI_INTELLIGENCE_VALIDATION.md), `ai_intelligence_experience.integration.test.js` (`15/15`) y `aiIntelligenceExperience.test.jsx` (`3/3`).

### Corregido
- **Workflows `n8n/WF-01..03`:** actualizados a nodos oficiales modernos (`gmail` v2.1 OAuth2, `if` v2.2, `webhook` v2 con `webhookId` y `httpRequest` v4.2) — PR `#25` / `#26`.
- **Tipo de cambio y contexto IA:** carga automática en vivo de USD/CRC en `Header.jsx` y enriquecimiento del contexto de MySQL (`categories`, `products`, `locations`, `suppliers`) para agentes IA — PR `#25` / `#26`.

---

## [1.4.0-security] - 2026-12-04 (Remediación Integral de Seguridad, Multiempresa, Concurrencia y Arquitectura Modular)

### Seguridad y Multiempresa (`SEC-01`..`SEC-10`, `MT-01`..`MT-06`)
- **`SEC-01` Webhook `n8n` fail-closed:** `/api/v1/integrations/n8n-log` exige secreto configurado (≥ 16 caracteres) comparado con `timingSafeEqual`, límite `60 req/15m`, validación Zod, verificación de empresa y tabla anti-replay `n8n_webhook_events` (`409` en duplicados).
- **`MT-01` Eliminación de cuenta por alcance (`scope: 'tenant' | 'global'`):** La baja empresarial desactiva solo esa membresía y sus sesiones, bloquea `global` (`409`) si quedan otras membresías activas y ejecuta todo con `withTransactionRetry` + `LOCK.UPDATE`.
- **`MT-02` y `MT-05` Invitaciones y concurrencia de administradores:** Invitar a un correo existente genera `UserInvitation` (72 h, token SHA-256 enviado por correo) con aceptación explícita en `/aceptar-invitacion`; el nombre/teléfono local de empresa vive en `business_user_roles`; `updateBusinessUser` protege con `LOCK.UPDATE` al último administrador activo.
- **`SEC-02`, `SEC-03`, `SEC-06`, `SEC-07` Sesiones, cookies HttpOnly y recuperación SMTP:** Cookies `sp_access_token`, `sp_refresh_token` (rotación con detección de reuso que revoca todas las sesiones) y `sp_csrf_token`; token de acceso en memoria del cliente (nunca en `localStorage`); bloqueo tras 5 fallos (`429`); recuperación vía `nodemailer` (`/recuperar-contrasena` y `/restablecer-contrasena`) sin exponer tokens en JSON.
- **`SEC-04`, `SEC-08`, `SEC-10` Planillas, PDF XSS y URLs:** Reemplazo de `xlsx` por `read-excel-file` + `write-excel-file` con `spreadsheetSafeEngine.js` (firma mágica, rechazo `.xls`, máx. 2 MB / 1000 filas, anti-prototype-pollution y neutralización de fórmulas CSV); escape HTML + CSP + `iframe sandbox="allow-modals"` en `pdfReportGenerator.js`; rechazo `422` de esquemas `javascript:`, `data:text/html` y SVG en URLs.
- **OWASP API y los 8 Agentes IA:** Helmet (`frameguard: deny`, CSP), CORS estricto (`403 CORS_ORIGIN_FORBIDDEN`), `Cache-Control: no-store` en endpoints sensibles y `aiSecurityGuard.js` (bloqueo anti-inyección `400 AI_PROMPT_INJECTION_BLOCKED`, aislamiento XML `<untrusted_*>`, cuota diaria por empresa `429 AI_QUOTA_EXCEEDED`).

### Inventario, IoT y Operaciones (`INV-01..02`, `MT-04`, `IOT-01..02`, `DB-01`, `OPS-01`)
- Migraciones `202612040001` y `202612040002` aplicadas de forma aditiva en `stockpilot_db` (33 tablas totales, 0 pérdida de datos): `reserved_qty`, `business_sequences`, `inventory_transfers`, `stock_reservations`, índices únicos por empresa `(business_id, idempotency_key)` y `(business_id, event_key)`, `alerts.device_event_id` e `inventory_movements.transfer_id`.
- Endpoints `POST /api/v1/movements/transfer`, `GET /api/v1/movements/transfers`, `/api/v1/balances/reservations/*`, `/api/v1/health/live` y `/api/v1/health/ready`; `DB_SSL=true` TLS 1.2, arranque fail-fast y apagado limpio `SIGTERM`/`SIGINT`; `eventOrigin` IoT forzado en servidor y `reviewEvent` atómico con `LOCK.UPDATE`; firmware endurecido en `iot/firmware/esp32_stockpilot_pilot/`.

### Refactor Modular, Limpieza y DevSecOps
- Reorganización en monorepo modular (`frontend/`, `backend/`, `iot/`, `infrastructure/`, `.github/workflows/{ci,tests}.yml`) preservando 100 % el diseño y los logos originales; eliminación de `db.json`, `json-server`, `n8n/legacy/*` y contraseñas demo incrustadas en frontend; incorporación de `seedCoreCatalog.js` y `backend/scripts/bootstrap-admin.js`.
- Verificación completa: `oxlint` (**0 errores**), frontend (**12 suites / 81 pruebas**), `vite build` (`1.36 s`), backend SQLite (**20 suites / 71 pruebas**) y MySQL 9.3.0 `stockpilot_test_db` (**20 suites / 71 pruebas**).

---

## [1.3.0-rc] - 2026-12-03 (Arquitectura Multi-Proveedor de Tipo de Cambio USD/CRC)

### Agregado
- **Arquitectura desacoplada de tipo de cambio (`backend/src/services/integrations/exchangeRates/`):**
  - `PaginasWebProvider.js` (fuente principal compra/venta e histórico `/api/dd/mm/yyyy`, sin API Key), `FrankfurterProvider.js` (`https://api.frankfurter.dev/v2/rate/USD/CRC` exclusivamente para `referenceRate`, nunca compra/venta), `BccrProvider.js` (preserva adaptador oficial BCCR con decodificación de entidades XML `&lt;NUM_VALOR&gt;`), `exchangeRateValidator.js`, `exchangeRateNormalizer.js`, `exchangeRateCache.js`, `httpClient.js` y `exchangeRateService.js`.
  - Migración reversible `202612030001-create-exchange-rates.js` y modelo `ExchangeRate` (`exchange_rates`, historial append-only aislado por `business_id`).
  - Nuevos endpoints `/api/v1/integrations/exchange-rates`, `/refresh`, `/status`, `/history` y `/historical/:date` con `exchangeRateLimiter`, conservando compatibilidad total en `/api/v1/integrations/bccr` y `/bccr/refresh`.
  - Suite `qa_exchange_rates_multiprovider.integration.test.js` (15 escenarios obligatorios sobre MySQL 9.3.0; total **16 suites / 53 pruebas backend** y **11 suites / 75 pruebas frontend**).

### Actualizado
- **Frontend (`BccrExchangePage.jsx`, `currencyService.js`, `integrationService.js`, `ExchangeRateModal.jsx`, `Header.jsx`):** muestra compra, venta, tasa referencial separada, fecha efectiva, proveedor activo, consulta histórica y 5 estados visuales (`Conectado`, `Datos almacenados`, `Información desactualizada`, `Fuente referencial`, `Servicio no disponible`) sin rediseñar la interfaz.

---

## [1.2.0] - 2026-12-03 (Integración DeepSeek Real y Cierre de Producción)

### Agregado
- **Integración real de DeepSeek (`deepseek-flash`) en `backend/src/services/agents/aiProviderAdapter.js` (PR #8):**
  - Compatibilidad con `POST https://api.deepseek.com/chat/completions`, autenticación `Bearer` solo en backend y `thinking: { type: "disabled" }` para modelos no-reasoner.
  - Controles de costo y resiliencia: `aiRateLimiter` (`30 req / 15 min`), semáforo `AI_MAX_CONCURRENT`, deduplicación de solicitudes idénticas en vuelo, clasificación de errores `401/403`, `402`, `429`, `5xx`, timeout y red con reintentos estrictamente acotados (0 en auth/cuota, máx. 1 en transitorios) y fallback seguro a `rules_engine`.
  - Endpoint público no sensible `GET /api/v1/agents/status` y utilidad `testProviderConnection()`.
- **Suite de integración `backend/src/tests/qa_deepseek_provider.integration.test.js`** (validada contra MySQL 9.3.0 real; total **15 suites / 48 pruebas backend**).
- **Centro de IA en frontend (`AIAgentsCenterPage.jsx`, `AIAgentDetailPage.jsx`, `aiService.js`):** muestra proveedor activo, modelo, origen (`provider` vs `rules_engine`), consumo de tokens, latencia y avisos de fallback sin alterar el diseño ni los logos restaurados.
- **Documentación v1.2:** `docs/qa/DEEPSEEK_INTEGRATION_REPORT.md` y `docs/qa/AI_AGENTS_LIVE_VALIDATION.md` con evidencia real de los 8 agentes (`AG-01`..`AG-08`, `8/8 origin: "provider"`).

### Corregido
- **Redacción PII en `aiProviderAdapter.js`:** corregido falso positivo que redactaba fechas ISO (`YYYY-MM-DD`) como `[PHONE_REDACTED]`, manteniendo redacción estricta de teléfonos, correos, tokens `Bearer` y claves `sk-*`.
- **Manejo de `finish_reason: "length"`:** registrado en `external_api_logs` y diagnóstico explícito cuando se activa `fallback_empty`.

---

## [1.1.0] - 2026-12-03 (QA, Optimización y Estabilización)

### Agregado
- **Suites de integración QA contra MySQL 9.3.0 real (`stockpilot_test_db`) (PR #6, PR #7):**
  - `qa_roles_and_multitenant.integration.test.js` (matriz de 5 roles + 15 bloqueos `403` para `auditor` + aislamiento multiempresa).
  - `qa_inventory_mysql_transactions.integration.test.js` (concurrencia InnoDB, idempotencia, traslados y rollback atómico).
  - `qa_ai_agents.integration.test.js` (validación individual de los 8 agentes `AG-01`..`AG-08` bajo `AI_ENABLED=false`).
  - `qa_external_integrations.integration.test.js` (BCCR XML 317/318, caché, fallbacks, Open Food Facts y validación estructural n8n).
  - `qa_iot_simulation.integration.test.js` (6 escenarios simulados con `origin: "simulation"`, aprobación humana -> Kardex y `AG-07`).
  - `qa_governance_security.integration.test.js` (Ley N.° 8968, anonimización PII, revocación JWT, resiliencia SQLi y guardas de producción).
- **Prueba de regresión frontend de logos restaurados:** `src/tests/visualQaAndLogos.test.jsx`.
- **Migración incremental IoT:** `backend/migrations/202611300001-add-iot-simulation-metadata.js` (`event_origin`, `simulation_scenario` en `device_events`).
- **Guardas de seguridad en producción:** `env.assertProductionSecurity()`, bloqueo del seeder demo en `NODE_ENV=production` y ocultamiento automático de botones demo en `LoginPage.jsx` para builds `PROD`.
- **Documentación completa QA y Despliegue:** `GITHUB_FINAL_INTEGRATION.md`, `PERFORMANCE_OPTIMIZATION.md`, `FINAL_READINESS_REPORT.md`, `TEST_EXECUTION_REPORT.md`, `BACKUP_AND_RESTORE.md`, `PRODUCTION_READINESS.md` y reportes por módulo.

### Optimizado
- **Rendimiento Frontend (Vite 8 / Rolldown):** División de 33 rutas con `React.lazy` + `Suspense`, importación dinámica de `xlsx` en `reportService.js` y agrupación de vendors (`react-vendor`, `xlsx-vendor`, `icons-vendor`):
  - Entry JS principal reducido de `1,092.39 kB` (`320.02 kB` gzip) a **`86.43 kB`** (`23.40 kB` gzip).
  - Carga JS inicial en `/login` reducida en **-65.1 %** (`381.01 kB` / `118.65 kB` gzip) y **0 advertencias** de chunks > 500 kB.

### Corregido
- **Logos originales restaurados (PR #4):** Restauradas referencias exactas de `LogoFull` y `LogoIsotype` en `AuthLayout.jsx`, `Sidebar.jsx` y `DashboardLayout.jsx` sin modificar el diseño.
- **MySQL 9.3.0 / InnoDB:** Corregida visibilidad transaccional en `operationsService.createReplenishmentOrder`, eliminada anulación fija `DB_DIALECT=sqlite` en 6 suites backend y configurado `testTimeout: 30000`.
- **Race condition en documentos legales:** `governanceService.getActiveLegalDocument` consulta primero en solo lectura antes de invocar `seedLegalDocuments()`.
- **DTOs Frontend ↔ Backend:** Alineados 8 agentes IA (`ProductFormPage.jsx` `AG-05` → `AG-04`), Open Food Facts (`res.data` vs `res.suggestion`), BCCR (eliminado falso positivo `isLive: true`) e historial de calibración IoT (`SensorCalibrationPage.jsx`).
- **Seguridad IoT y n8n:** Exigido permiso `iot:manage`/`iot:review` en simulación IoT autenticada, resolución selectiva de alertas `iot_review` por `event_code`, y corrección/reintentos en `n8n/WF-01..03.json`.

---

## [1.0.0] - 2026-11-30

### Agregado
- Reconstrucción Full Stack SaaS multiempresa (React + Vite, Express `/api/v1`, Sequelize + MySQL 9.3.0, 26 tablas 3FN, 5 roles RBAC, 44 pantallas basadas en mockups, 8 agentes IA, BCCR, Open Food Facts, piloto Bodega Inteligente, gobernanza Ley N.° 8968 y 3 workflows n8n) integrada en `main` mediante PR #3 y PR #5.
