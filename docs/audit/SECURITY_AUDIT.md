# Auditoría de Seguridad y Ciberseguridad — StockPilot v1.2.0

**Fecha:** 2026-12-03  
**Base auditada:** `origin/main` (`78930f1`) / rama `audit/pre-production-v1.2.0`  
**Alcance:** Dominio **A. Seguridad** (14 controles evaluados) + auditoría completa de dependencias `npm audit`.

---

## 1. Matriz de Cumplimiento de Controles (Dominio A)

| # | Control Evaluado | Estado | Severidad Hallazgo | Resumen Técnico Verificado |
|---|---|---|---|---|
| 1 | **Autenticación JWT** | Parcial | `SEC-03` (`ALTO`) | Firma JWT con `jti` persistido en `user_sessions`; falta rotación de sesión/refresh y revocación tras cambio de contraseña. |
| 2 | **Hash de contraseñas `bcryptjs`** | Cumple / Mejorable | `SEC-07` (`MEDIO`) | Contraseñas hasheadas con `$2*`; sin comparación dummy cuando el email no existe (timing side-channel). |
| 3 | **Expiración y renovación de sesiones** | Parcial | `SEC-03` (`ALTO`) | `JWT_EXPIRES_IN=8h` y `/logout` revoca `jti`; no hay revocación al cambiar contraseña (`changePassword`) ni expiración/rotación automática de refresh tokens; `forgotPassword` carece de envío de correo real (`SEC-06`). |
| 4 | **RBAC (5 roles)** | Cumple en núcleo | `INFORMATIVO` | Middleware `authorize.js` + permisos granulares BD verificados en 16/16 suites (`admin`, `manager`, `operator`, `purchasing`, `auditor`). |
| 5 | **Protección SQL Injection** | Cumple | `INFORMATIVO` | Consultas Sequelize parametrizadas en servicios/operaciones; sin interpolaciones SQL crudas sin bind en rutas API. |
| 6 | **Protección XSS** | **Falla en PDF** | **`SEC-02` (`ALTO`)** | React escapa JSX por defecto, pero `buildPdfReportHtml()` interpola texto sin escapar e invoca `document.write()` en origen compartido con `localStorage` JWT. |
| 7 | **Protección CSRF / Sesión** | Parcial / Aceptable API | `SEC-02` (`ALTO`) | API usa `Authorization: Bearer` (inmune a CSRF clásico por cookie), **pero** guarda el JWT en `localStorage` (`stockpilot_session`), elevando impacto de cualquier XSS a robo total de sesión. |
| 8 | **CORS** | Mejorable | `SEC-09` (`MEDIO`) | Lista blanca `CORS_ORIGINS`; permite `!origin` y retorna error genérico HTTP `500` para orígenes denegados. |
| 9 | **Rate Limiting** | Parcial | `SEC-07`, `SEC-11` (`MEDIO`) | `express-rate-limit` activo (40/15m en auth); almacenamiento solo en memoria local (no distribuido) y sin bloqueo por cuenta ante fuerza bruta. |
| 10 | **Validación de entradas (`Zod`)** | Parcial | `SEC-04`, `SEC-10` | Esquemas `Zod` activos en rutas de API; `zod@^3.24.2` tiene advisory High (`GHSA-mrhx-c7xc-m3w5`) y URLs de imagen/avatar permiten esquemas no validados. |
| 11 | **Gestión de secretos** | **Falla en guards** | **`SEC-01` (`CRÍTICO`), `SEC-05` (`ALTO`)** | `.gitignore` excluye `.env`, logger redacta llaves sensibles; **pero** `N8N_WEBHOOK_SECRET` vacía deja abierto `/integrations/n8n-log` y `assertProductionSecurity()` omite validaciones críticas. |
| 12 | **Headers de seguridad (`Helmet`)** | Cumple básico | `MEDIO` | `helmet()` activo con defaults; falta política CSP estricta y validación de HSTS detrás de reverse proxy. |
| 13 | **Dependencias vulnerables** | **Falla en runtime** | **`SEC-04` (`ALTO`)** | **Raíz prod:** 3 High (`xlsx@0.18.5` sin fix, `react-router-dom`/`react-router`). **Backend prod:** 1 High (`zod`), 2 Moderate (`sequelize`->`uuid`). |
| 14 | **Protección de archivos, importación y exportes** | **Falla** | **`SEC-04` (`ALTO`), `SEC-08` (`MEDIO`)** | Parseo cliente con `xlsx@0.18.5` vulnerable en `ImportMovementsModal.jsx`; exporte CSV sin mitigación de Formula Injection. |

