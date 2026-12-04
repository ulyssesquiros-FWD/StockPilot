# Matriz de controles OWASP

| Riesgo | Control | Evidencia |
|---|---|---|
| A01 Control de acceso | RBAC granular, filtro por empresa, guards de ruta | `security_p2_rbac_owasp_ai` |
| A02 Fallos criptográficos | bcrypt, hash SHA-256 de tokens, TLS de MySQL con `DB_SSL=true` | `database.cjs`, `authService.js` |
| A03 Inyección | Consultas parametrizadas (Sequelize), validación Zod, escape HTML en reportes | `pdfReport.test.js` |
| A04 Diseño inseguro | Cuotas IA, bloqueo de cuenta, webhooks fail-closed | `aiSecurityGuard.js` |
| A05 Configuración | `assertProductionSecurity` (JWT, CORS HTTPS, usuario DB no root, SSL, SMTP, n8n) | `qa_governance_security` |
| A06 Componentes vulnerables | `xlsx` reemplazado por `read-excel-file`/`write-excel-file`; `npm audit` en CI | `package.json`, `.github/workflows/ci.yml` |
| A07 Identificación | Lockout, refresh rotado, cookies HttpOnly, CSRF | `security_p1_auth_sessions_multitenancy` |
| A08 Integridad | Importación de planillas validada (firma, 2 MB, 1000 filas, anti prototype pollution, fórmulas CSV neutralizadas) | `spreadsheetSafe.test.js` |
| A09 Registro | Auditoría (`audit_logs`), redacción de secretos en logs | `qa_governance_security` |
| A10 SSRF/URLs | Solo `http(s)` y rasters seguros en `avatarUrl`, `imageUrl`, `website` | `backend/src/utils/safeUrl.js` |
