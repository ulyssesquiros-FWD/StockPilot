# Lista de Preparación para Producción (`Go-Live Readiness`) — StockPilot

> **Fecha de evaluación:** 6 de diciembre de 2026 (`2026-12-06`)  
> **Decisión actual para despliegue comercial:** **`NO-GO` temporal** (apto para entorno académico/QA/demostración controlada; bloqueado para clientes reales hasta cerrar los ítems marcados como bloqueantes abajo).

---

## 1. Controles Técnicos Verificados y Listos

| Control | Evidencia verificada | Estado |
|---|---|---|
| Autenticación JWT fail-closed, cookies HttpOnly + CSRF, rotación de refresh y bloqueo tras 5 fallos | `backend/src/config/env.js`, `middlewares/authenticate.js`, `security_p1_auth_sessions_multitenancy.integration.test.js` | **Listo** |
| Bloqueo de `IOT_SHARED_PEPPER` de desarrollo en producción / sin `NODE_ENV` | `backend/src/config/env.js`, `security_remediation_config.test.js` | **Listo** |
| Consentimientos obligatorios (`privacy_policy`, `terms_of_service`) y eliminación verificada con aviso al correo original | `authService.js`, `governanceService.js`, `auth.integration.test.js`, `account_deletion_email.integration.test.js` | **Listo** |
| Aislamiento multiempresa (`req.tenantId`), RBAC granular (45 permisos) y protección último administrador | `authorize.js`, `permissions.js`, `qa_roles_and_multitenant.integration.test.js` | **Listo** |
| Consistencia transaccional InnoDB (`LOCK.UPDATE`), traslados atómicos, reservas y prohibición de saldos negativos | `movementService.js`, `qa_inventory_mysql_transactions.integration.test.js`, `security_p1_inventory_iot_concurrency.integration.test.js` | **Listo** |
| Migraciones idempotentes (`8/8` verificadas en MySQL `9.3.0` y CI `mysql:8.4`) | `backend/migrations/*`, `SequelizeMeta` (`33` tablas, `70` FKs) | **Listo** |
| Protección de IA (redacción PII, anti-inyección, cuota por tenant, respaldo determinista) + validación en vivo DeepSeek | `aiSecurityGuard.js`, `aiProviderAdapter.js`, `docs/evidencia/EVIDENCIA_IA_VIVO.md` | **Listo** |
| Dependencias runtime sin vulnerabilidades High/Critical y cero secretos en código | `npm audit --omit=dev --audit-level=high` (`0` High/Critical en root y backend), scan `git ls-files` | **Listo** |
| Build de producción frontend sin errores de lint | `npm run lint` (`0` errores), `VITE_API_URL=/api/v1 npm run build` OK | **Listo** |

---

## 2. Bloqueantes Restantes antes de Operar con Empresas Reales

| Prioridad | Bloqueante | Qué se requiere del usuario / operaciones | Documento de referencia |
|---|---|---|---|
| **Bloqueante** | Transporte SMTP real sin configurar | Configurar `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` y ejecutar flujo real de recuperación de contraseña y notificación de supresión | [`docs/PENDIENTES_USUARIO.md`](../PENDIENTES_USUARIO.md) |
| **Bloqueante** | Revisión jurídica Ley N.° 8968 | Aprobación legal formal de los borradores v1.0 de Política de Privacidad y Términos y Condiciones | [`PRIVACY_POLICY.md`](../governance/PRIVACY_POLICY.md), [`TERMS_AND_CONDITIONS.md`](../governance/TERMS_AND_CONDITIONS.md) |
| **Bloqueante** | Secretos, BD y TLS de producción | Proveer `JWT_SECRET`, `IOT_SHARED_PEPPER`, `DB_USER` (no `root`), `DB_PASSWORD`, `DB_SSL=true`, `CORS_ORIGINS` (`https://`), `APP_URL` (`https://`) y certificados Nginx SSL | [`PRODUCTION_GUIDE.md`](PRODUCTION_GUIDE.md), [`infrastructure/nginx/nginx.ssl.conf`](../../infrastructure/nginx/nginx.ssl.conf) |
| **Bloqueante** | Protección de ramas en GitHub | Activar *Branch Protection* en `main` y `develop` exigiendo PRs aprobados y checks de `CI Pipeline` obligatorios (hoy `main` devolvió `404 Branch not protected`) | [`FINAL_GIT_INTEGRATION_STATUS.md`](../qa/FINAL_GIT_INTEGRATION_STATUS.md) |
| **Operativo** | Validación visual en navegador móvil | Completar inspección en navegador o dispositivo móvil real (`375 px` / `390 px`) | [`docs/evidencia/EVIDENCIA_MOVIL.md`](../evidencia/EVIDENCIA_MOVIL.md) |
| **Condicional** | Workflows n8n en vivo *(si se habilita n8n)* | Levantar n8n, correr `seedServiceAccount.js`, configurar `N8N_*` y llenar evidencia | [`docs/n8n/RUNBOOK_PRUEBA.md`](../n8n/RUNBOOK_PRUEBA.md), [`EVIDENCIA_N8N.md`](../evidencia/EVIDENCIA_N8N.md) |
| **Condicional** | Credenciales BCCR WS *(si se usa proveedor `bccr`)* | Configurar `BCCR_EMAIL` y `BCCR_TOKEN` si no se opera con `PaginasWeb` | [`docs/integrations/EXTERNAL_APIS.md`](../integrations/EXTERNAL_APIS.md) |
| **Fuera de alcance** | Hardware físico IoT (`ESP32`, `HX711`, cámara) | Si se activa Bodega Inteligente física en fase posterior, flashear `config.example.h`, calibrar celdas reales y validar ingesta `origin: "hardware"` | [`SMART_WAREHOUSE.md`](../iot/SMART_WAREHOUSE.md) |