---

## 2. Resultados Detallados de `npm audit` (2026-12-03)

### Frontend / Raíz (`stockpilot@1.2.0`)
- **Total (`npm audit`, incluye `devDependencies`):** `25` vulnerabilidades (`1 critical`, `6 high`, `18 moderate`).
- **Producción (`npm audit --omit=dev`):** **`3 high` (0 critical, 0 moderate):**
  1. `xlsx` (`^0.18.5`, dependencia directa): **`HIGH`** — **`fixAvailable: false`**
     - `GHSA-4r6h-8v6p-xvw6`: *Prototype Pollution in sheetJS*
     - `GHSA-5pgg-2g8v-p4x9`: *SheetJS Regular Expression Denial of Service (ReDoS)*
  2. `react-router` / `react-router-dom` (`^7.18.4`, directa vía `react-router`): **`HIGH`** — `fixAvailable: true`
     - `GHSA-2rq8-3rm6-2w8f`: *Unauthenticated denial of service via unbounded route-manifest path expansion during SSR*
     - `GHSA-qhgm-jj2j-75wj`: *Prototype Pollution via Vendored turbo-stream Deserializer*
- **Principales devDependencies afectadas:** `cross-spawn` (**CRITICAL**, `GHSA-ghv9-86vm-4v8m`, vía Jest), `vite` (**HIGH**, 6 advisories incluyendo `GHSA-9jrq-w75r-8gcw`, `GHSA-698v-4r3x-3vcv`), `ws` (`HIGH`), `source-map-js` (`HIGH`), `jest`/`babel-jest` (`MODERATE`).

### Backend (`stockpilot-backend@1.2.0`)
- **Total (`npm audit`, incluye `devDependencies`):** `15` vulnerabilidades (`1 critical`, `5 high`, `7 moderate`, `2 low`).
- **Producción (`npm audit --omit=dev`):** **`3` vulnerabilidades (`1 high`, `2 moderate`):**
  1. `zod` (`^3.24.2`, dependencia directa): **`HIGH`** — `fixAvailable: { name: "zod", version: "4.6.7", isSemVerMajor: true }`
     - `GHSA-mrhx-c7xc-m3w5`: *Zod can exhaust memory while validating oversized constrained collections*
  2. `sequelize` (`^6.37.7`, directa vía `uuid`): **`MODERATE`** (2 advisories en dependencia `uuid` / breaking major fix reportado `3.30.0`, falso upgrade major de npm audit).
- **Principales devDependencies afectadas:** `tar` (**CRITICAL**, 22 advisories `node-tar` vía `sqlite3@^5.1.7` / `node-gyp` / `cacache`), `sqlite3` (`HIGH`), `sequelize-cli` (`MODERATE`).

---

## 3. Hallazgos de Seguridad (`SEC-01` a `SEC-14`)

### `SEC-01` · Endpoint público `/api/v1/integrations/n8n-log` sin autenticación obligatoria
- **Identificador:** `SEC-01`
- **Severidad:** **`CRÍTICO`**
- **Evidencia:**
  - `backend/src/routes/integrationRoutes.js` L9 registra `router.post('/n8n-log', controller.recordN8nWorkflowLog);` **antes** de `router.use(authenticate)` en L11.
  - `backend/src/controllers/integrationController.js` L179–181 verifica: `if (env.n8nWebhookSecret && req.headers['x-n8n-secret'] !== env.n8nWebhookSecret) ...`.
  - Si `N8N_WEBHOOK_SECRET` no está configurada o está vacía (como ocurre actualmente en el entorno `.env` verificado: `n8nSecretConfigured: false`), **la condición es falsa y cualquier atacante anónimo en Internet puede insertar logs arbitrarios**.
