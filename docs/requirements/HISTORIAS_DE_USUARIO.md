# Historias de Usuario — StockPilot

> Catálogo de historias de usuario (`HU-01` a `HU-19`) derivado exclusivamente de las funcionalidades implementadas en el repositorio **StockPilot v1.2.0**.  
> Todas las historias mantienen correspondencia con [`docs/ANTEPROYECTO.md`](../ANTEPROYECTO.md) y [`docs/requirements/TRACEABILITY_MATRIX.md`](TRACEABILITY_MATRIX.md).

---

## Resumen de Prioridades

- **Total de historias de usuario:** 19 (`HU-01` a `HU-19`).
- **Prioridad Alta (15 historias):** `HU-01` a `HU-12`, `HU-16`, `HU-17`, `HU-19`.
- **Prioridad Media (4 historias):** `HU-13`, `HU-14`, `HU-15`, `HU-18`.

---

## Catálogo Detallado

### HU-01 — Registro de empresa y administrador inicial
- **Historia:** Como **administrador de una empresa nueva**, quiero **registrar mi organización y cuenta principal aceptando la política de privacidad y términos vigentes**, para **comenzar a operar mi inventario en un entorno aislado y conforme a la Ley N.° 8968**.
- **Prioridad:** Alta
- **RF relacionados:** `RF-01`, `RF-29`, `RF-32`
- **Módulo / Archivos reales:** `backend/src/routes/authRoutes.js` (`POST /api/v1/auth/register`), `backend/src/services/authService.js`, `frontend/src/pages/auth/RegisterPage.jsx`
- **Criterios de aceptación:**
  1. El registro exige nombre de empresa, datos del administrador, contraseña válida y aceptación explícita de los documentos legales vigentes.
  2. La contraseña se guarda únicamente como hash `bcryptjs` y se crea la empresa junto con la membresía `admin` en `business_user_roles` y el consentimiento en `consent_records`.
  3. El sistema impide registrar correos duplicados devolviendo error controlado y nunca expone el hash de contraseña en la respuesta.

### HU-02 — Inicio de sesión seguro y recuperación de contraseña
- **Historia:** Como **usuario registrado**, quiero **iniciar sesión de forma segura y restablecer mi contraseña en caso de olvido**, para **acceder a mi cuenta sin comprometer la seguridad de mi sesión**.
- **Prioridad:** Alta
- **RF relacionados:** `RF-02`, `RF-03`, `RF-20`
- **Módulo / Archivos reales:** `backend/src/routes/authRoutes.js` (`POST /login`, `POST /refresh`, `POST /forgot-password`, `GET /validate-reset-token`, `POST /reset-password`), `frontend/src/pages/auth/LoginPage.jsx`, `ForgotPasswordPage.jsx`, `ResetPasswordPage.jsx`
- **Criterios de aceptación:**
  1. Al autenticarse correctamente, el backend crea una sesión en `user_sessions`, emite JWT de acceso y cookie HttpOnly de refresh con rotación y detección de reuso.
  2. Tras intentos fallidos reiterados se aplica bloqueo temporal y limitación de tasa (`authRateLimiter`).
  3. Al solicitar recuperación se envía un enlace/token temporal a través de `emailService.js` y al completar el restablecimiento se invalidan las sesiones anteriores.

### HU-03 — Gestión multiempresa, roles y permisos
- **Historia:** Como **administrador**, quiero **gestionar los usuarios de mi empresa, asignarles roles específicos y cambiar entre empresas autorizadas**, para **garantizar que cada colaborador acceda solo a las operaciones de su rol y de su organización**.
- **Prioridad:** Alta
- **RF relacionados:** `RF-04`, `RF-05`, `RF-31`
- **Módulo / Archivos reales:** `backend/src/routes/userRoutes.js`, `backend/src/routes/roleRoutes.js`, `backend/src/middlewares/authenticate.js`, `backend/src/middlewares/authorize.js`, `backend/src/constants/permissions.js`, `frontend/src/pages/users/UsersPage.jsx`
- **Criterios de aceptación:**
  1. Toda ruta protegida verifica tanto `req.tenantId` como el permiso canónico requerido del rol (`admin`, `manager`, `operator`, `purchasing`, `auditor`).
  2. Un usuario no puede leer ni modificar registros pertenecientes a otro `business_id`; el backend rechaza accesos cruzados con `403`/`404`.
  3. El sistema impide desactivar o remover el último usuario `admin` activo de una empresa usando bloqueo transaccional (`LOCK.UPDATE`).

