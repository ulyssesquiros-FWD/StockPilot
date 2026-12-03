# Arquitectura de Seguridad y Gobernanza — StockPilot

## 1. Autenticación, Contraseñas y Sesiones JWT
- **Hashing de contraseñas**: Todas las contraseñas de usuario se almacenan mediante `bcryptjs` (salt aleatorio) y se comparan en tiempo constante. Nunca existen contraseñas en texto plano en la base de datos ni en logs.
- **Tokens JWT + revocación (`jti`)**: El inicio de sesión emite un JWT firmado con `JWT_SECRET` (`backend/.env`), expiración configurable (`JWT_EXPIRES_IN`) e identificador único `jti` persistido en la tabla `user_sessions`. El cierre de sesión (`/api/v1/auth/logout`) revoca la sesión en base de datos, impidiendo reutilizar tokens revocados.
- **Recuperación de contraseña**: Los tokens de recuperación se almacenan hasheados (SHA-256) en `password_resets` con expiración temporal y invalidación inmediata tras su uso.

## 2. Autorización RBAC (5 Roles Oficiales) y Aislamiento Multiempresa
- **5 roles oficiales** validados en el backend (`backend/src/middlewares/authorize.js`):
  1. `admin` (Administrador)
  2. `manager` (Encargado de inventario)
  3. `operator` (Operador de almacén)
  4. `purchasing` (Responsable de compras)
  5. `auditor` (Auditor — estrictamente solo lectura y exportación/consulta de trazabilidad)
- **Aislamiento estricto por empresa (`req.tenantId`)**: Ningún endpoint operativo confía en `businessId` enviado en el body o query por el cliente; `authenticate.js` resuelve `req.tenantId` directamente de la membresía verificada del JWT (`business_user_roles`) y todas las consultas Sequelize filtran por `business_id = req.tenantId`.

## 3. Protección HTTP, Validación y Gestión de Secretos
- **Cabeceras y CORS**: `helmet` activo y CORS restringido por `CORS_ORIGINS` (`backend/src/app.js`).
- **Rate Limiting**: Límite de peticiones general en `/api/v1/*` y límite estricto en `/api/v1/auth/*` (`backend/src/middlewares/rateLimiter.js`).
- **Validación de entrada**: Esquemas `Zod` (`backend/src/validators/*`) rechazan payloads malformados con `400/422`.
- **Aislamiento de secretos**: Credenciales de MySQL, JWT, BCCR (`BCCR_EMAIL`, `BCCR_TOKEN`), proveedor de IA (`AI_API_KEY`) y secreto de n8n (`N8N_WEBHOOK_SECRET`) residen exclusivamente en `backend/.env` (excluido por `.gitignore`), nunca en `src/` ni en el bundle del navegador.
- **Logs sanitizados**: `backend/src/utils/logger.js` redacta automáticamente campos sensibles (`password`, `token`, `authorization`, `apiKey`, `ai_api_key`, `x-device-key`, `x-n8n-secret`, `iot_shared_pepper`, `secret`, `bccr_token`) e incluye identificador de correlación `X-Request-Id`.
- **Guardas de producción (v1.1)**:
  - `env.assertProductionSecurity()` impide iniciar el backend con `NODE_ENV=production` si `JWT_SECRET` o `IOT_SHARED_PEPPER` conservan valores por defecto o si `CORS_ORIGINS` incluye `*`.
  - El seeder `202611280001-demo-seed.js` rechaza crear cuentas demo cuando `NODE_ENV=production` (salvo bandera explícita `ALLOW_DEMO_SEED=true`).
  - `LoginPage.jsx` oculta automáticamente el selector de cuentas demo en builds de producción (`import.meta.env.PROD`).

## 4. Seguridad en IA (8 Agentes), IoT y Ley N.° 8968
- **IA auditable y sin PII**: `agentService.js` valida permisos por rol, respeta `AI_ENABLED=false` (cero llamadas externas sin clave válida), consulta exclusivamente agregados de la empresa activa, redacta PII antes de salir al proveedor IA y registra cada ejecución en `ai_agent_runs`. Ningún agente modifica stock ni ejecuta compras de forma autónoma.
- **IoT Bodega Inteligente**: Los nodos ESP32 autentican su telemetría con clave por dispositivo verificada por hash HMAC/SHA-256 (`X-Device-Key` en `api_key_hash`) e idempotencia por `eventKey`. La simulación desde el panel exige permisos `iot:manage` o `iot:review` y etiqueta cada evento como `origin: "simulation"`. Los eventos quedan en `pending_review` hasta aprobación humana.
- **Protección de datos (Ley N.° 8968 CR)**: Aceptación versionada de Política de Privacidad y Términos (`legal_document_versions`, `consent_records`) y flujo de eliminación de cuenta en 5 pasos con verificación previa de contraseña, protección del último administrador y anonimización de PII con revocación inmediata de JWT preservando trazabilidad contable en Kardex y `audit_logs`.