- **Archivo(s) afectado(s):** `backend/src/routes/integrationRoutes.js` (L9–11), `backend/src/controllers/integrationController.js` (L179–181), `backend/src/config/env.js` (L61–83).
- **Riesgo:** Falsificación/envenenamiento de bitácora auditable `external_api_logs` (y potencial abuso de `businessId` en payload para ensuciar trazabilidad de cualquier empresa), denegación de almacenamiento en BD y evasión total de autenticación.
- **Recomendación:** Exigir `N8N_WEBHOOK_SECRET` de longitud mínima (≥32 caracteres) de forma obligatoria en producción (y rechazar con `503`/`401` si no está definida en vez de omitir la validación); considerar firma HMAC del payload + timestamp para evitar replay.
- **Estado:** `Abierto`

### `SEC-02` · Stored XSS en generador de PDF HTML + exposición de JWT en `localStorage`
- **Identificador:** `SEC-02`
- **Severidad:** **`ALTO`**
- **Evidencia:**
  - `src/utils/pdfReportGenerator.js` L440–536 interpola directamente `${p.sku}`, `${p.barcode}`, `${p.name}`, `${p.brand}`, `${catMap[p.categoryId]}`, `${m.reason}`, `${m.notes}` y `${m.userName}` dentro de un template HTML sin ninguna función de escape (`escapeHtml`).
  - L575–603 ejecuta `doc.write(htmlContent)` sobre `window.open('', '_blank')` o un `<iframe>` oculto del **mismo origen (`same-origin`)** de la aplicación.
  - `src/services/authService.js` y `src/services/api.js` almacenan el JWT activo en `window.localStorage` (`stockpilot_session`).
- **Archivo(s) afectado(s):** `src/utils/pdfReportGenerator.js` (L437–609), `src/services/authService.js`, `src/services/api.js`.
- **Riesgo:** Cualquier usuario con permisos para crear/editar un producto o registrar una nota/motivo de movimiento (ej. Operador) puede inyectar `<img src=x onerror="fetch(...localStorage...)">`; cuando un Administrador o Auditor genere un reporte PDF, el script se ejecutará en su sesión privilegiada y podrá exfiltrar el token JWT.
- **Recomendación:** Aplicar escape estricto HTML (`& < > " '`) a todos los campos dinámicos en `buildPdfReportHtml()`, agregar atributo `sandbox="allow-same-origin allow-modals"` / CSP restrictivo al documento generado o renderizar PDF sin HTML sin sanitizar, y evaluar migración del JWT a cookie `HttpOnly; Secure; SameSite=Lax`.
- **Estado:** `Abierto`

### `SEC-03` · Cambio de contraseña no revoca sesiones activas ni rota JWT
- **Identificador:** `SEC-03`
- **Severidad:** **`ALTO`**
- **Evidencia:** `backend/src/services/authService.js` L334–355 (`changePassword`) actualiza `password_hash` y audita, **sin** revocar las sesiones vivas del usuario en `user_sessions` (a diferencia de `resetPassword` en L410–413). No existe mecanismo de refresh tokens cortos ni expiración por inactividad en backend.
- **Archivo(s) afectado(s):** `backend/src/services/authService.js` (L334–355).
- **Riesgo:** Si un atacante comprometió un JWT antes del cambio de contraseña voluntario, su sesión continúa válida hasta agotar el `JWT_EXPIRES_IN` (8 horas).
- **Recomendación:** Revocar en `changePassword` todas las filas de `user_sessions` del usuario (opcionalmente conservando únicamente la sesión actual o exigiendo re-login) y evaluar tokens cortos + refresh rotativo.
- **Estado:** `Abierto`