### HU-04 — Administración de productos, categorías e identificadores
- **Historia:** Como **encargado de bodega (`manager`)**, quiero **crear, editar, clasificar y consultar productos con SKU, código de barras y etiqueta QR**, para **mantener un catálogo ordenado y trazable**.
- **Prioridad:** Alta
- **RF relacionados:** `RF-06`, `RF-07`, `RF-09`
- **Módulo / Archivos reales:** `backend/src/routes/productRoutes.js`, `backend/src/routes/categoryRoutes.js`, `backend/src/services/inventory/catalogService.js`, `frontend/src/pages/products/ProductsListPage.jsx`, `ProductFormPage.jsx`, `ProductDetailPage.jsx`, `frontend/src/pages/categories/CategoriesPage.jsx`
- **Criterios de aceptación:**
  1. El catálogo soporta filtros por estado (`En stock`, `Stock bajo`, `Agotados`), paginación y baja lógica sin destruir el historial Kardex.
  2. SKU y código de barras mantienen unicidad dentro del alcance de cada empresa (`business_id`).
  3. La ficha de detalle renderiza `QrCodeSvg` imprimible junto con los metadatos y movimientos recientes del artículo.

### HU-05 — Escaneo de QR y código de barras con respaldo manual
- **Historia:** Como **operador de bodega**, quiero **escanear códigos de barras o QR desde cámara o escribir el código manualmente antes de confirmar un movimiento**, para **agilizar recepciones y salidas reduciendo errores de digitación**.
- **Prioridad:** Alta
- **RF relacionados:** `RF-09`, `RF-10`
- **Módulo / Archivos reales:** `backend/src/routes/scanRoutes.js` (`POST /api/v1/scan/resolve`), `frontend/src/pages/scanner/ScannerPage.jsx`
- **Criterios de aceptación:**
  1. `POST /api/v1/scan/resolve` busca el código únicamente dentro del `business_id` del usuario autenticado y devuelve producto, stock actual y ubicaciones.
  2. Cuando el navegador no dispone de cámara o `BarcodeDetector`, el operador puede ingresar el código manualmente.
  3. Ningún escaneo modifica el inventario hasta que el operador confirma explícitamente el tipo de movimiento y la cantidad.

### HU-06 — Registro transaccional de entradas y devoluciones
- **Historia:** Como **operador o encargado**, quiero **registrar entradas, devoluciones y cargas por lote con control de idempotencia**, para **actualizar existencias sin duplicar ingresos en el Kardex**.
- **Prioridad:** Alta
- **RF relacionados:** `RF-11`, `RF-13`, `RF-15`, `RF-16`
- **Módulo / Archivos reales:** `backend/src/routes/movementRoutes.js` (`POST /`, `POST /batch`), `backend/src/services/inventory/movementService.js`, `frontend/src/pages/movements/MovementsPage.jsx`, `frontend/src/components/ui/BulkMovementsModal.jsx`, `frontend/src/components/ui/ImportMovementsModal.jsx`
- **Criterios de aceptación:**
  1. Cada movimiento `ENTRY` o `RETURN` se ejecuta dentro de `sequelize.transaction()` actualizando `inventory_balances` e insertando el registro en `inventory_movements`.
  2. Reenviar una solicitud con la misma `idempotencyKey` no genera movimientos duplicados.
  3. La importación masiva utiliza `read-excel-file` validando filas antes de enviar el lote al backend.

