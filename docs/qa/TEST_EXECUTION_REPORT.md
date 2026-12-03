# Reporte de Ejecución de Pruebas — StockPilot v1.2.0 (DeepSeek Live Integration)

- **Fecha de corrida final:** 2026-12-03
- **Ramas verificadas:** `feature/deepseek-live-integration` (PR #8 `MERGED`), `develop`, `release/v1.1.0` (PR #7 `MERGED`) y `release/v1.2.0`
- **Base de datos de pruebas automatizadas:** MySQL `9.3.0` (`127.0.0.1:3306`, base aislada `stockpilot_test_db`; `stockpilot_db` verificada intacta)
- **Proveedor IA probado en vivo:** DeepSeek (`deepseek-flash`, `https://api.deepseek.com/chat/completions`)

---

## 1. Resumen Ejecutivo de Resultados Reales (2026-12-03)

| Capa / Herramienta | Comando / Alcance | Suites / Pruebas | Resultado | Tiempo |
|---|---|---|---|---|
| **Backend + MySQL 9.3.0 real** (`stockpilot_test_db`) | `jest --runInBand` (`DB_DIALECT=mysql`, `AI_ENABLED=false`) | **15 / 15 suites · 48 / 48 pruebas** | **PASS** | `79.85 s` |
| **Frontend React + RTL** | `npm test -- --watchAll=false` | **11 / 11 suites · 74 / 74 pruebas** | **PASS** | `19.05 s` |
| **Linter estático** | `npm run lint` (`oxlint`) | `237` archivos (`0` errores, `65` advertencias) | **PASS** | `197 ms` |
| **Build de producción optimizado** | `npm run build` (`vite build`) | `1,990` módulos · Entry `86.43 kB` (`23.40 kB` gzip) · `0` warnings > 500 kB | **PASS** | `1.90 s` |
| **DeepSeek API en vivo (ping único)** | `POST https://api.deepseek.com/chat/completions` (`deepseek-flash`) | `connected: true`, `origin: "provider"`, `77` tokens | **PASS** | `714 ms` |
| **8 Agentes IA en vivo con DeepSeek** | `AG-01`..`AG-08` sobre `stockpilot_test_db` (`thinking: disabled`) | **8 / 8 `origin: "provider"`** · `4,992` tokens totales | **PASS** | `406–676 ms/agente` |
| **Smoke Full-Stack en vivo (`5173 → 4000 → MySQL`)** | Vite dev proxy + Express + `stockpilot_db` (`AI_ENABLED=true`) | `/`, `/favicon.svg`, `/api/v1/health`, 5 roles (`aiMode: "provider"`), aislamiento Tenant B | **PASS** | `< 2 s` |
| **Open Food Facts en vivo** | Consulta real `world.openfoodfacts.org/api/v2` | 3 códigos (2 encontrados, 1 inexistente) | **PASS** | `177–852 ms` |
| **Backup y restauración MySQL 9.3.0** | `mysqldump.exe` + `mysql.exe` en BD temporal | `27/27` tablas · `allCountsMatch: true` | **PASS** | `256 ms` / `1,675 ms` |
| **GitHub Actions (PR #4, PR #6, PR #7, PR #8)** | `CI Pipeline` + `Automated Tests` | **5 / 5 checks en verde** en todos los PR | **PASS** | `15 s–1 m 20 s` |

- **Total de pruebas automatizadas aprobadas:** **26 / 26 suites · 122 / 122 pruebas (100 % en verde)**.

---

## 2. Suites Backend Ejecutadas contra MySQL 9.3.0 (15 Suites)

1. `qa_deepseek_provider.integration.test.js` *(nueva v1.2)* — **PASS** (`5.86 s`): `/agents/status`, chat completions `200`, errores `401`/`402`/`429`/`503`/timeout, deduplicación, concurrencia y redacción PII sin dañar fechas ISO.
2. `qa_roles_and_multitenant.integration.test.js` — **PASS** (`9.63 s`)
3. `qa_governance_security.integration.test.js` — **PASS** (`6.24 s`)
4. `qa_iot_simulation.integration.test.js` — **PASS** (`6.08 s`)
5. `qa_inventory_mysql_transactions.integration.test.js` — **PASS**
6. `qa_ai_agents.integration.test.js` — **PASS** (`5.13 s`)
7. `qa_external_integrations.integration.test.js` — **PASS**
8. `auth.integration.test.js` — **PASS** (`6.32 s`)
9. `iot_governance.integration.test.js` — **PASS** (`5.32 s`)
10. `rbac_multitenant.integration.test.js` — **PASS** (`5.28 s`)
11. `inventory_movements.integration.test.js` — **PASS**
12. `integrations_agents.integration.test.js` — **PASS**
13. `suppliers_reports.integration.test.js` — **PASS**
14. `database.test.js` — **PASS**
15. `health.test.js` — **PASS**

---

## 3. Pruebas NO Ejecutadas (Transparencia Obligatoria)

1. **BCCR oficial en vivo (`gee.bccr.fi.cr`):** Pendiente de credenciales `BCCR_EMAIL` y `BCCR_TOKEN`.
2. **Hardware físico Bodega Inteligente (ESP32, HX711, celda de carga, cámara):** Pendiente de recepción física de componentes (`origin: "simulation"` validado).
3. **Ejecución en vivo en servidor n8n con SMTP:** Pendiente de aprovisionamiento de instancia n8n y credenciales SMTP.
4. **Inspección visual interactiva en Google Chrome:** Bloqueada en el equipo local por ausencia de `DevToolsActivePort` (`ENOENT`). Compensada con smoke full-stack en vivo (`http://localhost:5173` → proxy `/api/v1` → `http://localhost:4000` → MySQL `stockpilot_db`) y pruebas RTL/DOM.