### `SEC-04` · Dependencias runtime con vulnerabilidades `HIGH` sin parche en `xlsx` y `zod` / `react-router`
- **Identificador:** `SEC-04`
- **Severidad:** **`ALTO`**
- **Evidencia:** `npm audit --omit=dev` (2026-12-03):
  - Frontend: `xlsx@0.18.5` (`GHSA-4r6h-8v6p-xvw6` Prototype Pollution, `GHSA-5pgg-2g8v-p4x9` ReDoS, `fixAvailable: false`), invocado sobre archivos subidos por el usuario en `src/components/ui/ImportMovementsModal.jsx` (L2, L65: `XLSX.read(data, { type: 'array' })`). Además `react-router-dom`/`react-router` tiene 2 advisories High (`GHSA-2rq8-3rm6-2w8f`, `GHSA-qhgm-jj2j-75wj`, fix disponible).
  - Backend: `zod@^3.24.2` (`GHSA-mrhx-c7xc-m3w5` High: memory exhaustion DoS en colecciones restringidas sobredimensionadas; fix en `4.6.7`).
- **Archivo(s) afectado(s):** `package.json`, `src/components/ui/ImportMovementsModal.jsx` (L2, L65), `backend/package.json`.
- **Riesgo:** Congelamiento del navegador / contaminación de prototipos al importar hojas `.xlsx` manipuladas; agotamiento de memoria en validación backend bajo payloads grandes; alertas continuas en auditorías de seguridad.
- **Recomendación:** Reemplazar `xlsx@0.18.5` (sin soporte de seguridad gratuito en npm) por `exceljs` o parseo CSV nativo / worker aislado, actualizar `react-router-dom` y planificar migración segura a `zod@4.x` (validando compatibilidad de esquemas en tests).
- **Estado:** `Abierto`

### `SEC-05` · `assertProductionSecurity()` incompleto ante credenciales débiles o ausentes
- **Identificador:** `SEC-05`
- **Severidad:** **`ALTO`**
- **Evidencia:** `backend/src/config/env.js` (L61–83) verifica exclusivamente `JWT_SECRET`, `IOT_SHARED_PEPPER` y `CORS_ORIGINS`. No valida: `DB_PASSWORD` vacío o `DB_USER === 'root'`, ausencia de `N8N_WEBHOOK_SECRET`, ausencia de `AI_API_KEY` cuando `AI_ENABLED=true`, ni configuración SSL de MySQL. Además `backend/src/server.js` (L13–15) solo registra un warning y continúa iniciando Express si MySQL no responde.
- **Archivo(s) afectado(s):** `backend/src/config/env.js` (L61–83), `backend/src/server.js` (L13–15).
- **Riesgo:** Despliegue accidental en producción conectado como `root` sin contraseña, con webhooks n8n abiertos o con BD caída reportando servidor vivo.
- **Recomendación:** Ampliar `assertProductionSecurity()` en `NODE_ENV=production` para bloquear arranque ante `DB_USER=root` o `DB_PASSWORD` vacío, `N8N_WEBHOOK_SECRET` vacío/débil (<32 chars), o fallo de conectividad inicial a MySQL.
- **Estado:** `Abierto`

### `SEC-06` · Recuperación de contraseña sin canal de envío en producción y fallo en campo demo UI
- **Identificador:** `SEC-06`
- **Severidad:** **`ALTO`**
- **Evidencia:** `backend/src/services/authService.js` (L391) genera un token de reseteo y lo guarda hasheado en `password_reset_tokens`, devolviendo `demoResetToken` únicamente cuando `env.nodeEnv !== 'production'`. En producción **no existe servicio SMTP ni mailer** que envíe el enlace al usuario. Adicionalmente `src/pages/auth/ForgotPasswordPage.jsx` (L32) lee `res?.resetTokenDemo` en lugar de `res?.demoResetToken`.
- **Archivo(s) afectado(s):** `backend/src/services/authService.js` (L391), `src/pages/auth/ForgotPasswordPage.jsx` (L32).
- **Riesgo:** Bloqueo operativo total de usuarios reales que olviden su contraseña en producción (autoservicio inoperante) y sobrecarga manual de soporte.
- **Recomendación:** Integrar servicio de correo transaccional (SMTP/SES/Resend o webhook n8n autenticado para envío seguro de enlace) en producción y corregir la propiedad leída en `ForgotPasswordPage.jsx`.
- **Estado:** `Abierto`

