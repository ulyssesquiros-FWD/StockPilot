# Estado Inicial y Trazabilidad de Integración Git — StockPilot (`2026-12-06`)

> **Auditoría Fase 0** ejecutada sobre `https://github.com/ulyssesquiros-FWD/StockPilot` previo a los merges de cierre (`2026-12-06`).  
> **Regla aplicada:** Ninguna rama histórica o de auditoría fue eliminada, reseteada ni forzada.

---

## 1. Inventario de Ramas Principales y Clave al Inicio de Fase 0

| Rama / Ref | Commit observado al inicio | Estado / Propósito | Acción tomada |
|---|---|---|---|
| `origin/main` | `5c7261b` (`Merge pull request #20 from ulyssesquiros-FWD/develop`) | Rama productiva alineada con `develop` en árbol de archivos (`git diff --stat origin/develop..origin/main` vacío) | Se integrará vía Release PR tras validar `develop` |
| `origin/develop` | `3067d75` (`Merge pull request #19 from ulyssesquiros-FWD/feature/pre-entrega-completa`) | Rama de integración al día con PRs `#1`..`#19` | Base para `feature/final-documentation-evidence` |
| `origin/audit/pre-production-v1.2.0` | `1ad1283` (`docs(audit): add comprehensive v1.2.0 pre-production audit reports`) | Instantánea histórica de auditoría pre-producción v1.2.0 | **Preservada intacta** |
| `origin/feature/security-p0-remediation` | `02f282d` (`fix(ci): sync root package-lock with frontend workspace`) | Contuvo la remediación de seguridad P0–P2 y refactor modular | Ya integrada en PR `#12`, `#14`, `#15` (no duplicar) |
| `docs/cierre-100` | `5c7261b` + 13 archivos sin commit al inicio → commit `efb08fa` | Trabajo documental de cierre 2026-12-06 y test de consentimientos | Commiteada y respaldada en `origin/docs/cierre-100`; cambios portados por `cherry-pick` a `feature/final-documentation-evidence` |
| `feature/final-documentation-evidence` | Desde `origin/develop` (`3067d75`) + cherry-pick `6f0f774` + docs de cierre | Rama limpia de integración hacia `develop` sin arrastrar commits antiguos de `main` | Destino: PR hacia `develop` |

---

## 2. Verificación de Pull Requests Recientes (`#1` a `#20`) y Estado de PR #12 / PR #14

- **PRs abiertos al inicio de Fase 0:** **`0`** (todos los PRs `#1` a `#20` ya estaban en estado `MERGED`).
- **PR #12 (`feature/security-p0-remediation -> develop`):**
  - Estado verificado en GitHub: **`MERGED`** el `2026-12-04T16:05:05Z` en el commit `a46de9ff76adccba3cb0847392510178d14bbce5`.
  - **No se duplicó el merge** al confirmarse ya fusionado y propagado a `develop` (`0059c45`..`3067d75`) y `main` (`5c7261b`).
- **PR #14 (`feature/security-p0-remediation -> main`):**
  - Estado verificado en GitHub: **`MERGED`** el `2026-12-04T17:09:09Z` en el commit `fb7031d`.
  - No se alteró su historial ni su commit.
- **PR #15 (`feature/security-p0-remediation -> develop`, `75f9372`/`02f282d`):** Integró endurecimiento JWT fail-closed, clave de servicio n8n, notificación real de eliminación de cuenta y sincronización de `package-lock.json` (`3988048`).
- **PR #17 / #18 (`docs/anteproyecto-entrega -> develop -> main`):** Documentación inicial de entrega (`adf933d` / `e1bdea5`).
- **PR #19 / #20 (`feature/pre-entrega-completa -> develop -> main`):** Seeder idempotente `seedServiceAccount.js`, validación estática n8n, mocks `AG-01`..`AG-08`, menú móvil completo y migración `202612040003-widen-ai-agent-run-status.js` (`3067d75` / `5c7261b`).
- **Protección de ramas observada:** `GET /repos/ulyssesquiros-FWD/StockPilot/branches/main/protection` devolvió `404 Branch not protected` (registrado como hallazgo DevSecOps de repositorio; todos los merges continúan ejecutándose únicamente tras CI verde).

