# Revisión de Seguridad Aplicativa — StockPilot v1.1

- **Fecha:** 2026-11-30
- **Alcance:** Autenticación, sesiones JWT, RBAC 5 roles, aislamiento multiempresa, secretos, protección contra inyección/XSS, cabeceras HTTP, endurecimiento para producción y auditoría de logs.
- **Suites de verificación:** `qa_governance_security.integration.test.js`, `qa_roles_and_multitenant.integration.test.js`, `auth.integration.test.js`, `health.test.js`.

---

## 1. Controles Auditados y Validados

| Categoría | Control verificado | Estado |
|---|---|---|
| Contraseñas | Hashing `bcryptjs` con salt aleatorio (nunca texto plano) | **Validado** |
| Sesiones JWT | Firma con `JWT_SECRET`, expiración y revocación en `user_sessions` por `jti` (logout y anonimización) | **Validado** |
| RBAC 5 roles | `authorize.js` (`requirePermission`) en todas las rutas + cierre de brecha en simulación IoT autenticada (`iotController.js`) + bloqueo de `operator` en `ADJUSTMENT` + `auditor` bloqueado (`403`) en 15/15 endpoints mutables | **Validado** |
| Multiempresa | `req.tenantId` resuelto exclusivamente desde JWT verificado; manipulación de `businessId` en body/query ignorada; intentos cross-tenant devuelven `404`/`400` | **Validado** |
| Inyección SQL | Consultas parametrizadas vía Sequelize ORM; prueba con payload `' OR 1=1 --` en búsqueda devuelve lista vacía sin error ni fuga | **Validado** |
| Validación de entrada | Esquemas `Zod` en controladores con rechazo `422` y límite de payload JSON `2mb` | **Validado** |
| Cabeceras HTTP y CORS | `helmet()` (`x-content-type-options: nosniff`, `x-frame-options: SAMEORIGIN`), CORS restrictivo por `CORS_ORIGINS`, rate limiting general y de autenticación | **Validado** |
| Redacción de secretos en logs | `logger.redactObject` sanitiza `password`, `token`, `authorization`, `api_key`, `ai_api_key`, `x-device-key`, `x-n8n-secret`, `jwt_secret`, `bccr_token`, `iot_shared_pepper` | **Validado** |
| Secretos en repositorio y frontend | `.env` y `backend/.env` excluidos en `.gitignore`; cero claves privadas o tokens en `src/` ni en el bundle Vite | **Validado** |
| Protecciones de producción (v1.1) | `env.assertProductionSecurity()` bloquea arranque en `NODE_ENV=production` con secretos por defecto o `CORS_ORIGINS=*`; `202611280001-demo-seed.js` bloquea semilla demo en producción; `LoginPage.jsx` oculta accesos rápidos demo en builds `PROD` | **Validado** |
| Limpieza de dependencias | Eliminada dependencia circular innecesaria `"stockpilot": "file:.."` de `backend/package.json` | **Corregido** |

---

## 2. Hallazgos Residuales / Requisitos Previos al Despliegue

1. **TLS / HTTPS:** Debe terminarse en el proxy inverso o balanceador de carga de producción (Nginx / Caddy / Cloudflare / AWS ALB) con redirección `HTTP -> HTTPS` y HSTS.
2. **Usuario MySQL de mínimo privilegio:** El entorno local usa `root` para desarrollo; en producción debe crearse una cuenta dedicada con privilegios restringidos a la base `stockpilot_db` (ver script en `docs/deployment/PRODUCTION_READINESS.md`).
3. **Rotación de secretos:** Generar valores aleatorios únicos (>= 64 bytes) para `JWT_SECRET`, `IOT_SHARED_PEPPER`, `N8N_WEBHOOK_SECRET` y contraseña MySQL antes de desplegar.
4. **Credenciales externas pendientes:** `AI_API_KEY` (DeepSeek) y `BCCR_EMAIL`/`BCCR_TOKEN` deben inyectarse exclusivamente vía gestor de secretos del entorno productivo cuando estén disponibles.