### `SEC-07` · Sin bloqueo por cuenta ni ecualización temporal en `loginUser`
- **Identificador:** `SEC-07`
- **Severidad:** **`MEDIO`**
- **Evidencia:** `backend/src/services/authService.js` (L220–251) retorna inmediatamente en L221 sin ejecutar `bcrypt.compare` cuando el email no existe; solo aplica `authRateLimiter` global por IP (`40 req / 15 min` en `rateLimiter.js` L17–28).
- **Archivo(s) afectado(s):** `backend/src/services/authService.js` (L220–251), `backend/src/middlewares/rateLimiter.js` (L17–28).
- **Riesgo:** Ataques distribuidos de relleno de credenciales (*credential stuffing*) rotando IPs sin límite por cuenta, y detección de correos registrados vía medición de latencia (~1ms vs ~70ms de bcrypt).
- **Recomendación:** Comparar siempre contra un hash bcrypt constante cuando el usuario no exista, e implementar bloqueo temporal / backoff exponencial por `(email, ip)` o contador fallido en Redis/MySQL.
- **Estado:** `Abierto`

### `SEC-08` · Exporte CSV sin mitigación contra CSV Formula Injection
- **Identificador:** `SEC-08`
- **Severidad:** **`MEDIO`**
- **Evidencia:** `src/services/reportService.js` (L72–78, `exportToCSV`) formatea celdas directamente sin anteponer comilla o tabulador a valores que inicien con `=`, `+`, `-`, `@`, `\t` o `\r`.
- **Archivo(s) afectado(s):** `src/services/reportService.js` (L72–78).
- **Riesgo:** Ejecución de fórmulas peligrosas en Microsoft Excel / LibreOffice Calc al abrir un reporte CSV exportado que contenga nombres o notas manipuladas.
- **Recomendación:** Sanitizar toda celda textual cuyo primer carácter pertenezca a `[=+\-@\t\r]` prefijándola con `'` antes de entrecomillar en CSV.
- **Estado:** `Abierto`

### `SEC-09` · Política CORS permisiva sin origen y error HTTP 500 en rechazos
- **Identificador:** `SEC-09`
- **Severidad:** **`MEDIO`**
- **Evidencia:** `backend/src/app.js` (L20–25): `if (!origin) return callback(null, true);` y `return callback(new Error('Origen CORS no autorizado'));` sin asignar `statusCode = 403`, haciendo que `errorHandler.js` (L11) lo traduzca en respuesta HTTP `500`.
- **Archivo(s) afectado(s):** `backend/src/app.js` (L20–25), `backend/src/middlewares/errorHandler.js` (L11).
- **Riesgo:** Falsas alarmas 500 en monitoreo de errores ante peticiones cross-origin rechazadas.
- **Recomendación:** Retornar `AppError.forbidden('Origen CORS no autorizado', 'CORS_ORIGIN_FORBIDDEN')` en callback CORS y mantener documentación clara sobre clientes no navegador (`!origin`).
- **Estado:** `Abierto`

### `SEC-10` · Carga de URLs/Data-URIs sin lista blanca estricta de esquema y límite JSON 2MB
- **Identificador:** `SEC-10`
- **Severidad:** **`MEDIO`**
- **Evidencia:** Validadores de perfil/producto aceptan `avatarUrl`/`imageUrl` como `z.string().max(500000)` junto con `express.json({ limit: '2mb' })` (`app.js`), sin restringir estrictamente esquemas peligrosos (`javascript:`, `data:text/html`) ni tamaños separados para JSON normal.
- **Archivo(s) afectado(s):** `backend/src/app.js`, `backend/src/validators/inventoryValidator.js`, `backend/src/validators/userSettingsValidator.js`.
- **Riesgo:** Almacenamiento de Data URIs grandes en MySQL y vectores potenciales en vistas o exportaciones que consuman esos URLs.
- **Recomendación:** Validar esquema estricto (`https://` o `data:image/(png|jpeg|webp);base64,...` con tamaño acotado) y reducir límite por defecto de `express.json` a `256kb` (reservando límite mayor solo a endpoints que realmente lo requieran).
- **Estado:** `Abierto`