### HU-07 — Registro de salidas sin saldo negativo
- **Historia:** Como **operador de bodega**, quiero **registrar salidas y ajustes con validación estricta de existencias disponibles**, para **evitar saldos negativos incluso ante operaciones concurrentes**.
- **Prioridad:** Alta
- **RF relacionados:** `RF-12`, `RF-13`, `RF-14`, `RF-15`
- **Módulo / Archivos reales:** `backend/src/services/inventory/movementService.js`, `backend/src/routes/movementRoutes.js`, `frontend/src/pages/movements/MovementsPage.jsx`
- **Criterios de aceptación:**
  1. El backend bloquea la fila de `inventory_balances` con `LOCK.UPDATE` y verifica stock disponible descontando reservas activas.
  2. Si la salida o ajuste negativo supera el saldo disponible, la transacción hace rollback y devuelve error `INSUFFICIENT_STOCK`.
  3. Los ajustes (`ADJUSTMENT`) quedan restringidos a roles con permiso `movements:adjust`/`inventory:adjust` (`admin`, `manager`).

### HU-08 — Consulta multiubicación, Kardex y exportación de reportes
- **Historia:** Como **encargado de bodega**, quiero **consultar existencias por ubicación, revisar el Kardex histórico y exportar reportes en PDF, Excel y CSV**, para **controlar la valoración y rotación del inventario**.
- **Prioridad:** Alta
- **RF relacionados:** `RF-16`, `RF-17`, `RF-19`
- **Módulo / Archivos reales:** `backend/src/routes/balanceRoutes.js`, `backend/src/routes/locationRoutes.js`, `backend/src/routes/reportRoutes.js`, `frontend/src/pages/inventory/InventoryPage.jsx`, `frontend/src/pages/reports/ReportsPage.jsx`, `frontend/src/components/ui/PdfReportModal.jsx`, `frontend/src/utils/spreadsheetSafeEngine.js`
- **Criterios de aceptación:**
  1. La vista de inventario muestra saldos desglosados por ubicación y permite crear ubicaciones nuevas a `admin`/`manager`.
  2. Los reportes entregan KPIs de valoración, entradas/salidas/ajustes, top productos y distribución por categoría del tenant activo.
  3. La exportación CSV neutraliza prefijos de fórmulas (`=`, `+`, `-`, `@`), Excel usa `write-excel-file` y el PDF escapa texto para prevenir XSS.

### HU-09 — Alertas automáticas de stock mínimo, agotados y n8n
- **Historia:** Como **administrador o encargado**, quiero **recibir y gestionar alertas de productos agotados, stock bajo y eventos IoT pendientes sin duplicados**, para **actuar a tiempo ante quiebres de inventario**.
- **Prioridad:** Alta
- **RF relacionados:** `RF-18`, `RF-28`, `RF-31`
- **Módulo / Archivos reales:** `backend/src/routes/alertRoutes.js`, `backend/src/services/inventory/alertEvaluator.js`, `n8n/WF-01-alerta-stock-critico.json`, `frontend/src/pages/alerts/AlertsPage.jsx`
- **Criterios de aceptación:**
  1. Tras un movimiento que deja un producto en `<= minimum_stock` o `0`, `alertEvaluator.js` crea una alerta activa evitando duplicar alertas abiertas del mismo tipo/producto.
  2. Las alertas pueden filtrarse entre activas y resueltas y cerrarse dejando registro del usuario resolvedor.
  3. `WF-01` consulta `/api/v1/alerts?status=active` y reporta su ejecución a `/api/v1/integrations/n8n-log` autenticado con secreto fail-closed.

