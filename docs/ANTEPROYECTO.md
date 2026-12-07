# Anteproyecto de Ingeniería de Software — StockPilot

---

## Portada

| Campo | Valor |
|---|---|
| **Nombre del proyecto** | **StockPilot** — Plataforma SaaS Multiempresa de Gestión Inteligente de Inventarios |
| **Lema oficial** | *Tu inventario, en control.* |
| **Versión del código auditado** | `1.2.0` (`backend/package.json`, `frontend/package.json`) |
| **Repositorio oficial** | `https://github.com/ulyssesquiros-FWD/StockPilot` |
| **Rama de referencia** | `main` (`5c7261b`) / `develop` (`3067d75`) · rama de integración `feature/final-documentation-evidence` |
| **Fecha de emisión** | 6 de diciembre de 2026 |
| **Fechas hito de entrega** | 3 de diciembre de 2026 (Hito 1) y 9 de diciembre de 2026 (Hito 2) |
| **Institución / Curso / Docente** | `[PENDIENTE: usuario]` (no consta en el código fuente del repositorio) |
| **Autores / Integrantes** | `[PENDIENTE: usuario]` (cuenta de repositorio `ulyssesquiros-FWD`; integrantes formales no declarados en código) |

---

## Índice

1. [Introducción](#1-introducción)
2. [Objetivo General](#2-objetivo-general)
3. [Objetivos Específicos](#3-objetivos-específicos)
4. [Alcance Verificado en Código y Exclusiones Explícitas](#4-alcance-verificado-en-código-y-exclusiones-explícitas)
5. [Requerimientos Funcionales (`RF-01` a `RF-34`)](#5-requerimientos-funcionales-rf-01-a-rf-34)
6. [Requerimientos No Funcionales (`RNF-01` a `RNF-18`)](#6-requerimientos-no-funcionales-rnf-01-a-rnf-18)
7. [Matriz de Actores y Roles Implementados](#7-matriz-de-actores-y-roles-implementados)
8. [Referencias Internas de Entrega](#8-referencias-internas-de-entrega)

---

## 1. Introducción

La gestión de inventarios en pequeñas y medianas empresas enfrenta de forma recurrente pérdidas por desabastecimiento, falta de trazabilidad sobre entradas y salidas, registros manuales propensos a errores, ausencia de control concurrente ante múltiples operadores y dificultad para auditar cambios o integrar información externa como tasas de cambio o fichas de catálogo.

**StockPilot** es una plataforma web SaaS multiempresa implementada con arquitectura desacoplada **React 19 + Vite 8** en el frontend (`frontend/`) y **Node.js + Express 4 + Sequelize 6 + MySQL** en el backend (`backend/`), respaldada por un esquema relacional de **32 modelos Sequelize** (`backend/src/models/index.js`). El sistema aísla estrictamente los datos de cada organización mediante `business_id` (`req.tenantId`), aplica control de acceso basado en roles y permisos granulares (`admin`, `manager`, `operator`, `purchasing`, `auditor`) e incorpora control transaccional con bloqueos de fila (`LOCK.UPDATE`), versión optimista e idempotencia para impedir saldos negativos o movimientos duplicados.

Adicionalmente, StockPilot integra capacidades avanzadas verificadas en código:

- **Ocho agentes de inteligencia artificial (`AG-01` a `AG-08`)** en `backend/src/services/agents/agentService.js`, ejecutables contra proveedor generativo configurable (DeepSeek u otro compatible OpenAI mediante `invokeModel`) con motor determinista de reglas como respaldo, redacción automática de PII, protección anti-inyección de prompts, cuota diaria por empresa y bitácora persistente en `ai_agent_runs`.
- **Integraciones externas gobernadas desde backend**: consulta multi-proveedor de tipo de cambio USD/CRC (`PaginasWeb` como principal, `Frankfurter` como referencia secundaria y adaptador legado `BCCR` preservado) en `backend/src/services/integrations/exchangeRates/exchangeRateService.js`, además de enriquecimiento de catálogo con **Open Food Facts** (`backend/src/services/integrations/openFoodFactsService.js`).
- **Módulo de Bodega Inteligente (IoT)** con ingesta autenticada por `X-Device-Key`, registro de dispositivos, calibración de sensores, simulador operativo y flujo obligatorio de revisión humana antes de afectar existencias (`backend/src/routes/iotRoutes.js`, `iot/firmware/esp32_hx711_pilot/`).
- **Orquestación externa con n8n** mediante tres flujos exportados (`n8n/WF-01-alerta-stock-critico.json`, `n8n/WF-02-resumen-tipo-cambio-bccr.json`, `n8n/WF-03-solicitud-eliminacion-cuenta.json`) con callback fail-closed y control anti-replay (`n8n_webhook_events`).
- **Gobernanza de datos y cumplimiento Ley N.° 8968 (Costa Rica)**: versionado de Política de Privacidad y Términos, registro de consentimientos, flujo de solicitud de eliminación de cuenta con verificación de contraseña, separación entre revocación por empresa (`tenant`) y anonimización global (`global`), conservación de trazabilidad contable (Kardex) y notificación real al correo original del titular (`backend/src/services/governanceService.js`).

---

## 2. Objetivo General

Desarrollar y validar una plataforma web SaaS multiempresa para la gestión integral de inventarios, trazabilidad de movimientos, reabastecimiento, analítica asistida por inteligencia artificial, integraciones externas y gobernanza de datos, garantizando integridad transaccional, aislamiento por empresa y seguridad aplicable a entornos productivos.

---

## 3. Objetivos Específicos

1. **Implementar** un sistema seguro de autenticación, gestión de sesiones, recuperación de contraseñas, invitaciones multiempresa y control de acceso basado en 5 roles con aislamiento estricto por `business_id`.
2. **Garantizar** la integridad transaccional del catálogo, las existencias multiubicación, los traslados atómicos, las reservas de stock y el Kardex mediante transacciones SQL, bloqueo pesimista, idempotencia y prohibición de saldos negativos.
3. **Integrar** servicios externos controlados desde el backend —tipo de cambio USD/CRC multi-proveedor, Open Food Facts y flujos de orquestación n8n— con tolerancia a fallos, caché, límites de tasa y bitácora en `external_api_logs`.
4. **Incorporar** ocho agentes de inteligencia artificial auditables con redacción de PII, defensa contra inyección de instrucciones, cuota por tenant, respaldo determinista y aprobación humana obligatoria en acciones de impacto operativo.
5. **Establecer** controles de Bodega Inteligente IoT (con revisión humana previa al movimiento de stock) y gobernanza de protección de datos conforme a la Ley N.° 8968, verificados mediante suites automatizadas de pruebas de integración y seguridad.

---

## 4. Alcance Verificado en Código y Exclusiones Explícitas

Todo requerimiento listado en este anteproyecto corresponde a código existente en `backend/`, `frontend/`, `iot/` y `n8n/`. Para mantener transparencia técnica, se declaran explícitamente los elementos **`no verificado`** o **`PENDIENTE DE EJECUCIÓN`** al **6 de diciembre de 2026**:

- **Hardware físico ESP32 + HX711 + cámara (fuera de alcance)**: existe firmware de referencia (`iot/firmware/esp32_hx711_pilot/esp32_stockpilot_pilot.ino`) y backend/simulador validado por pruebas; la operación sobre hardware físico real está fuera de alcance hasta nuevo aviso y conserva el estado `pending_physical_hardware`.
- **Servidor n8n externo en ejecución (`PENDIENTE DE EJECUCIÓN`)**: los 3 archivos JSON (`n8n/WF-01-alerta-stock-critico.json`, `n8n/WF-02-resumen-tipo-cambio-bccr.json`, `n8n/WF-03-solicitud-eliminacion-cuenta.json`) están validados estáticamente y el endpoint `POST /api/v1/integrations/n8n-log` está probado en backend; la ejecución end-to-end contra una instancia n8n real queda `PENDIENTE DE EJECUCIÓN` (ver `docs/n8n/RUNBOOK_PRUEBA.md` y `docs/evidencia/EVIDENCIA_N8N.md`).
- **Proveedores de IA en vivo (`VALIDADO EN VIVO 2026-12-06`)**: la tubería de `AG-01`..`AG-08` está verificada con mocks de `invokeModel`, en modo determinista (`AI_ENABLED=false`) y en ejecución real contra `deepseek` (`deepseek-flash`) con `8/8` `origin: "provider"` en `docs/evidencia/EVIDENCIA_IA_VIVO.md`.
- **Disponibilidad en vivo de APIs de tipo de cambio (`VALIDADO EN VIVO 2026-12-06` para `PaginasWeb` y `Frankfurter v2`)**: los adaptadores multi-proveedor están probados mediante suites con mocks y consultas reales el `2026-12-03` y el `2026-12-06` (HTTP `200`, `buy: 438.12`, `sell: 445.26` y `referenceRate: 443.72`); `BCCR WS` directo requiere credenciales `BCCR_EMAIL`/`BCCR_TOKEN` del propietario (`no verificado` sin credenciales).
- **Revisión visual en navegador móvil real (`PENDIENTE DE EJECUCIÓN`)**: los componentes y reglas CSS están implementados y probados con RTL/Jest, pero la inspección en navegador/dispositivo móvil (`375 px` / `390 px`) quedó bloqueada en el entorno local (`Chrome DevToolsActivePort ENOENT` / sin Playwright) y permanece pendiente en `docs/evidencia/EVIDENCIA_MOVIL.md`.

---

## 5. Requerimientos Funcionales (`RF-01` a `RF-34`)

> **Convención de prioridades:** `Alta` (crítico para operación y seguridad base), `Media` (funcionalidad operativa complementaria o automatización), `Baja` (mejoras de conveniencia o configuración).  
> Los códigos `RF-01` a `RF-32` mantienen correspondencia directa con [`docs/requirements/TRACEABILITY_MATRIX.md`](requirements/TRACEABILITY_MATRIX.md). Se añaden `RF-33` y `RF-34` para reflejar capacidades reales incorporadas en la remediación de seguridad y concurrencia v1.2.0.

| Código | Nombre | Descripción | Prioridad | Rol / Módulo | Archivo(s) y endpoint(s) reales |
|---|---|---|---|---|---|
| **RF-01** | Registro de empresa y administrador | Permitir registrar una nueva empresa (`Business`) y su usuario `admin` inicial con hash bcrypt y aceptación legal obligatoria. | Alta | Público / Autenticación | `backend/src/routes/authRoutes.js` (`POST /api/v1/auth/register`), `backend/src/services/authService.js`, `frontend/src/pages/auth/RegisterPage.jsx` |
| **RF-02** | Inicio y cierre de sesión seguro | Autenticar usuarios mediante credenciales verificadas, emitir JWT + cookie HttpOnly de refresh con rotación y detección de reuso, bloqueo tras intentos fallidos y revocación en `user_sessions`. | Alta | Todos los roles / Autenticación | `backend/src/routes/authRoutes.js` (`POST /login`, `POST /refresh`, `POST /logout`), `backend/src/services/authService.js`, `frontend/src/pages/auth/LoginPage.jsx` |
| **RF-03** | Recuperación y restablecimiento de contraseña | Generar token temporal de restablecimiento enviado vía servicio de correo (`backend/src/services/email/emailService.js`), validar vigencia del token y permitir definir una nueva contraseña revocando sesiones previas. | Alta | Público / Autenticación | `backend/src/routes/authRoutes.js` (`POST /forgot-password`, `GET /validate-reset-token`, `POST /reset-password`), `backend/src/services/email/emailService.js`, `frontend/src/pages/auth/ForgotPasswordPage.jsx`, `frontend/src/pages/auth/ResetPasswordPage.jsx` |
| **RF-04** | Aislamiento y conmutación multiempresa | Vincular usuarios a una o más empresas mediante `business_user_roles`, inyectar `req.tenantId` en cada solicitud autenticada y permitir cambiar de empresa activa sin fugas entre tenants. | Alta | Todos los roles / Seguridad | `backend/src/middlewares/authenticate.js`, `backend/src/routes/authRoutes.js` (`POST /switch-business`), `frontend/src/components/layout/Sidebar.jsx` |
| **RF-05** | Gestión de usuarios, roles y permisos | Administrar miembros de la empresa, consultar catálogo de roles (`admin`, `manager`, `operator`, `purchasing`, `auditor`), asignar permisos canónicos y proteger contra la eliminación del último administrador. | Alta | `admin` / Administración | `backend/src/routes/userRoutes.js`, `backend/src/routes/roleRoutes.js`, `backend/src/constants/permissions.js`, `backend/src/middlewares/authorize.js`, `frontend/src/pages/users/UsersPage.jsx` |
| **RF-06** | Gestión del catálogo de productos | Crear, listar con paginación y filtros, consultar detalle, editar y desactivar lógicamente productos asociados a empresa, categoría, proveedor y stock mínimo. | Alta | `admin`, `manager` (escritura); todos (lectura) / Catálogo | `backend/src/routes/productRoutes.js`, `backend/src/services/inventory/catalogService.js`, `frontend/src/pages/products/ProductsListPage.jsx`, `ProductFormPage.jsx`, `ProductDetailPage.jsx` |
| **RF-07** | Gestión de categorías | Crear, listar y mantener categorías jerárquicas con código y unidad predeterminada aisladas por empresa. | Media | `admin`, `manager` / Catálogo | `backend/src/routes/categoryRoutes.js`, `backend/src/services/inventory/catalogService.js`, `frontend/src/pages/categories/CategoriesPage.jsx` |
| **RF-08** | Directorio de proveedores | Registrar y mantener proveedores de la empresa con plazo estimado de entrega (`lead_time_days`), tasa de cumplimiento y productos asociados. | Alta | `admin`, `manager`, `purchasing` / Compras | `backend/src/routes/supplierRoutes.js`, `backend/src/services/operationsService.js`, `frontend/src/pages/suppliers/SuppliersPage.jsx` |
| **RF-09** | Taxonomía SKU, códigos de barras y QR | Generar y validar identificadores SKU, gestionar código de barras único por empresa y renderizar etiqueta QR imprimible en la ficha de producto. | Media | `admin`, `manager`, `operator` / Catálogo | `frontend/src/utils/skuTaxonomy.js`, `frontend/src/components/ui/QrCodeSvg.jsx`, `frontend/src/pages/products/ProductDetailPage.jsx`, `backend/src/models/Product.js` |
| **RF-10** | Escaneo QR / código de barras con respaldo manual | Resolver códigos escaneados mediante cámara (`BarcodeDetector`) o ingreso manual contra el catálogo del tenant antes de confirmar un movimiento. | Alta | `admin`, `manager`, `operator` / Escáner | `backend/src/routes/scanRoutes.js` (`POST /api/v1/scan/resolve`), `frontend/src/pages/scanner/ScannerPage.jsx` |
| **RF-11** | Registro de entradas de inventario | Registrar ingresos de mercancía (`ENTRY`) incrementando el saldo en la ubicación indicada y dejando asiento en Kardex. | Alta | `admin`, `manager`, `operator` / Movimientos | `backend/src/routes/movementRoutes.js` (`POST /api/v1/movements`), `backend/src/services/inventory/movementService.js`, `frontend/src/pages/movements/MovementsPage.jsx` |
| **RF-12** | Registro de salidas de inventario | Registrar despachos o consumos (`EXIT`) descontando existencias de la ubicación correspondiente con registro de responsable y motivo. | Alta | `admin`, `manager`, `operator` / Movimientos | `backend/src/routes/movementRoutes.js` (`POST /api/v1/movements`), `backend/src/services/inventory/movementService.js`, `frontend/src/pages/movements/MovementsPage.jsx` |
| **RF-13** | Ajustes, devoluciones y movimientos por lote | Registrar ajustes (`ADJUSTMENT`), devoluciones (`RETURN`) y lotes masivos (`POST /api/v1/movements/batch`) incluyendo importación segura de hojas de cálculo. | Alta | `admin`, `manager` (ajustes); `operator` (lotes permitidos) / Movimientos | `backend/src/routes/movementRoutes.js` (`POST /`, `POST /batch`), `frontend/src/components/ui/BulkMovementsModal.jsx`, `frontend/src/components/ui/ImportMovementsModal.jsx` |
| **RF-14** | Prevención de saldos negativos | Bloquear cualquier salida, ajuste o traslado que resulte en stock disponible inferior a cero devolviendo error `INSUFFICIENT_STOCK`. | Alta | Todos los roles operativos / Inventario | `backend/src/services/inventory/movementService.js`, `backend/src/tests/qa_inventory_mysql_transactions.integration.test.js` |
| **RF-15** | Consistencia transaccional e idempotencia | Ejecutar movimientos y actualizaciones de saldo dentro de `sequelize.transaction()` con bloqueo de fila (`LOCK.UPDATE`), control de versión, `idempotencyKey` y rollback automático ante fallo. | Alta | Sistema / Inventario | `backend/src/services/inventory/movementService.js`, `backend/src/models/InventoryBalance.js`, `backend/src/models/InventoryMovement.js` |
| **RF-16** | Historial Kardex por empresa y producto | Consultar movimientos cronológicos con tipo, cantidad, saldo anterior/posterior, ubicación, usuario y motivo. | Alta | Todos los roles / Movimientos | `backend/src/routes/movementRoutes.js` (`GET /api/v1/movements`), `frontend/src/pages/movements/MovementsPage.jsx`, `ProductDetailPage.jsx` |
| **RF-17** | Existencias por múltiples ubicaciones | Crear y consultar ubicaciones de bodega y visualizar saldos desglosados por producto y ubicación (`inventory_balances`). | Alta | Todos (lectura); `admin`, `manager` (ubicación) / Inventario | `backend/src/routes/locationRoutes.js`, `backend/src/routes/balanceRoutes.js` (`GET /api/v1/balances`), `frontend/src/pages/inventory/InventoryPage.jsx` |
| **RF-18** | Generación y resolución de alertas | Evaluar automáticamente stock bajo, agotado y eventos IoT pendientes evitando duplicados activos, y permitir su consulta y resolución con trazabilidad. | Alta | Todos (lectura); `admin`, `manager` (resolución) / Alertas | `backend/src/routes/alertRoutes.js`, `backend/src/services/inventory/alertEvaluator.js`, `frontend/src/pages/alerts/AlertsPage.jsx` |
| **RF-19** | Reportes analíticos y exportación | Generar reportes de valoración, movimientos, top productos y distribución por categoría con exportación segura a PDF, Excel (`write-excel-file`) y CSV neutralizado contra fórmulas. | Media | `admin`, `manager`, `purchasing`, `auditor` / Reportes | `backend/src/routes/reportRoutes.js`, `frontend/src/pages/reports/ReportsPage.jsx`, `frontend/src/components/ui/PdfReportModal.jsx`, `frontend/src/utils/spreadsheetSafeEngine.js` |
| **RF-20** | Dashboard diferenciado por rol | Presentar indicadores clave (KPIs), gráficas y accesos rápidos adaptados al rol autenticado (`admin`, `manager`, `operator`, `purchasing`, `auditor`). | Alta | Todos los roles / Dashboard | `backend/src/routes/dashboardRoutes.js` (`GET /api/v1/dashboard/summary`), `frontend/src/pages/dashboard/DashboardPage.jsx` |
| **RF-21** | Consulta multi-proveedor de tipo de cambio USD/CRC | Consultar, refrescar y persistir tasas USD/CRC desde backend con `PaginasWeb` (principal), `Frankfurter` (referencia secundaria) y adaptador `BCCR` legado, exponiendo historial y rutas compatibles `/exchange-rates` y `/bccr`. | Media | `admin`, `manager`, `purchasing`, `auditor` / Integraciones | `backend/src/routes/integrationRoutes.js`, `backend/src/services/integrations/exchangeRates/exchangeRateService.js`, `backend/src/services/integrations/bccrService.js`, `frontend/src/pages/integrations/BccrExchangePage.jsx` |
| **RF-22** | Consulta de productos en Open Food Facts | Buscar fichas por código de barras en `world.openfoodfacts.org` desde backend y prellenar el formulario de alta de producto solo tras confirmación humana. | Media | `admin`, `manager`, `purchasing` / Integraciones | `backend/src/routes/integrationRoutes.js` (`GET /open-food-facts/:barcode`), `backend/src/services/integrations/openFoodFactsService.js`, `frontend/src/pages/integrations/OpenFoodFactsPage.jsx` |
| **RF-23** | Ejecución de ocho agentes especializados de IA | Exponer y ejecutar los agentes `AG-01` a `AG-08` con validación de rol por agente, redacción de PII, filtro anti-inyección, cuota diaria por tenant, llamada `invokeModel` y respaldo determinista. | Alta | Según matriz por agente (`admin`, `manager`, `operator`, `purchasing`, `auditor`) / IA | `backend/src/routes/agentRoutes.js`, `backend/src/services/agents/agentService.js`, `aiProviderAdapter.js`, `aiSecurityGuard.js`, `frontend/src/pages/ai/AIAgentsCenterPage.jsx`, `AIAgentDetailPage.jsx`, `AIAssistantPage.jsx` |
| **RF-24** | Historial auditable de ejecuciones IA | Persistir cada ejecución en `ai_agent_runs` (agente, usuario, proveedor, modelo, estado, latencia, tokens y resúmenes redactados) y permitir su consulta filtrada por rol y tenant. | Alta | Todos (propias); `admin`, `manager`, `auditor` (empresa) / IA y Auditoría | `backend/src/routes/agentRoutes.js` (`GET /api/v1/agents/runs`), `backend/src/models/AiAgentRun.js`, `frontend/src/pages/ai/AIAgentsCenterPage.jsx` |
| **RF-25** | Reposición asistida con aprobación humana | Gestionar órdenes de reposición (borrador, aprobación, recepción atómica) permitiendo tomar sugerencias de `AG-03` sin crear ni aprobar compras automáticamente. | Alta | `admin`, `manager`, `purchasing`, `auditor` (lectura) / Compras e IA | `backend/src/routes/replenishmentRoutes.js`, `backend/src/services/operationsService.js`, `frontend/src/pages/suppliers/ReplenishmentOrdersPage.jsx`, `AIAgentDetailPage.jsx` |
| **RF-26** | Registro de dispositivos, calibración e ingesta IoT | Registrar nodos ESP32/HX711 con `X-Device-Key` entregada una sola vez, almacenar calibraciones y recibir eventos de peso/QR (`origin`: `hardware` o `simulation`) sin alterar stock directamente. | Media | `admin`, `manager`, dispositivo IoT / Bodega Inteligente | `backend/src/routes/iotRoutes.js`, `backend/src/services/iot/smartWarehouseService.js`, `frontend/src/pages/iot/SmartWarehousePage.jsx`, `IoTDevicesPage.jsx`, `SensorCalibrationPage.jsx` |
| **RF-27** | Revisión humana de eventos IoT | Permitir aprobar o rechazar eventos IoT en estado `pending_review` con bloqueo transaccional; solo al aprobarse se genera un movimiento oficial en Kardex. | Alta | `admin`, `manager` (revisión); `operator`, `auditor` (lectura) / Bodega Inteligente | `backend/src/routes/iotRoutes.js` (`POST /events/:id/review`), `backend/src/services/iot/smartWarehouseService.js`, `frontend/src/pages/iot/IoTEventReviewPage.jsx` |
| **RF-28** | Orquestación externa y bitácora n8n | Proveer 3 workflows exportables (`WF-01`, `WF-02`, `WF-03`) y un endpoint fail-closed `POST /api/v1/integrations/n8n-log` con secreto verificado por `timingSafeEqual`, validación Zod y control anti-replay. | Media | Servicio n8n / Integraciones | `n8n/WF-01-alerta-stock-critico.json`, `WF-02-resumen-tipo-cambio-bccr.json`, `WF-03-solicitud-eliminacion-cuenta.json`, `backend/src/controllers/integrationController.js`, `backend/src/models/N8nWebhookEvent.js` |
| **RF-29** | Gestión de documentos legales y consentimientos | Publicar versiones vigentes de Política de Privacidad y Términos y Condiciones (Ley N.° 8968) y registrar constancias de consentimiento por usuario y empresa. | Alta | Público y todos los roles / Gobernanza | `backend/src/routes/governanceRoutes.js` (`GET /privacy`, `GET /terms`, `GET/POST /consents`), `backend/src/services/governanceService.js`, `frontend/src/pages/governance/PrivacyPolicyPage.jsx`, `TermsConditionsPage.jsx` |
| **RF-30** | Solicitud y ejecución de eliminación de cuenta | Permitir al titular solicitar eliminación (`tenant` o `global`) verificando su contraseña, procesarla desde `admin` respetando multiempresa y retención contable, anonimizar PII y notificar al correo original del titular con bitácora `NOTIFY_ACCOUNT_DELETION`. | Alta | Todos (solicitud); `admin` (procesamiento) / Gobernanza | `backend/src/routes/governanceRoutes.js` (`GET/POST /deletion-requests`, `POST /deletion-requests/:id/process`), `backend/src/services/governanceService.js`, `frontend/src/pages/governance/AccountDeletionPage.jsx` |
| **RF-31** | Bitácora de auditoría institucional | Registrar acciones críticas de negocio y seguridad en `audit_logs` (antes/después, actor, IP/contexto) y exponer consulta de solo lectura por empresa. | Alta | `admin`, `auditor` / Auditoría | `backend/src/routes/auditRoutes.js` (`GET /api/v1/audit-logs`), `backend/src/services/auditService.js`, `backend/src/models/AuditLog.js` |
| **RF-32** | Configuración de empresa y preferencias | Administrar datos de la empresa (nombre, moneda, zona horaria y parámetros operativos) y preferencias de interfaz (tema claro/oscuro y tamaño de fuente accesible). | Baja | `admin` (empresa); todos (preferencias UI) / Configuración | `backend/src/routes/settingsRoutes.js`, `frontend/src/pages/settings/SettingsPage.jsx`, `frontend/src/context/SettingsContext.jsx`, `frontend/src/context/ThemeContext.jsx` |
| **RF-33** | Invitaciones multiempresa y control de sesiones | Invitar usuarios a una empresa con token temporal, aceptar invitación en `/aceptar-invitacion`, listar sesiones activas del usuario y revocar una sesión específica o todas. | Alta | `admin` (invitar); usuario autenticado (sesiones) / Autenticación y Administración | `backend/src/routes/authRoutes.js` (`/invitations/validate`, `/invitations/accept`, `/sessions`, `/sessions/:id`, `/sessions/revoke-all`), `backend/src/models/UserInvitation.js`, `frontend/src/pages/auth/AcceptInvitationPage.jsx`, `UserProfilePage.jsx` |
| **RF-34** | Traslados atómicos entre ubicaciones y reservas de stock | Ejecutar traslados coordinados origen-destino en una sola transacción (`InventoryTransfer`) y gestionar reservas de existencias (`StockReservation`: crear, liberar y consumir). | Alta | `admin`, `manager`, `operator` / Inventario y Movimientos | `backend/src/routes/movementRoutes.js` (`GET /transfers`, `POST /transfer`), `backend/src/routes/balanceRoutes.js` (`/reservations`, `/:id/release`, `/:id/consume`), `backend/src/models/InventoryTransfer.js`, `StockReservation.js` |

---

## 6. Requerimientos No Funcionales (`RNF-01` a `RNF-18`)

| Código | Nombre | Descripción | Prioridad | Módulo / Capa | Evidencia en código real |
|---|---|---|---|---|---|
| **RNF-01** | Hash seguro de contraseñas | Ninguna contraseña se almacena ni registra en texto plano; se aplica `bcryptjs` en registro, cambio, restablecimiento y verificación de identidad. | Alta | Seguridad / Backend | `backend/src/services/authService.js`, `backend/src/services/governanceService.js` |
| **RNF-02** | Gestión segura de JWT y sesiones | Firma de tokens con `JWT_SECRET` fail-closed en producción, expiración acotada, `jti` rastreado en `user_sessions`, cookies HttpOnly y detección de reuso de refresh token. | Alta | Seguridad / Backend | `backend/src/config/env.js`, `backend/src/middlewares/authenticate.js`, `backend/src/services/authService.js` |
| **RNF-03** | Control de acceso RBAC granular | Todas las rutas protegidas validan rol y permisos canónicos en backend (no solo en frontend) con 45 permisos definidos y equivalencias explícitas. | Alta | Seguridad / Backend y Frontend | `backend/src/constants/permissions.js`, `backend/src/middlewares/authorize.js`, `frontend/src/routes/RoleRoute.jsx` |
| **RNF-04** | Aislamiento estricto multiempresa | Todas las consultas Sequelize filtran por `business_id = req.tenantId` obtenido del token/sesión verificada, impidiendo manipulación del tenant desde el cliente. | Alta | Multi-tenancy / Backend | `backend/src/middlewares/authenticate.js`, `backend/src/tests/qa_roles_and_multitenant.integration.test.js` |
| **RNF-05** | Validación estricta de entradas | Validación de esquemas en backend con `Zod` devolviendo errores estructurados y sanitización contra XSS y fórmulas CSV/Excel. | Alta | API y Frontend | `backend/src/middlewares/validate.js`, `backend/src/validators/*`, `frontend/src/utils/spreadsheetSafeEngine.js` |
| **RNF-06** | Integridad y control de concurrencia | Uso de transacciones ACID, `LOCK.UPDATE`, claves únicas compuestas por empresa, secuencias por tenant (`BusinessSequence`) e idempotencia. | Alta | Base de datos / Inventario | `backend/src/services/inventory/movementService.js`, `backend/src/models/BusinessSequence.js`, `backend/src/tests/security_p1_inventory_iot_concurrency.integration.test.js` |
| **RNF-07** | Rendimiento y paginación | Índices compuestos en migraciones MySQL, paginación en listado de catálogo y code-splitting por ruta (`React.lazy` + `Suspense`) en frontend. | Media | Base de datos y Frontend | `backend/migrations/*`, `backend/src/services/inventory/catalogService.js`, `frontend/src/routes/AppRoutes.jsx` |
| **RNF-08** | Diseño responsivo multi-dispositivo | Interfaz adaptable con breakpoints CSS (`390px`/`375px`, `768px`, `1024px`, `1200px+`), navegación móvil inferior de 4 pestañas y tarjetas móviles. | Media | Interfaz / Frontend | `frontend/src/styles/responsive.css`, `frontend/src/components/layout/MobileNavigation.jsx` |
| **RNF-09** | Accesibilidad web | Etiquetas semánticas, roles ARIA (`alert`, `status`, `dialog`), contraste claro/oscuro, foco visible y escalas tipográficas ampliadas (`.font-size-large`, `.font-size-xlarge`). | Media | Interfaz / Frontend | `frontend/src/styles/accessibility.css`, `frontend/src/styles/variables.css`, `frontend/src/tests/uiComponents.test.jsx` |
| **RNF-10** | Mantenibilidad y modularidad | Separación en capas (`routes`, `controllers`, `services`, `models`, `validators`, `middlewares`) en backend y estructura modular por dominio en frontend, con linting `oxlint`. | Media | Arquitectura | `backend/src/`, `frontend/src/`, `frontend/package.json` (`oxlint`) |
| **RNF-11** | Tolerancia a fallos de servicios externos | Timeouts con `AbortController`, reintentos acotados, caché de tasas de cambio y respaldo determinista cuando el proveedor IA o APIs externas no responden. | Alta | Integraciones e IA | `backend/src/services/agents/aiProviderAdapter.js`, `backend/src/services/integrations/exchangeRates/exchangeRateService.js`, `backend/src/services/integrations/openFoodFactsService.js` |
| **RNF-12** | Privacidad y cumplimiento Ley N.° 8968 | Redacción automática de correos, teléfonos, tokens y claves antes de enviar prompts a IA; consentimientos versionados y anonimización verificable de PII. | Alta | Gobernanza / Seguridad | `backend/src/services/agents/aiProviderAdapter.js` (`redactPII`), `backend/src/services/governanceService.js` |
| **RNF-13** | Trazabilidad y bitácoras sin secretos | Registro estructurado en `audit_logs`, `external_api_logs`, `ai_agent_runs` y Kardex con redacción de credenciales y encabezados sensibles. | Alta | Auditoría / Observabilidad | `backend/src/utils/logger.js`, `backend/src/services/auditService.js`, `backend/src/models/ExternalApiLog.js` |
| **RNF-14** | Verificación automatizada y CI | Suites Jest/Supertest en backend (`26` suites / `107` tests en verde sobre SQLite y `26/26` suites en CI sobre MySQL 8.4) y Jest/RTL en frontend (`13` suites / `86` tests en verde) integradas en workflows de GitHub Actions. | Alta | Calidad / DevSecOps | `backend/src/tests/*`, `frontend/src/tests/*`, `.github/workflows/` |
| **RNF-15** | Gestión segura de configuración y secretos | Secretos exclusivamente en variables de entorno (`backend/.env` ignorado por Git), sin llaves hardcodeadas ni botones demo en `NODE_ENV=production`. | Alta | DevSecOps | `backend/src/config/env.js`, `.gitignore`, `backend/src/tests/security_remediation_config.test.js` |
| **RNF-16** | Seguridad de transporte y cabeceras HTTP | Cabeceras `helmet` (`frameguard: deny`, CSP restrictiva, `same-origin`), CORS por lista blanca, `Cache-Control: no-store` en rutas sensibles, `rateLimiter` y configuración Nginx SSL. | Alta | Seguridad / Infraestructura | `backend/src/app.js`, `backend/src/middlewares/rateLimiter.js`, `infrastructure/nginx/nginx.ssl.conf` |
| **RNF-17** | Respaldo y recuperación de base de datos | Procedimientos documentados y probados de respaldo y restauración con `mysqldump` y despliegue reproducible con Docker Compose. | Media | Operación / Infraestructura | `docs/deployment/BACKUP_AND_RESTORE.md`, `infrastructure/docker/docker-compose.prod.yml` |
| **RNF-18** | Observabilidad y monitoreo de salud | Identificador único de solicitud (`X-Request-Id`), endpoints de liveness/readiness (`/api/v1/health/live`, `/api/v1/health/ready`, `/api/v1/health`) y script de sonda. | Media | Operación / Backend | `backend/src/middlewares/requestContext.js`, `backend/src/routes/index.js`, `infrastructure/monitoring/healthcheck-probe.sh` |

---

## 7. Matriz de Actores y Roles Implementados

Derivada directamente de `backend/src/constants/permissions.js` y `frontend/src/routes/AppRoutes.jsx`:

| Rol (`code`) | Responsabilidad verificada en código | Acceso principal |
|---|---|---|
| `admin` | Administración total de la empresa (`business_id`) | Los 45 permisos canónicos: usuarios, invitaciones, configuración, gobernanza (`governance:manage`), auditoría, IoT, integraciones y los 8 agentes IA. |
| `manager` | Dirección operativa de bodega e inventario | Catálogo, ubicaciones, movimientos, ajustes, traslados, alertas, reportes, integraciones, revisión IoT (`iot:review`) y agentes `AG-01`, `AG-02`, `AG-03`, `AG-04`, `AG-06`, `AG-07`, `AG-08`. |
| `operator` | Operación diaria de piso y escaneo | Lectura de catálogo/inventario/alertas/IoT, escáner, entradas/salidas/traslados y agentes `AG-01`, `AG-04`, `AG-08`. |
| `purchasing` | Compras y reposición de mercancía | Directorio de proveedores, creación y aprobación de órdenes de reposición, reportes, integraciones y agentes `AG-03`, `AG-05`, `AG-08`. |
| `auditor` | Supervisión y cumplimiento en solo lectura | Lectura de catálogo, inventario, Kardex, órdenes, alertas, reportes (con exportación), usuarios, integraciones, IoT, bitácora `audit_logs` y agentes `AG-02`, `AG-06`, `AG-08`. |

---

## 8. Referencias Internas de Entrega

- Historias de usuario detalladas: [`docs/requirements/HISTORIAS_DE_USUARIO.md`](requirements/HISTORIAS_DE_USUARIO.md)
- Matriz de trazabilidad técnica: [`docs/requirements/TRACEABILITY_MATRIX.md`](requirements/TRACEABILITY_MATRIX.md)
- Cronograma de trabajo (hitos 3 y 9 de diciembre de 2026): [`docs/CRONOGRAMA.md`](CRONOGRAMA.md)
- Libro de marca oficial: [`docs/design/LIBRO_DE_MARCA.md`](design/LIBRO_DE_MARCA.md)
- Verificación de agentes de IA (`AG-01`..`AG-08`): [`docs/agents/AI_AGENTS.md`](agents/AI_AGENTS.md)
- Matriz de mockups y cobertura móvil: [`docs/design/MOCKUP_IMPLEMENTATION_MATRIX.md`](design/MOCKUP_IMPLEMENTATION_MATRIX.md)
- Especificaciones de pantallas sin mockup: [`docs/design/ESPECIFICACIONES_PANTALLAS.md`](design/ESPECIFICACIONES_PANTALLAS.md)
- Reportes finales de cierre QA y Git: [`docs/qa/FINAL_CLOSURE_REPORT.md`](qa/FINAL_CLOSURE_REPORT.md), [`docs/qa/FINAL_GIT_INTEGRATION_STATUS.md`](qa/FINAL_GIT_INTEGRATION_STATUS.md), [`docs/qa/FINAL_EVIDENCE_INDEX.md`](qa/FINAL_EVIDENCE_INDEX.md) y [`docs/deployment/GO_LIVE_READINESS.md`](deployment/GO_LIVE_READINESS.md)
- Runbooks y evidencias: [`docs/n8n/RUNBOOK_PRUEBA.md`](n8n/RUNBOOK_PRUEBA.md), [`docs/agents/RUNBOOK_IA_REAL.md`](agents/RUNBOOK_IA_REAL.md), [`docs/evidencia/EVIDENCIA_N8N.md`](evidencia/EVIDENCIA_N8N.md), [`docs/evidencia/EVIDENCIA_IA_VIVO.md`](evidencia/EVIDENCIA_IA_VIVO.md) y [`docs/evidencia/EVIDENCIA_MOVIL.md`](evidencia/EVIDENCIA_MOVIL.md)
- Lista de pendientes del usuario: [`docs/PENDIENTES_USUARIO.md`](PENDIENTES_USUARIO.md)
