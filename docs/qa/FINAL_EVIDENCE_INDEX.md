# Índice Maestro de Evidencias — StockPilot (`2026-12-06`)

Índice centralizado de pruebas automatizadas, reportes QA, verificaciones de seguridad, runbooks operativos y plantillas de evidencia de campo.

---

## 1. Plantillas y Evidencias Externas (`docs/evidencia/`)

| Documento | Contenido | Estado al `2026-12-06` |
|---|---|---|
| [`docs/evidencia/EVIDENCIA_IA_VIVO.md`](../evidencia/EVIDENCIA_IA_VIVO.md) | Ejecución real en vivo de `AG-01`..`AG-08` con DeepSeek (`deepseek-flash`) sobre MySQL `9.3.0` (`runId=1..8`, `0` fugas multi-tenant) | **VALIDADO EN VIVO** |
| [`docs/evidencia/EVIDENCIA_N8N.md`](../evidencia/EVIDENCIA_N8N.md) | Registro de ejecución real de `WF-01`, `WF-02` y `WF-03` | `PENDIENTE DE EJECUCIÓN` |
| [`docs/evidencia/EVIDENCIA_MOVIL.md`](../evidencia/EVIDENCIA_MOVIL.md) | Inspección visual responsive (`375 px` / `390 px`) en dispositivo/navegador móvil | `PENDIENTE DE EJECUCIÓN` *(Chrome DevTools remoto no disponible en entorno local)* |

---

## 2. Reportes de Cierre, Git y Go-Live

| Documento | Propósito |
|---|---|
| [`docs/qa/FINAL_GIT_INTEGRATION_STATUS.md`](FINAL_GIT_INTEGRATION_STATUS.md) | Inventario de Fase 0, trazabilidad de PR `#1`..`#20`, verificación de PR `#12` / `#14` y no duplicidad de migraciones |
| [`docs/qa/FINAL_REPOSITORY_CLEANUP.md`](FINAL_REPOSITORY_CLEANUP.md) | Auditoría final de ramas (`docs/cierre-100` vs `main`/`develop`), evidencia `patch-id`, eliminación segura y configuración verificada de Branch Protection en GitHub |
| [`docs/qa/FINAL_CLOSURE_REPORT.md`](FINAL_CLOSURE_REPORT.md) | Resultados finales de pruebas (SQLite, MySQL 9.3.0, CI MySQL 8.4, Frontend, Lint, Build, `npm audit`, Live DeepSeek/FX) y 10 indicadores de avance |
| [`docs/deployment/GO_LIVE_READINESS.md`](../deployment/GO_LIVE_READINESS.md) | Checklist verificable para autorizar despliegue a producción |
| [`docs/PENDIENTES_USUARIO.md`](../PENDIENTES_USUARIO.md) | Lista única de datos, llaves y validaciones exclusivas del propietario |

---

## 3. Runbooks y Reportes Técnicos de Verificación

- **Integraciones y divisas:** [`docs/qa/EXTERNAL_INTEGRATIONS_VALIDATION.md`](EXTERNAL_INTEGRATIONS_VALIDATION.md) (incluye revalidación en vivo `2026-12-06` de `PaginasWeb` y `Frankfurter v2`)
- **Agentes de IA:** [`docs/agents/AI_AGENTS.md`](../agents/AI_AGENTS.md) y [`docs/agents/RUNBOOK_IA_REAL.md`](../agents/RUNBOOK_IA_REAL.md)
- **Workflows n8n:** [`docs/n8n/WORKFLOWS.md`](../n8n/WORKFLOWS.md), [`docs/n8n/RUNBOOK_PRUEBA.md`](../n8n/RUNBOOK_PRUEBA.md) y [`n8n/README.md`](../../n8n/README.md)
- **Seguridad y auditoría histórica:** [`docs/qa/REMEDIATION_VERIFICATION_REPORT.md`](REMEDIATION_VERIFICATION_REPORT.md), [`docs/security/SECURITY_ARCHITECTURE.md`](../security/SECURITY_ARCHITECTURE.md), [`docs/security/MULTI_TENANCY_ISOLATION.md`](../security/MULTI_TENANCY_ISOLATION.md) y [`docs/security/OWASP_CONTROLS_MATRIX.md`](../security/OWASP_CONTROLS_MATRIX.md)
- **Diseño y especificaciones móviles:** [`docs/design/MOCKUP_IMPLEMENTATION_MATRIX.md`](../design/MOCKUP_IMPLEMENTATION_MATRIX.md) y [`docs/design/ESPECIFICACIONES_PANTALLAS.md`](../design/ESPECIFICACIONES_PANTALLAS.md)
- **Anteproyecto y trazabilidad:** [`docs/ANTEPROYECTO.md`](../ANTEPROYECTO.md), [`docs/requirements/HISTORIAS_DE_USUARIO.md`](../requirements/HISTORIAS_DE_USUARIO.md), [`docs/requirements/TRACEABILITY_MATRIX.md`](../requirements/TRACEABILITY_MATRIX.md) y [`docs/CRONOGRAMA.md`](../CRONOGRAMA.md)

---

## 4. Evidencia Automatizada en Código (26 Suites Backend / 13 Suites Frontend)

- **Backend (`backend/src/tests/`):** `26` archivos de prueba (`107` tests), cubriendo autenticación y consentimientos (`auth.integration.test.js`), seguridad P0–P2 (`security_p0..p2`, `security_remediation_config.test.js`), concurrencia MySQL e idempotencia (`qa_inventory_mysql_transactions`, `security_p1_inventory_iot_concurrency`), eliminación de cuenta y correo original (`account_deletion_email.integration.test.js`), cuenta de servicio y workflows n8n (`service_account_n8n`, `service_account_seed`, `n8n_workflows_static`), agentes IA (`qa_ai_agents`, `qa_deepseek_provider`, `ai_agents_provider_mock`), divisas e integraciones (`qa_exchange_rates_multiprovider`, `qa_external_integrations`) y simulador IoT (`qa_iot_simulation`).
- **Frontend (`frontend/src/tests/` y `frontend/src/utils/`):** `13` suites (`86` tests), incluyendo navegación móvil por rol (`mobileNavigation.test.jsx`), rutas protegidas (`protectedRoute.test.jsx`), XSS PDF (`pdfReport.test.js`), hojas de cálculo seguras (`spreadsheetSafe.test.js`), accesibilidad y logos (`uiComponents.test.jsx`, `visualQaAndLogos.test.jsx`).