### HU-10 — Sugerencias de reposición y aprobación de órdenes
- **Historia:** Como **responsable de compras (`purchasing`)**, quiero **gestionar proveedores, recibir sugerencias priorizadas de reposición y aprobar manualmente las órdenes de compra**, para **reabastecer oportunamente sin emitir órdenes automáticas sin supervisión**.
- **Prioridad:** Alta
- **RF relacionados:** `RF-08`, `RF-23`, `RF-25`
- **Módulo / Archivos reales:** `backend/src/routes/supplierRoutes.js`, `replenishmentRoutes.js`, `backend/src/services/agents/agentService.js` (`AG-03`, `AG-05`), `frontend/src/pages/suppliers/SuppliersPage.jsx`, `ReplenishmentOrdersPage.jsx`
- **Criterios de aceptación:**
  1. El agente `AG-03` calcula cantidades recomendadas según stock actual, mínimo y proveedor sin crear ni aprobar órdenes por sí mismo (`requiresHumanApproval: true`).
  2. El usuario de compras puede crear un borrador desde la propuesta de `AG-03`, aprobar la orden y registrar su recepción atómica en inventario.
  3. `AG-05` compara proveedores únicamente con datos registrados en el directorio del tenant.

### HU-11 — Consulta auditable de los ocho agentes de IA
- **Historia:** Como **usuario autorizado según mi rol**, quiero **consultar los agentes de IA habilitados para mi perfil con protección de datos personales y trazabilidad de cada ejecución**, para **obtener análisis claros y verificables sobre mi operación**.
- **Prioridad:** Alta
- **RF relacionados:** `RF-23`, `RF-24`
- **Módulo / Archivos reales:** `backend/src/routes/agentRoutes.js`, `backend/src/services/agents/agentService.js`, `aiProviderAdapter.js`, `aiSecurityGuard.js`, `frontend/src/pages/ai/AIAgentsCenterPage.jsx`, `AIAgentDetailPage.jsx`, `AIAssistantPage.jsx`
- **Criterios de aceptación:**
  1. El backend valida `allowedRoles` por agente (`AG-01`..`AG-08`), bloquea intentos de prompt injection (`AI_PROMPT_INJECTION_BLOCKED`) y aplica cuota diaria por empresa (`AI_QUOTA_EXCEEDED`).
  2. Antes de llamar a `invokeModel`, se redacta PII (`redactPII`) y si la IA externa está desactivada o falla, el sistema entrega análisis del motor determinista indicando explícitamente `origin: "rules_engine"`.
  3. Toda ejecución se persiste en `ai_agent_runs` con proveedor, modelo, latencia, tokens y resumen redactado.

### HU-12 — Supervisión y revisión humana de eventos IoT
- **Historia:** Como **encargado de bodega**, quiero **registrar nodos ESP32/HX711, calibrar sensores y aprobar o rechazar eventos de peso/QR antes de que alteren el inventario**, para **integrar lecturas de Bodega Inteligente sin comprometer la exactitud del stock**.
- **Prioridad:** Alta
- **RF relacionados:** `RF-26`, `RF-27`, `RF-15`
- **Módulo / Archivos reales:** `backend/src/routes/iotRoutes.js`, `backend/src/services/iot/smartWarehouseService.js`, `frontend/src/pages/iot/SmartWarehousePage.jsx`, `frontend/src/pages/iot/IoTDevicesPage.jsx`, `frontend/src/pages/iot/IoTEventReviewPage.jsx`, `frontend/src/pages/iot/SensorCalibrationPage.jsx`
- **Criterios de aceptación:**
  1. El alta de un dispositivo genera una clave `X-Device-Key` mostrada una única vez y almacenada con hash; la ingesta distingue `origin: "simulation"` de `origin: "hardware"`.
  2. Los eventos recibidos quedan en estado `pending_review` y nunca modifican `inventory_balances` automáticamente.
  3. Al aprobar un evento en `POST /api/v1/iot/events/:id/review`, el backend bloquea el registro para evitar doble revisión y genera un movimiento transaccional oficial en Kardex.