### `SEC-11` · Rate limiting en memoria local (no distribuido)
- **Identificador:** `SEC-11`
- **Severidad:** **`MEDIO`**
- **Evidencia:** `backend/src/middlewares/rateLimiter.js` utiliza store por defecto en memoria de `express-rate-limit` (sin Redis/MySQL store) y `skip: () => env.isTest`.
- **Archivo(s) afectado(s):** `backend/src/middlewares/rateLimiter.js`.
- **Riesgo:** Con `N` réplicas detrás de un balanceador, el límite efectivo se multiplica por `N` y se reinicia en cada deploy.
- **Recomendación:** Conectar `rate-limit-redis` o equivalente si producción escala horizontalmente >1 instancia.
- **Estado:** `Abierto`

### `SEC-12` · Postura local `.env` de desarrollo y dependencias de dev vulnerables
- **Identificador:** `SEC-12`
- **Severidad:** **`MEDIO`**
- **Evidencia:** Auditoría segura de `backend/.env` (sin exponer secretos): `nodeEnv: "development"`, `dbUser: "root"`, `iotPepperWeakOrDefault: true`, `n8nSecretConfigured: false`. En `devDependencies`: `cross-spawn` (Critical) y `tar` via `sqlite3` (Critical), `vite` (High).
- **Archivo(s) afectado(s):** `backend/.env` (local), `package.json`, `backend/package.json`.
- **Riesgo:** Si se copia configuración local hacia servidor productivo o se ejecutan herramientas de desarrollo frente a repositorios no confiables, se compromete seguridad operativa.
- **Recomendación:** Mantener `NODE_ENV=production` + usuario `stockpilot_app` + `IOT_SHARED_PEPPER` y `N8N_WEBHOOK_SECRET` aleatorios obligatorios en servidor; programar actualización controlada de dependencias dev en siguiente ventana de mantenimiento.
- **Estado:** `Abierto`

### `SEC-13` · Webhooks entrantes de n8n sin autenticación y dependencia de token estático
- **Identificador:** `SEC-13`
- **Severidad:** **`BAJO`**
- **Evidencia:** `n8n/WF-01-alerta-stock-critico.json` (L22–31) y `n8n/WF-03-solicitud-eliminacion-cuenta.json` (L5–14) definen nodos Webhook con `"options": {}` (sin header auth ni basic auth), y los flujos consumen `Authorization: Bearer $env.STOCKPILOT_API_TOKEN` sin mecanismo de renovación ante expiración (`8h`).
- **Archivo(s) afectado(s):** `n8n/WF-01-alerta-stock-critico.json`, `n8n/WF-02-resumen-tipo-cambio-bccr.json`, `n8n/WF-03-solicitud-eliminacion-cuenta.json`.
- **Riesgo:** Invocación no autorizada del webhook de n8n si queda expuesto públicamente y fallo de jobs n8n al vencer el JWT tras 8 horas.
- **Recomendación:** Habilitar autenticación por header en cada Webhook n8n e implementar cuenta de servicio / refresh token o API key dedicada para integraciones n8n.
- **Estado:** `Abierto`

### `SEC-14` · Controles de seguridad base verificados positivamente
- **Identificador:** `SEC-14`
- **Severidad:** **`INFORMATIVO`**
- **Evidencia:** `bcryptjs`, JWT con revocación en BD vía `jti` al hacer `/logout`, `helmet()`, redacción de llaves sensibles en `backend/src/utils/logger.js`, `.gitignore` protegiendo `.env` / `backend/.env`, `SHA-256` para tokens de reseteo, consultas Sequelize parametrizadas y pruebas `qa_governance_security` + `auth.integration` aprobadas (`53/53`).
- **Estado:** `Validado`
