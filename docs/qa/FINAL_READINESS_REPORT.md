# Reporte Final de Calidad y Preparación para Producción — StockPilot v1.1

- **Fecha:** 2026-12-01
- **Repositorio:** `https://github.com/ulyssesquiros-FWD/StockPilot`
- **Rama entregada:** `feature/qa-production-readiness` (PR dirigido hacia `develop`; `main` intacta; sin auto-merge)

---

## A. Resumen Ejecutivo

StockPilot v1.1 completó una auditoría de ingeniería QA integral sobre el stack Full Stack (React + Vite, Node.js + Express, Sequelize + MySQL `9.3.0`), detectando y corrigiendo defectos críticos reales que habrían impactado la operación con MySQL real y la integración frontend ↔ backend.

- **Pruebas automatizadas en verde:** **25/25 suites · 118/118 pruebas aprobadas** (**14/14 suites / 44 pruebas contra MySQL 9.3.0 real** y **11/11 suites / 74 pruebas en frontend**).
- **Linter y Build:** `oxlint` con **0 errores** (65 advertencias heredadas documentadas) y `vite build` exitoso (`2.86 s`).
- **Logos originales y diseño:** **100 % preservados** sin rediseño visual.
- **Estado general:** **Preparado para despliegue controlado en producción** para el núcleo SaaS multiempresa, con dependencias externas explícitamente acotadas (credenciales DeepSeek/BCCR/n8n y llegada de hardware IoT físico).

---

## B. Estado del Repositorio y GitHub

