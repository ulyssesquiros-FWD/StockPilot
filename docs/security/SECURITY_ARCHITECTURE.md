# Arquitectura de seguridad — StockPilot (remediación v1.2.0)

Resumen de controles implementados en la rama `feature/security-p0-remediation` a partir de los reportes de `docs/audit/`.

| Capa | Control | Archivo principal |
|---|---|---|
| Autenticación | JWT HS256 con `issuer`/`audience`, cookies HttpOnly, refresh con rotación | `backend/src/services/authService.js`, `backend/src/middlewares/authenticate.js` |
| Sesiones | Revocación individual/total, detección de reutilización de refresh token | `authService.js` |
| Contraseñas | bcrypt, bloqueo tras 5 fallos (`429 ACCOUNT_LOCKED`), recuperación por correo | `authService.js`, `backend/src/services/email/` |
| Autorización | RBAC por rol y permisos granulares con equivalencias | `backend/src/middlewares/authorize.js`, `backend/src/constants/permissions.js` |
| Multiempresa | Filtrado por `business_id`, repositorio tenant-scoped, claves únicas compuestas | `backend/src/repositories/tenantRepository.js` |
| API | Helmet (`X-Frame-Options: DENY`, CSP), CORS estricto `403`, `Cache-Control: no-store` | `backend/src/app.js` |
| Webhooks | n8n fail-closed con secreto, HMAC opcional y anti-replay | `backend/src/controllers/integrationController.js` |
| IoT | Origen forzado por servidor, revisión transaccional con bloqueo | `backend/src/services/iot/smartWarehouseService.js` |
| IA | Anti-inyección de prompts, cuota diaria por empresa | `backend/src/services/agents/aiSecurityGuard.js` |
| Frontend | Token en memoria, sin JWT en `localStorage`, HTML de reportes escapado | `frontend/src/services/api.js`, `frontend/src/utils/pdfReportGenerator.js` |

## Límites conocidos
- Dos avisos `moderate` transitivos (`uuid` dentro de `sequelize`) en `npm audit` del backend; el arreglo automático propone una versión incompatible de `sequelize`, por lo que no se aplicó.
- Las pruebas se ejecutan con `AI_ENABLED=false`; no se verificó el proveedor de IA real en esta fase.
- No se probó hardware físico ESP32.
