# Auditoría Inicial de Calidad — StockPilot v1.1 (Fase 0)

- **Fecha de auditoría:** 2026-11-30
- **Repositorio:** `https://github.com/ulyssesquiros-FWD/StockPilot`
- **Rama de estabilización QA:** `feature/qa-production-readiness` (creada desde `develop`, integrando `fix/restore-original-logos` mediante merge sin modificar `develop` ni `main`)
- **Motor de base de datos verificado localmente:** MySQL `9.3.0` (`127.0.0.1:3306`)
- **Principio rector:** Cero reconstrucción desde cero, cero rediseño visual, preservación intacta de los logos originales restaurados, y reportes estrictamente basados en evidencia ejecutada.

---

## 1. Estado del Repositorio Git y GitHub

| Elemento | Estado verificado | Evidencia / Observación |
|---|---|---|
| Remoto `origin` | Verificado | `https://github.com/ulyssesquiros-FWD/StockPilot.git` |
| PR #3 (`feature/full-stack-saas-v1 -> main`) | `MERGED` | Commit `d8be73d` integrado en `main` (`v1.0.0`) |
| PR #5 (`develop -> main`) | `MERGED` | Commit `b764161` sincronizado en `main` |
| **PR #4 (`fix/restore-original-logos -> develop`)** | **`OPEN` (discrepancia detectada)** | **Importante:** En GitHub el PR #4 sigue en estado `OPEN` (no mergeado aún en `develop` ni en `main`). La rama `fix/restore-original-logos` (`a7cc97f`) contiene la restauración de logos (`AuthLayout.jsx`, `Sidebar.jsx`, `DashboardLayout.jsx`, `docs/design/ORIGINAL_BRAND_ASSETS.md`). Para no alterar `main` ni auto-mergear PR #4, `feature/qa-production-readiness` integró `a7cc97f` localmente para preservar los logos originales durante toda la fase QA. |
| Ramas `feature/*` históricas | Conservadas | Mantenidas para trazabilidad (`feature/preserve-local-enhancements`, `feature/stockpilot-ui-mockups`, `feature/full-stack-saas-v1`, `fix/restore-original-logos`) |
| Protección de secretos en Git | Verificada | `.env` y `backend/.env` ignorados por `.gitignore`; cero secretos rastreados |

---

## 2. Estado de Base de Datos MySQL 9.3.0 y Variables de Entorno

### 2.1 Instancia MySQL 9.3.0
- `stockpilot_db` (entorno principal local): **27 tablas** (26 tablas de dominio 3FN + `sequelizemeta`).
  - Conteo verificado previo a QA: `businesses=2`, `users=7`, `roles=5`, `products=9`, `inventory_balances=9`, `inventory_movements=5`, `alerts=5`, `iot_devices=3`, `device_events=2`, `audit_logs=5`.
- `stockpilot_test_db` (entorno aislado de pruebas): separado mediante `DB_TEST_NAME=stockpilot_test_db` en `backend/src/config/database.cjs` para garantizar que las pruebas automatizadas nunca alteren `stockpilot_db`.
- Binarios CLI detectados: `C:\Program Files\MySQL\MySQL Server 9.3\bin\mysql.exe` y `mysqldump.exe`.