### HU-13 — Consulta multi-proveedor de tipo de cambio USD/CRC
- **Historia:** Como **encargado o responsable de compras**, quiero **consultar y actualizar el tipo de cambio USD/CRC desde el backend y convertir montos**, para **valorar compras e inventarios sin depender de una sola fuente externa**.
- **Prioridad:** Media
- **RF relacionados:** `RF-21`, `RF-28`
- **Módulo / Archivos reales:** `backend/src/routes/integrationRoutes.js` (`/exchange-rates`, `/bccr`), `backend/src/services/integrations/exchangeRates/exchangeRateService.js`, `frontend/src/pages/integrations/BccrExchangePage.jsx`
- **Criterios de aceptación:**
  1. El backend consulta el proveedor principal (`PaginasWeb`), recurre a referencia secundaria (`Frankfurter`) o legado `BCCR` cuando corresponde, y persiste historial en `exchange_rates` y `external_api_logs`.
  2. La respuesta informa explícitamente la fuente, frescura y tipo de tasa sin inventar valores ni fechas.
  3. Se preservan las rutas heredadas `/api/v1/integrations/bccr` y `/bccr/refresh` por compatibilidad.

### HU-14 — Enriquecimiento de ficha de producto con Open Food Facts
- **Historia:** Como **encargado de catálogo**, quiero **buscar un código de barras en Open Food Facts y revisar los datos sugeridos antes de guardarlos**, para **acelerar el registro de productos alimenticios sin sobrescribir información sin mi confirmación**.
- **Prioridad:** Media
- **RF relacionados:** `RF-22`, `RF-06`
- **Módulo / Archivos reales:** `backend/src/routes/integrationRoutes.js` (`GET /open-food-facts/:barcode`), `backend/src/services/integrations/openFoodFactsService.js`, `frontend/src/pages/integrations/OpenFoodFactsPage.jsx`
- **Criterios de aceptación:**
  1. La búsqueda se realiza únicamente a través del backend con timeout acotado y registro en `external_api_logs`.
  2. La interfaz presenta vista previa con advertencia de confirmación previa antes de trasladar los campos al formulario de producto.
  3. Si el producto no existe en Open Food Facts o el servicio externo falla, se muestra un mensaje controlado sin bloquear el alta manual.

### HU-15 — Auditoría en modo de solo lectura
- **Historia:** Como **auditor**, quiero **consultar la bitácora institucional `audit_logs`, el historial de ejecuciones IA y los reportes de inventario sin capacidad de modificar datos**, para **verificar el cumplimiento operativo y de seguridad de la empresa**.
- **Prioridad:** Media
- **RF relacionados:** `RF-24`, `RF-31`, `RF-19`, `RF-20`
- **Módulo / Archivos reales:** `backend/src/routes/auditRoutes.js`, `backend/src/routes/agentRoutes.js`, `backend/src/constants/permissions.js`, `frontend/src/pages/dashboard/DashboardPage.jsx`
- **Criterios de aceptación:**
  1. El rol `auditor` tiene acceso de lectura a `audit_logs`, `ai_agent_runs`, reportes, alertas, Kardex, integraciones e IoT exclusivamente de su `business_id`.
  2. Cualquier intento de escritura (crear producto, registrar movimiento, editar usuarios o aprobar órdenes) es rechazado por el backend con `403`.
  3. El auditor puede ejecutar los agentes de solo lectura permitidos (`AG-02`, `AG-06`, `AG-08`) con registro en `ai_agent_runs`.

### HU-16 — Consulta y aceptación de documentos legales
- **Historia:** Como **usuario o visitante**, quiero **leer la Política de Privacidad y los Términos y Condiciones vigentes y registrar mi constancia de aceptación**, para **conocer cómo se tratan mis datos personales conforme a la Ley N.° 8968**.
- **Prioridad:** Alta
- **RF relacionados:** `RF-29`
- **Módulo / Archivos reales:** `backend/src/routes/governanceRoutes.js` (`GET /privacy`, `GET /terms`, `GET/POST /consents`), `frontend/src/pages/governance/PrivacyPolicyPage.jsx`, `TermsConditionsPage.jsx`
- **Criterios de aceptación:**
  1. Las páginas `/privacidad` y `/terminos` son accesibles tanto sin sesión como autenticadas y muestran la versión activa de `legal_document_versions`.
  2. Los usuarios autenticados pueden registrar y consultar su historial de consentimientos en `consent_records`.
  3. El asistente `AG-08` orienta sobre estas versiones vigentes aclarando que no sustituye asesoría legal.

