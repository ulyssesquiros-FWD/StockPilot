# Reporte de Ejecución de Pruebas — StockPilot v1.1

- **Fecha de corrida final (posterior al último cambio de código):** 2026-12-01
- **Rama ejecutada:** `feature/qa-production-readiness`
- **Entorno de base de datos:** MySQL `9.3.0` (`127.0.0.1:3306`, base aislada `stockpilot_test_db`; `stockpilot_db` verificada intacta)
- **Configuración IA durante pruebas:** `AI_ENABLED=false` (cero llamadas a proveedores LLM externos)

---

## 1. Resumen Ejecutivo de Resultados Reales

| Capa / Herramienta | Comando ejecutado | Suites | Pruebas | Estado | Tiempo |
|---|---|---|---|---|---|
| **Backend API + MySQL 9.3.0 real** | `jest --runInBand` (`DB_DIALECT=mysql`, `DB_TEST_NAME=stockpilot_test_db`) | **14 / 14** | **44 / 44** | **PASS** | `77.14 s` |
| **Frontend React + RTL** | `npm test -- --watchAll=false` | **11 / 11** | **74 / 74** | **PASS** | `20.35 s` |
| **Linter estático** | `npm run lint` (`oxlint`) | 236 archivos | **0 errores** (65 advertencias) | **PASS** | `355 ms` |
| **Build de producción** | `npm run build` (`vite build`) | 1,990 módulos | Bundle generado (`1,092.39 kB` / gzip `320.02 kB`) | **PASS** | `2.86 s` |
| **Open Food Facts en vivo** | Consulta real a `world.openfoodfacts.org/api/v2` | 3 códigos | 2 encontrados (`Nutella`, `Thai Kitchen`), 1 no encontrado | **PASS** | `177–852 ms` |
| **Respaldo y restauración MySQL 9.3.0** | `mysqldump.exe` + `mysql.exe` en `stockpilot_restore_verify_db` | 27 tablas | `allCountsMatch: true` (11 tablas auditadas exactas) | **PASS** | `465 ms` / `1,764 ms` |

- **Total de pruebas automatizadas aprobadas:** **25 / 25 suites · 118 / 118 pruebas (100 % en verde)**.

---

## 2. Desglose de Suites Backend (14 Suites contra MySQL 9.3.0)

| Suite | Alcance principal | Resultado |
|---|---|---|
| `qa_roles_and_multitenant.integration.test.js` | Matriz completa de 5 roles + 15 bloqueos `403` para `auditor` + aislamiento multiempresa + manipulación `businessId` | **PASS** |
| `qa_inventory_mysql_transactions.integration.test.js` | Entradas, salidas, ajustes, devoluciones, concurrencia paralela InnoDB, rollback atómico, idempotencia, traslados y alertas | **PASS** |
| `qa_ai_agents.integration.test.js` | Los 8 agentes (`AG-01`..`AG-08`) con `AI_ENABLED=false`, cero llamadas `fetch`, redacción PII y RBAC por agente | **PASS** |
| `qa_external_integrations.integration.test.js` | BCCR XML 317/318, caché TTL, timeout/500, Open Food Facts completo/parcial/timeout y validación estructural de `WF-01..03` | **PASS** |
| `qa_iot_simulation.integration.test.js` | Los 6 escenarios simulados (`origin: simulation`), aprobación humana -> Kardex, rechazo, resolución selectiva de alertas y `AG-07` | **PASS** |
| `qa_governance_security.integration.test.js` | Ley N.° 8968, anonimización PII, revocación JWT, retención Kardex, Helmet, resiliencia SQLi, redacción logs y guardas de producción | **PASS** |
| `auth.integration.test.js` | Registro, login bcrypt/JWT, cambio y recuperación de contraseña, logout/revocación | **PASS** |
| `rbac_multitenant.integration.test.js` | Permisos base y aislamiento entre empresas | **PASS** |
| `inventory_movements.integration.test.js` | Catálogo, escáner, movimientos y saldo negativo | **PASS** |
| `suppliers_reports.integration.test.js` | Proveedores, órdenes de reposición (fix InnoDB commit), alertas y analítica | **PASS** |
| `integrations_agents.integration.test.js` | Integraciones externas y ejecución de agentes | **PASS** |
| `iot_governance.integration.test.js` | Ingesta IoT, calibración, revisión humana y gobernanza | **PASS** |
| `database.test.js` | Integridad del esquema relacional 3FN y semillas | **PASS** |
| `health.test.js` | Endpoint `/api/v1/health` y cabeceras de seguridad | **PASS** |

---

## 3. Desglose de Suites Frontend (11 Suites Jest + RTL)

- `visualQaAndLogos.test.jsx` *(nueva v1.1)*: preservación de `LogoFull`/`LogoIsotype` originales sin `.sp-brand-mark` y accesibilidad base.
- `permissions.test.js`, `taxonomy.test.js`, `inventoryCalculations.test.js`, `pdfReport.test.js`, `protectedRoute.test.jsx`, `uiComponents.test.jsx`, `auth.test.js`, `validators.test.js`, `scannerAndGovernance.test.jsx`, `currency.test.js`.

---

## 4. Pruebas NO Ejecutadas (Transparencia Obligatoria)

1. **DeepSeek API externa real:** No ejecutada por falta de `AI_API_KEY` (`AI_ENABLED=false`).
2. **BCCR servicio web oficial en vivo (`gee.bccr.fi.cr`):** No ejecutada por falta de `BCCR_EMAIL` y `BCCR_TOKEN`.
3. **Hardware físico Bodega Inteligente (ESP32, HX711, celda de carga, cámara):** No ejecutada porque los componentes físicos no han llegado.
4. **Ejecución en vivo dentro de servidor n8n con SMTP:** No ejecutada por ausencia de instancia n8n activa y credenciales SMTP configuradas.
5. **Inspección visual con capturas en Chrome DevTools:** No ejecutada porque el entorno local no tenía `DevToolsActivePort` habilitado.