- `main`: contiene `v1.0.0` (PR #3 y PR #5 mergeados) y **no fue modificada**.
- `develop`: sincronizada y lista para recibir el PR de `feature/qa-production-readiness`.
- **Discrepancia detectada en Fase 0:** el PR #4 (`fix/restore-original-logos -> develop`) permanecía `OPEN` en GitHub; para garantizar que los logos originales restaurados se mantuvieran intactos durante QA sin tocar `main` ni auto-mergear PR #4, `feature/qa-production-readiness` integró el commit `a7cc97f` mediante merge controlado.
- Historial limpio con commits atómicos convencionales y **cero secretos o respaldos `.sql` rastreados en Git**.

---

## C. Defectos Críticos Encontrados y Corregidos

1. **Bug real de aislamiento InnoDB en MySQL 9.3.0 (`operationsService.js`):** `createReplenishmentOrder` leía la orden creada antes del `commit` de la transacción en otra conexión del pool, devolviendo `undefined` en MySQL real. Corregido leyendo después del `commit`.
2. **Anulación silenciosa de `DB_DIALECT=mysql` en 6/8 suites backend:** 6 archivos de prueba sobrescribían `DB_DIALECT = 'sqlite'` en línea 2 y `jest.config.js` carecía de `testTimeout` para MySQL real. Corregido para ejecutar el 100 % de las 14 suites contra MySQL `9.3.0` real.
3. **Desalineación de DTOs en los 8 Agentes IA + ausencia de `AI_ENABLED=false`:** Se agregó `AI_ENABLED=false`, campo `origin` (`rules_engine` | `provider`), bloqueo total de llamadas salientes sin clave, alineación de DTOs en `aiService.js`, `AIAgentsCenterPage.jsx` y `AIAgentDetailPage.jsx`, y corrección de `ProductFormPage.jsx` (`AG-05` -> `AG-04`).
4. **Bug en Open Food Facts (`externalService.js`):** El frontend leía `res.suggestion` cuando el backend devolvía `res.data`, provocando falsos negativos permanentes. Corregido y validado contra la API real en vivo (`world.openfoodfacts.org`).
5. **Bug de falso positivo `isLive: true` en BCCR (`currencyService.js` y `BccrExchangePage.jsx`):** Corregido para respetar `isLive`, `isCached`, `updatedAt` y mostrar advertencia explícita cuando no hay credenciales BCCR.
6. **Brecha RBAC en simulación IoT autenticada (`iotController.js`) + resolución masiva de alertas (`smartWarehouseService.js`) + historial de calibración (`SensorCalibrationPage.jsx`):** Se exigió `iot:manage`/`iot:review`, se corrigió resolución selectiva por `event_code` y se alinearon campos camelCase.
7. **Workflow n8n `WF-01`:** Corregido filtro `a.type` y `'iot_review'`, y agregados `retryOnFail`, `maxTries` y `timeout` en `WF-01..03`.
8. **Guardas de producción y seguridad:** `env.assertProductionSecurity()`, bloqueo del seeder demo en `NODE_ENV=production`, ocultamiento automático del selector demo en `LoginPage.jsx` para builds `PROD`, ampliación de redacción de secretos en `logger.js` y eliminación de la dependencia circular `"stockpilot": "file:.."` en `backend/package.json`.

---

## D. Resultados de Pruebas (Verificados tras el Último Cambio)

- **Backend MySQL 9.3.0 (`stockpilot_test_db`):** `14/14` suites, `44/44` pruebas aprobadas (`77.14 s`).
- **Frontend Jest + RTL:** `11/11` suites, `74/74` pruebas aprobadas (`20.35 s`).
- **Linter (`oxlint`):** `0` errores, `65` advertencias (`236` archivos).
- **Build Vite:** exitoso (`2.86 s`).
- **Open Food Facts en vivo:** `3017620422003` (`Nutella`, `852 ms`), `737628064502` (`Thai Kitchen`, `183 ms`), `0000000000000` (no encontrado, `177 ms`).
- **Backup & Restore MySQL 9.3.0:** `mysqldump` (`465 ms`, `68,671 bytes`) + restauración en `stockpilot_restore_verify_db` (`1,764 ms`), **27/27 tablas y conteos idénticos** (`allCountsMatch: true`).

---

## E. Estado de los 8 Agentes IA sin DeepSeek

- Los 8 agentes (`AG-01`..`AG-08`) operan de forma estable y verificada en MySQL 9.3.0 con `AI_ENABLED=false` y `origin: "rules_engine"`.
- Confirmado mediante spy sobre `global.fetch`: **0 llamadas salientes** sin clave válida.
- Redacción PII (`[EMAIL_REDACTED]`, `[PHONE_REDACTED]`), RBAC por agente y persistencia en `ai_agent_runs` validados.
- **Conexión DeepSeek:** `Pendiente de credenciales` (no declarada conectada ni validada).

---

## F. Estado de Bodega Inteligente en Modo Simulación

- Migración `202611300001-add-iot-simulation-metadata.js` aplicada en `stockpilot_db` (`event_origin`, `simulation_scenario`).
- Los 6 escenarios (`stable_exit`, `stable_entry`, `unstable_reading`, `unknown_code`, `reading_conflict`, `device_disconnected`) están validados en backend y expuestos en UI con etiqueta explícita `simulation`.
- Ningún evento modifica stock automáticamente; la aprobación humana crea movimiento transaccional en Kardex y el rechazo deja el inventario intacto.
- **Hardware físico (ESP32, HX711, celda de carga, cámara, calibración física):** `Pendiente de hardware`.

---

## G. Estado de Logos y QA Visual

- Los logos originales restaurados (`LogoFull`, `LogoIsotype`, `public/favicon.svg`, `public/logo-*.svg`, `AuthLayout`, `Sidebar`, `DashboardLayout`) permanecen **100 % intactos** y protegidos por regresión en `src/tests/visualQaAndLogos.test.jsx`.
- Las 44 pantallas están mapeadas e implementadas (`docs/design/MOCKUP_IMPLEMENTATION_MATRIX.md`) sin rediseño visual.
- La verificación visual en vivo con navegador Chrome queda abierta por indisponibilidad de `DevToolsActivePort` en este entorno.

---

## H. Evidencia Documental Generada en v1.1

- `docs/qa/INITIAL_QUALITY_AUDIT.md`
- `docs/qa/INVENTORY_VALIDATION.md`
- `docs/qa/VISUAL_QA_REPORT.md` y `docs/design/MOCKUP_IMPLEMENTATION_MATRIX.md`
- `docs/qa/AI_AGENTS_VALIDATION.md`
- `docs/qa/EXTERNAL_INTEGRATIONS_VALIDATION.md`
- `docs/qa/N8N_VALIDATION.md`
- `docs/qa/SMART_WAREHOUSE_SIMULATION.md`
- `docs/qa/GOVERNANCE_VALIDATION.md`
- `docs/qa/SECURITY_REVIEW.md` y `docs/security/SECURITY.md`
- `docs/deployment/BACKUP_AND_RESTORE.md`
- `docs/deployment/PRODUCTION_READINESS.md`
- `docs/qa/TEST_EXECUTION_REPORT.md`
- `docs/requirements/TRACEABILITY_MATRIX.md`
- `docs/github/PULL_REQUESTS_LOG.md`

---

## I. Tareas Pendientes Clasificadas por Categoría

### 1. Completables en desarrollo sin dependencias externas (opcionales / mejoras)
- Reducir las 65 advertencias informativas de `oxlint` (`set-state-in-effect` / `only-export-components`) y dividir chunks de Vite (`codeSplitting`) para bajar el bundle principal bajo 500 kB.
- Inspección visual manual en navegador real (desktop y móvil `375px`) habilitando o abriendo Chrome directamente.

### 2. Requieren credenciales externas
- **DeepSeek (`RF-23`, `HU-11`):** Inyectar `AI_API_KEY`, `AI_MODEL` y `AI_ENABLED=true` en `backend/.env` de producción y validar respuestas `origin: "provider"`.
- **BCCR (`RF-21`, `HU-13`):** Inyectar `BCCR_EMAIL` y `BCCR_TOKEN` oficiales y validar cotización en vivo `isLive: true`.
- **n8n + SMTP (`RF-28`):** Importar `WF-01..03.json` en instancia n8n activa con `STOCKPILOT_API_TOKEN`, `N8N_WEBHOOK_SECRET` y credenciales SMTP.

### 3. Requieren hardware físico
- **Bodega Inteligente (`RF-26`, `HU-12`):** Recepción e integración física de ESP32, HX711, celda de carga y cámara, calibración con pesos patrón reales y validación de telemetría con `origin: "hardware"`.

### 4. Requieren revisión o decisión del usuario / negocio
- Revisión y merge manual en GitHub de **PR #4** (`fix/restore-original-logos -> develop`) y del nuevo **PR de `feature/qa-production-readiness -> develop`**.
- Revisión legal profesional de los borradores de Política de Privacidad y Términos y Condiciones (Ley N.° 8968) antes de abrir registro público.
- Aprovisionamiento de servidor/dominio, certificado TLS/HTTPS y usuario MySQL de mínimo privilegio según `docs/deployment/PRODUCTION_READINESS.md`.

---

## J. Recomendación Final

**Aprobado para integración hacia `develop` mediante Pull Request** y preparado para despliegue controlado en producción una vez aprovisionado el entorno TLS + MySQL de mínimo privilegio. Los módulos dependientes de credenciales externas (DeepSeek, BCCR, SMTP/n8n) y hardware físico (ESP32/HX711) están arquitectónicamente listos, aislados de forma segura y documentados con total transparencia para activación progresiva sin afectar la operación del sistema.
