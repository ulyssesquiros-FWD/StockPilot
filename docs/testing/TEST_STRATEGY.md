# Estrategia y Evidencia de Pruebas — StockPilot (T-01 a T-12)

## 1. Resumen Ejecutivo de Ejecución Verificada

| Capa | Comando | Suites | Pruebas | Estado | Base de datos en pruebas |
|---|---|---|---|---|---|
| **Backend API + Integración (MySQL real)** | `DB_DIALECT=mysql npm --prefix backend test` | 8 / 8 | 21 / 21 | **PASS** | **MySQL 9.3.0 real (`stockpilot_test_db`)** + migraciones/seed verificados en `stockpilot_db` (27 tablas) |
| **Backend API + Integración (Aislado)** | `npm --prefix backend test` | 8 / 8 | 21 / 21 | **PASS** | SQLite `:memory:` (esquema Sequelize 3NF idéntico a MySQL) |
| **Frontend React + RTL** | `npm test -- --watchAll=false` | 10 / 10 | 70 / 70 | **PASS** | `jsdom` con servicios/componentes testeados |
| **Linting (`oxlint`)** | `npm run lint` | 228 archivos | 0 errores | **PASS** | — |
| **Build Producción Vite** | `npm run build` | — | `dist/` generado | **PASS** | — |

> Total combinado automatizado: **18 suites aprobadas, 91 pruebas unitarias y de integración en verde**.  
> Adicionalmente, el workflow CI ([`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) y [`.github/workflows/tests.yml`](../../.github/workflows/tests.yml)) ejecuta el backend contra un contenedor real **`mysql:8.0`**.

---

## 2. Cobertura por Caso Obligatorio (T-01 a T-12)

| Código | Caso verificado | Suite(s) de prueba | Estado |
|---|---|---|---|
| **T-01** | Registro con aceptación legal, login JWT/bcrypt, perfil, cambio/recuperación de contraseña, logout y revocación `jti` | `backend/src/tests/auth.integration.test.js`, `src/tests/auth.test.js` | **Verificado** |
| **T-02** | RBAC de 5 roles (`admin`, `manager`, `operator`, `purchasing`, `auditor`) y aislamiento multiempresa (`req.tenantId`, bloqueo 404/403 cruzado) | `backend/src/tests/rbac_multitenant.integration.test.js`, `src/tests/permissions.test.js`, `src/tests/protectedRoute.test.jsx` | **Verificado** |
| **T-03** | CRUD productos, categorías, SKU/QR/barras, ubicaciones y baja lógica (`active = false`) | `backend/src/tests/inventory_movements.integration.test.js`, `src/tests/taxonomy.test.js` | **Verificado** |
| **T-04** | Movimientos transaccionales `ENTRY`, `EXIT`, `ADJUSTMENT`, `RETURN`, lotes e historial Kardex | `backend/src/tests/inventory_movements.integration.test.js`, `src/utils/inventoryCalculations.test.js` | **Verificado** |
| **T-05** | Bloqueo estricto de stock negativo, concurrencia en salidas simultáneas e idempotencia (`idempotencyKey`) | `backend/src/tests/inventory_movements.integration.test.js` | **Verificado** |
| **T-06** | Escáner QR/código de barras: resolución sin mutar stock (`stockModified: false`) y confirmación humana explícita en UI | `backend/src/tests/inventory_movements.integration.test.js`, `src/tests/scannerAndGovernance.test.jsx` | **Verificado** |
| **T-07** | Proxy seguro BCCR (317/318) y Open Food Facts v2 con caché TTL y registro en `external_api_logs` sin secretos | `backend/src/tests/integrations_agents.integration.test.js`, `src/tests/currency.test.js` | **Verificado** |
| **T-08** | Ejecución auditable de los 8 agentes IA (`AG-01`..`AG-08`), redacción de PII, fallback determinista y control de rol | `backend/src/tests/integrations_agents.integration.test.js` | **Verificado** |
| **T-09** | Recomendaciones de reposición (`AG-03`) y aprobación humana obligatoria en órdenes (`OC-*`) antes de recibir entrada | `backend/src/tests/integrations_agents.integration.test.js`, `backend/src/tests/suppliers_reports.integration.test.js` | **Verificado** |
| **T-10** | Bodega Inteligente IoT: ingesta ESP32 (`X-Device-Key`), calibración HX711, `pending_review`, aprobación/rechazo humano | `backend/src/tests/iot_governance.integration.test.js` | **Verificado** |
| **T-11** | Gobernanza Ley N.° 8968: documentos legales v1.0, consentimientos, solicitud de eliminación con contraseña y anonimización PII + auditoría | `backend/src/tests/iot_governance.integration.test.js` | **Verificado** |
| **T-12** | UI accesible, validaciones, reportes PDF/Excel, componentes reutilizables y flujo de escáner/gobernanza | `src/tests/uiComponents.test.jsx`, `src/tests/validators.test.js`, `src/tests/pdfReport.test.js`, `src/tests/scannerAndGovernance.test.jsx` | **Verificado** |