### 2.2 Presencia de variables en `backend/.env` (sin exponer valores)
- **Configuradas:** `PORT`, `NODE_ENV`, `DB_DIALECT`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CORS_ORIGINS`, `IOT_SHARED_PEPPER`, `AI_PROVIDER`, `AI_BASE_URL`, `AI_TIMEOUT_MS`, `AI_MAX_TOKENS`, `OFF_BASE_URL`.
- **Pendientes / vacías (decisión conocida):**
  - `AI_ENABLED`: **ausente en `backend/.env`, `backend/.env.example` y `backend/src/config/env.js`** (se agregará con valor por defecto `false`).
  - `AI_MODEL`, `AI_API_KEY`: vacías (sin API Key de DeepSeek; los 8 agentes operan en modo determinista).
  - `BCCR_EMAIL`, `BCCR_TOKEN`: vacías (servicio BCCR opera con referencia fallback mientras no haya credenciales institucionales).
  - `N8N_WEBHOOK_SECRET`: vacía (lista para configurar al desplegar n8n).

---

## 3. Resultados Reales de Línea Base (Antes de Correcciones v1.1)

Todas las pruebas fueron re-ejecutadas desde cero sobre el código actual:

| Validación | Comando | Resultado real en Fase 0 | Observación |
|---|---|---|---|
| Linter frontend | `npm run lint` (`oxlint`) | **0 errores**, 65 advertencias (228 archivos) | Advertencias principalmente de `react(set-state-in-effect)`, `only-export-components` y variables sin usar en modales heredados |
| Pruebas frontend | `npm test -- --watchAll=false` | **10/10 suites, 70/70 pruebas aprobadas** | Ejecutadas en 11.57 s |
| Build Vite | `npm run build` | **Exitoso** (`1.87 s`) | Advertencia informativa de bundle > 500 kB (`index-*.js`: `1,087.85 kB` / gzip `318.77 kB`) |
| Pruebas backend contra **MySQL 9.3.0** (`stockpilot_test_db`) | `jest --runInBand` (`DB_DIALECT=mysql`) | **7/8 suites aprobadas, 1 fallida (19/21 pruebas)** | **`FAIL src/tests/iot_governance.integration.test.js`:** El hook `beforeAll` excedió el timeout por defecto de Jest (`5000 ms`) al recrear/sembrar las 26 tablas en MySQL real (`testTimeout` no configurado en `backend/jest.config.js`). |

> **Hallazgo clave:** Re-ejecutar las pruebas reveló un fallo real de estabilidad en MySQL 9.3.0 que no era visible en reportes anteriores.

---

## 4. Defectos Reales y Brechas Detectadas en la Auditoría

### 4.1 Críticos (Funcionalidad rota o desalineada Frontend ↔ Backend)
1. **Desalineación de DTOs en los 8 Agentes de IA (`agentService.js` vs `aiService.js`, `AIAgentsCenterPage.jsx`, `AIAgentDetailPage.jsx`):**
   - El backend devuelve `summary`, `inputSummary`, `response`, `provider`, `model`, pero el frontend leía `ag.objective`, `r.promptExcerpt`, `result.source`, `result.output?.summary` y `result.output?.recommendations`, provocando vistas incompletas al ejecutar agentes en UI.
   - Falta la bandera explícita `AI_ENABLED=false` y el campo `origin` (`rules_engine` | `demo` | `provider`) para distinguir inequívocamente respuestas deterministas de IA generativa.
   - `ProductFormPage.jsx` invocaba `AG-05` (*Analista de proveedores*) en lugar de `AG-04` (*Clasificador de productos*), y `AIAgentDetailPage.jsx` tenía intercambiados los prompts de ejemplo de `AG-04` y `AG-05` (igual que dos observaciones en `MOCKUP_IMPLEMENTATION_MATRIX.md`).
2. **Desalineación de DTO en Open Food Facts (`openFoodFactsService.js` vs `src/services/externalService.js`):**
   - El backend responde `{ found: true, data: normalized, message }`, pero `externalService.js` verificaba `res?.suggestion`. Como resultado, la UI siempre reportaba producto no encontrado aunque el backend sí lo encontrara.
3. **Desalineación de DTO y bandera falsa `isLive` en BCCR (`bccrService.js` vs `BccrExchangePage.jsx` y `currencyService.js`):**
   - El backend devuelve `{ isLive, isCached, updatedAt, warning, buyRate, sellRate, source, referenceDate }`.
   - `BccrExchangePage.jsx` leía campos inexistentes (`status`, `cached`, `fetchedAt`).
   - `currencyService.js` calculaba `isLive: bccr?.status !== 'fallback_reference'`, lo que evaluaba a `true` incluso en modo fallback sin credenciales (riesgo de mostrar valores de referencia como si fueran tasas oficiales en vivo).
4. **Desalineación de campos en historial de calibración IoT (`SensorCalibrationPage.jsx`):**
   - El backend devuelve `unitWeightKg` y `minChangeThresholdKg` (camelCase), mientras que la página renderizaba `c.unit_weight_kg` y `c.min_change_threshold_kg` (`undefined`).
5. **Fallo de timeout en pruebas de integración contra MySQL 9.3.0 (`backend/jest.config.js`):**
   - `testTimeout` por defecto de 5 s resulta insuficiente para `resetAndSeedTestDatabase()` en MySQL real.

### 4.2 Seguridad, RBAC y Gobernanza
6. **Control de permisos faltante en simulación IoT autenticada (`backend/src/controllers/iotController.js`):**
   - `POST /api/v1/iot/events` en modo autenticado (sin `X-Device-Key`) validaba JWT con `authenticate`, pero no verificaba permisos `iot:manage` / `iot:review`, permitiendo a roles no autorizados (ej. `auditor` o `purchasing`) inyectar eventos simulados.
7. **Resolución excesiva de alertas IoT (`smartWarehouseService.js`):**
   - Al aprobar un evento IoT, el servicio resolvía **todas** las alertas `iot_review` activas de la empresa aunque quedaran otros eventos `pending_review`; y al rechazar un evento no cerraba su alerta asociada si ya no quedaban pendientes.
8. **Semilla demo y accesos rápidos en producción:**
   - `backend/seeders/202611280001-demo-seed.js` no bloqueaba su ejecución cuando `NODE_ENV === 'production'`.
   - `src/pages/auth/LoginPage.jsx` mostraba los botones de cuentas demo en cualquier entorno (deben ocultarse en builds de producción `import.meta.env.PROD`).
9. **Dependencia circular innecesaria en `backend/package.json`:**
   - Línea 27 contiene `"stockpilot": "file:.."` sin uso real en el backend.
10. **Flujo n8n `WF-01` desalineado con contrato de `/api/v1/alerts`:**
    - `WF-01-alerta-stock-critico.json` leía `payload.data.items` (cuando `/api/v1/alerts` devuelve el arreglo directamente en `payload.data`) y buscaba `alertType === 'iot_pending'` en lugar de `'iot_review'`. Además carece de parámetros explícitos de reintento (`retryOnFail`) y manejo de errores.

### 4.3 Simulación de Bodega Inteligente (Hardware Pendiente)
11. **Etiquetado explícito `origin: 'simulation'` y cobertura de escenarios:**
    - El hardware físico (ESP32, HX711, celda de carga, cámara) aún no ha llegado.
    - Los eventos simulados deben marcarse explícitamente con `origin: 'simulation'` y soportar escenarios completos desde backend y UI: lectura estable (entrada/salida), lectura inestable (alta dispersión), dispositivo desconectado/offline, código QR/barras desconocido y conflicto lectura peso vs código visual, además de dejar claramente rotulada la calibración simulada.

### 4.4 Verificación Visual / Browser
12. **Disponibilidad de Chrome DevTools para captura visual:**
    - En pruebas previas el entorno local de Chrome no tuvo habilitado el puerto remoto (`DevToolsActivePort`). Se verificará nuevamente en Fase 3 y, si persiste el bloqueo, se validarán rutas, estados, accesibilidad, CSS responsive y logos mediante inspección de código + pruebas DOM/RTL, reportando con total transparencia qué requiere verificación visual en navegador real.

---

## 5. Plan de Trabajo v1.1 (Fases 1 a 11)

1. **Fase 1–2 (RBAC, Multiempresa y Transacciones MySQL 9.3.0):** Corregir `testTimeout`, cerrar brecha RBAC en IoT, verificar permisos de los 5 roles (incluyendo bloqueo de `operator` en `ADJUSTMENT` y solo lectura estricta de `auditor`), agregar suites integrales E2E contra MySQL real (`stockpilot_test_db`) y documentar `INVENTORY_VALIDATION.md`.
2. **Fase 3 (QA Visual, Responsive y Logos Restaurados):** Confirmar preservación exacta de logos restaurados, auditar las 44 pantallas/rutas, corregir solo defectos reales de accesibilidad/presentación sin rediseñar, actualizar `MOCKUP_IMPLEMENTATION_MATRIX.md` y generar `VISUAL_QA_REPORT.md`.
3. **Fase 4 (8 Agentes IA sin DeepSeek):** Implementar `AI_ENABLED=false`, campo `origin` (`rules_engine` | `demo` | `provider`), alinear DTOs frontend/backend, corregir `AG-04`/`AG-05`, agregar suite para los 8 agentes y documentar `AI_AGENTS_VALIDATION.md`.
4. **Fase 5–6 (Integraciones BCCR, Open Food Facts y Workflows n8n):** Corregir DTOs de Open Food Facts y BCCR (eliminando falso `isLive`), validar Open Food Facts real + pruebas controladas de BCCR/OFF, corregir y reforzar los 3 JSONs de n8n (`WF-01`..`WF-03`) y documentar `EXTERNAL_INTEGRATIONS_VALIDATION.md` y `N8N_VALIDATION.md`.
5. **Fase 7 (Bodega Inteligente en Modo Simulación):** Añadir etiquetado `origin: 'simulation'`, escenarios completos de simulación, fix de alertas IoT y calibración simulada, pruebas dedicadas y `SMART_WAREHOUSE_SIMULATION.md`.
6. **Fase 8 (Gobernanza y Seguridad):** Proteger seeder/UI demo en producción, limpiar dependencia circular en `backend/package.json`, validar Ley N.° 8968 y controles OWASP con suite dedicada, y generar `GOVERNANCE_VALIDATION.md`, `SECURITY_REVIEW.md` y actualización de `SECURITY.md`.
7. **Fase 9 (Respaldo y Restauración Real MySQL 9.3.0):** Ejecutar `mysqldump` real de `stockpilot_db`, restaurar en BD temporal aislada, validar 27 tablas y conteos de filas, limpiar BD/archivo temporal y documentar `BACKUP_AND_RESTORE.md`.
8. **Fase 10–11 (Preparación para Producción, Trazabilidad y PR):** Revisar CI/CD, redactar `PRODUCTION_READINESS.md`, actualizar `TRACEABILITY_MATRIX.md` con estados honestos, re-ejecutar toda la batería de pruebas tras el último cambio, redactar `TEST_EXECUTION_REPORT.md` y `FINAL_READINESS_REPORT.md`, actualizar `PULL_REQUESTS_LOG.md`, subir `feature/qa-production-readiness` y abrir PR hacia `develop` (sin auto-merge ni tocar `main`).