---

## 3. Auditoría de Cumplimiento de PR #12 frente a `audit/pre-production-v1.2.0`

Comparando contra [`origin/audit/pre-production-v1.2.0:docs/audit/PRODUCTION_ACTION_PLAN.md`](../audit/PRODUCTION_ACTION_PLAN.md):

| Hallazgo | Severidad original | Control verificado en código integrado | Pruebas automatizadas verificadas |
|---|---|---|---|
| `SEC-01` | Crítico | Webhook n8n fail-closed (`env.getN8nConfig`), `timingSafeEqual`, HMAC opcional, anti-replay (`N8nWebhookEvent`) y Zod | `security_p0_n8n_and_multitenant_deletion.integration.test.js` |
| `MT-01`, `MT-02`, `MT-03`, `MT-05` | Crítico / Alto / Medio | Eliminación `tenant`/`global` multiempresa, invitaciones `UserInvitation` con token, aislamiento Sequelize por `req.tenantId` y `LOCK.UPDATE` en último `admin` | `security_p0_n8n_and_multitenant_deletion`, `security_p1_auth_sessions_multitenancy`, `qa_roles_and_multitenant` |
| `SEC-02`..`SEC-08`, `SEC-09`, `SEC-10` | Alto / Medio | Cookies HttpOnly + CSRF, rotación/reuso refresh token, bloqueo 5 fallos, `escapeHtml` en PDF, `read-excel-file`/`write-excel-file`, neutralización CSV, `isSafeMediaUrl` y CORS `403` | `security_p1_auth_sessions_multitenancy`, `security_p2_rbac_owasp_ai`, `pdfReport.test.js`, `spreadsheetSafe.test.js` |
| `INV-01`, `INV-02`, `MT-04` | Alto / Medio | Traslados atómicos (`InventoryTransfer`), reservas (`StockReservation`), `BusinessSequence`, claves únicas compuestas por `business_id` e idempotencia | `security_p1_inventory_iot_concurrency.integration.test.js`, `qa_inventory_mysql_transactions.integration.test.js` |
| `IOT-01`, `IOT-02` | Alto | `origin` explícito (`simulation`/`hardware`), bloqueo transaccional en `POST /events/:id/review` y `IOT_SHARED_PEPPER` obligatorio en producción | `security_p1_inventory_iot_concurrency`, `qa_iot_simulation`, `security_remediation_config.test.js` |
| `DB-01`, `OPS-01` | Alto / Medio | `DB_SSL`, rechazo de `DB_USER=root` en producción, `graceful shutdown`, Dockerfiles, `nginx.ssl.conf`, `deploy-checklist.sh`, `healthcheck-probe.sh` | `security_remediation_config.test.js`, `health.test.js` |
| `RBAC` / `AI-01` | Alto / Medio | 45 permisos canónicos (`authorize.js`), cuota diaria por tenant (`AI_DAILY_TENANT_QUOTA`), `assertSafeAgentPrompt`, XML `<untrusted_*>`, `redactPII` y `sanitizeAiOutput` | `security_p2_rbac_owasp_ai.integration.test.js`, `qa_ai_agents`, `ai_agents_provider_mock` |

---

## 4. Control de No Duplicidad de Migraciones

Migraciones verificadas en `backend/migrations/` y registradas en `SequelizeMeta`:
1. `202611280001-create-auth-tenant.js`
2. `202611280002-create-inventory-core.js`
3. `202611280003-create-iot-ai-governance.js`
4. `202611300001-add-iot-simulation-metadata.js`
5. `202612030001-create-exchange-rates.js`
6. `202612040001-security-multitenancy-auth-hardening.js`
7. `202612040002-inventory-transfers-reservations-concurrence.js`
8. `202612040003-widen-ai-agent-run-status.js`

- **Idempotencia comprobada en MySQL `9.3.0` (`stockpilot_test_db`):** La segunda ejecución consecutiva de `npm --prefix backend run db:migrate` devolvió `"No migrations were executed, database schema was already up to date."`
- No existen migraciones duplicadas ni modificaciones destructivas pendientes.
