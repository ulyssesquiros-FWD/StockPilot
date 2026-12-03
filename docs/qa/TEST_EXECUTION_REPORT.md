# Reporte de Ejecución de Pruebas — StockPilot v1.1.0

- **Fecha de corrida final post-integración:** 2026-12-03
- **Ramas verificadas:** `develop` (`50b9ccc`) y `release/v1.1.0`
- **Entorno de base de datos:** MySQL `9.3.0` (`127.0.0.1:3306`, base aislada `stockpilot_test_db`; `stockpilot_db` intacta)
- **Configuración IA durante pruebas:** `AI_ENABLED=false` (cero llamadas a proveedores LLM externos)

---

## 1. Resumen Ejecutivo de Resultados Reales (2026-12-03)

| Capa / Herramienta | Comando ejecutado | Suites / Alcance | Resultado | Tiempo |
|---|---|---|---|---|
| **Backend API + MySQL 9.3.0 real** | `jest --runInBand` (`DB_DIALECT=mysql`, `DB_TEST_NAME=stockpilot_test_db`) | **14 / 14 suites · 44 / 44 pruebas** | **PASS** | `74.36 s` |
| **Frontend React + RTL** | `npm test -- --watchAll=false` | **11 / 11 suites · 74 / 74 pruebas** | **PASS** | `18.95 s` |
| **Linter estático** | `npm run lint` (`oxlint`) | `236` archivos (`0` errores, `65` advertencias) | **PASS** | `307 ms` |
| **Build de producción optimizado** | `npm run build` (`vite build`) | `1,990` módulos · Entry `86.18 kB` (`23.32 kB` gzip) · `0` warnings > 500 kB | **PASS** | `2.31 s` |
| **Smoke Full-Stack en vivo (`5173 → 4000 → MySQL`)** | Vite dev proxy + Express + `stockpilot_db` | `/`, `/favicon.svg`, `/api/v1/health`, 5 roles Tenant A + Tenant B aislamiento | **PASS** | `< 2 s` |
| **Open Food Facts en vivo** | Consulta real `world.openfoodfacts.org/api/v2` | 3 códigos (2 encontrados, 1 inexistente) | **PASS** | `177–852 ms` |
| **Backup y restauración MySQL 9.3.0** | `mysqldump.exe` + `mysql.exe` en BD temporal | `27/27` tablas · `allCountsMatch: true` | **PASS** | `256 ms` / `1,675 ms` |
| **GitHub Actions (PR #4 y PR #6)** | `CI Pipeline` + `Automated Tests` | **5 / 5 checks en verde** en ambos PR | **PASS** | `21 s–1 m 20 s` |

- **Total de pruebas automatizadas aprobadas:** **25 / 25 suites · 118 / 118 pruebas (100 % en verde)**.

---

## 2. Desglose de Suites Backend (14 Suites contra MySQL 9.3.0)

1. `qa_roles_and_multitenant.integration.test.js` — **PASS** (`13.91 s`)
2. `qa_governance_security.integration.test.js` — **PASS** (`5.61 s`)
3. `qa_iot_simulation.integration.test.js` — **PASS** (`5.23 s`)
4. `qa_inventory_mysql_transactions.integration.test.js` — **PASS** (`5.23 s`)
5. `iot_governance.integration.test.js` — **PASS** (`5.05 s`)
6. `auth.integration.test.js` — **PASS** (`5.59 s`)
7. `qa_ai_agents.integration.test.js` — **PASS** (`5.13 s`)
8. `integrations_agents.integration.test.js` — **PASS**
9. `suppliers_reports.integration.test.js` — **PASS**
10. `rbac_multitenant.integration.test.js` — **PASS**
11. `qa_external_integrations.integration.test.js` — **PASS**
12. `inventory_movements.integration.test.js` — **PASS**
13. `database.test.js` — **PASS**
14. `health.test.js` — **PASS**

---

## 3. Pruebas NO Ejecutadas (Transparencia Obligatoria)

1. **Inspección visual interactiva en Google Chrome:** Bloqueada porque el entorno local no tiene habilitado el puerto remoto de Chrome (`ENOENT: C:\Users\dell5\AppData\Local\Google\Chrome\User Data\DevToolsActivePort`). Se compensó validando el stack real en ejecución (`http://localhost:5173` → proxy `/api/v1` → `http://localhost:4000` → MySQL `stockpilot_db`) y pruebas RTL/DOM.
2. **DeepSeek API externa real:** No ejecutada por ausencia de `AI_API_KEY` (`AI_ENABLED=false`).
3. **BCCR oficial en vivo (`gee.bccr.fi.cr`):** No ejecutada por ausencia de `BCCR_EMAIL` y `BCCR_TOKEN`.
4. **Hardware físico Bodega Inteligente (ESP32, HX711, celda de carga, cámara):** No ejecutada porque los dispositivos físicos no han llegado.
5. **Ejecución en vivo en servidor n8n con SMTP:** No ejecutada por ausencia de instancia n8n activa y credenciales SMTP configuradas.