### HU-17 — Solicitud verificada de eliminación de cuenta y notificación al titular
- **Historia:** Como **titular de una cuenta**, quiero **solicitar la eliminación de mi acceso (por empresa o global) verificando mi identidad con mi contraseña y recibir notificación por correo al completarse el proceso**, para **ejercer mis derechos de supresión respetando las obligaciones de retención contable**.
- **Prioridad:** Alta
- **RF relacionados:** `RF-30`, `RF-31`, `RF-28`
- **Módulo / Archivos reales:** `backend/src/routes/governanceRoutes.js` (`/deletion-requests`, `/deletion-requests/:id/process`), `backend/src/services/governanceService.js`, `frontend/src/pages/governance/AccountDeletionPage.jsx`, `backend/src/tests/account_deletion_email.integration.test.js`
- **Criterios de aceptación:**
  1. La creación de la solicitud exige verificación de contraseña actual (`bcrypt`) y distingue alcance `tenant` (revoca membresía en la empresa sin afectar otras empresas del usuario) vs `global` (anonimiza PII si no hay otras membresías activas).
  2. Al completar el procesamiento (`processDeletionRequest`), se conserva el historial Kardex para retención contable, se revocan las sesiones y el correo del usuario se anonimiza (`@anonymized.stockpilot.local`).
  3. El sistema envía el aviso de eliminación completada al **correo electrónico ORIGINAL** capturado antes de la anonimización y registra `NOTIFY_ACCOUNT_DELETION` en `audit_logs` con `notified: true`.

### HU-18 — Invitaciones multiempresa y administración de sesiones propias
- **Historia:** Como **administrador y usuario autenticado**, quiero **enviar y aceptar invitaciones seguras a una empresa y revisar o revocar mis sesiones activas**, para **incorporar colaboradores sin compartir contraseñas y cerrar accesos no reconocidos**.
- **Prioridad:** Media
- **RF relacionados:** `RF-33`, `RF-02`, `RF-05`
- **Módulo / Archivos reales:** `backend/src/routes/authRoutes.js` (`/invitations/validate`, `/invitations/accept`, `/sessions`, `/sessions/:id`, `/sessions/revoke-all`), `frontend/src/pages/auth/AcceptInvitationPage.jsx`, `frontend/src/pages/governance/UserProfilePage.jsx`
- **Criterios de aceptación:**
  1. Un administrador puede emitir una invitación con rol asignado y vencimiento; el receptor valida y acepta el enlace en `/aceptar-invitacion`.
  2. Desde `/perfil`, el usuario consulta sus sesiones activas (`user_sessions`) y puede revocar una sesión individual o todas simultáneamente.
  3. Una sesión revocada impide inmediatamente el uso del `jti` asociado en solicitudes posteriores.

### HU-19 — Traslados atómicos entre ubicaciones y reservas de existencias
- **Historia:** Como **encargado u operador de bodega**, quiero **trasladar mercancía entre ubicaciones en una operación atómica y reservar, liberar o consumir stock**, para **reflejar movimientos internos y compromisos de despacho sin inconsistencias**.
- **Prioridad:** Alta
- **RF relacionados:** `RF-34`, `RF-14`, `RF-15`, `RF-17`
- **Módulo / Archivos reales:** `backend/src/routes/movementRoutes.js` (`GET /transfers`, `POST /transfer`), `backend/src/routes/balanceRoutes.js` (`/reservations`, `/:id/release`, `/:id/consume`), `backend/src/models/InventoryTransfer.js`, `StockReservation.js`
- **Criterios de aceptación:**
  1. `POST /api/v1/movements/transfer` debita la ubicación origen y acredita la ubicación destino en una única transacción SQL; si falla cualquiera de los dos lados, se revierte todo.
  2. Las reservas de stock descuentan el inventario disponible para nuevas salidas o traslados hasta que se liberen (`release`) o consuman (`consume`).
  3. Tanto origen como destino deben pertenecer al mismo `business_id` del tenant autenticado.
