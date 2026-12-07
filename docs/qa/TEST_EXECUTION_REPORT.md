# Reporte de Ejecución de Pruebas — StockPilot (Integración Multi-Proveedor Tipo de Cambio + DeepSeek)

- **Fecha de corrida final:** 2026-12-03
- **Rama verificada:** `feature/exchange-rate-provider-integration` (creada desde `develop`)
- **Base de datos de pruebas automatizadas:** MySQL `9.3.0` (`127.0.0.1:3306`, base aislada `stockpilot_test_db`; `stockpilot_db` verificada intacta con `28` tablas incluyendo `exchange_rates`)

---

## 1. Resumen Ejecutivo de Resultados Reales (2026-12-03)

| Capa / Herramienta | Tipo de prueba | Suites / Pruebas | Resultado | Tiempo |
|---|---|---|---|---|
| **Backend + MySQL 9.3.0 real** (`stockpilot_test_db`) | **Automatizada con mocks externos** (`DB_DIALECT=mysql`, `AI_ENABLED=false`) | **16 / 16 suites · 53 / 53 pruebas** | **PASS** | `46.34 s` |
| **Frontend React + RTL** | **Automatizada con mocks** (`npm test -- --watchAll=false`) | **11 / 11 suites · 75 / 75 pruebas** | **PASS** | `12.45 s` |
| **Linter estático** | `npm run lint` (`oxlint`) | `248` archivos (`0` errores, `65` advertencias heredadas, `0` nuevas) | **PASS** | `215 ms` |
| **Build de producción optimizado** | `npm run build` (`vite build`) | `1,990` módulos · Entry `88.57 kB` (`24.06 kB` gzip) · `0` warnings > 500 kB | **PASS** | `1.48 s` |
| **PaginasWeb en vivo** | **Consulta externa real** (`GET /api` y `/api/02/12/2026`) | `buy: 440.51`, `sell: 445.01`, `date: "2026-12-03"` + persistencia MySQL | **PASS** | `490 ms` |
| **Frankfurter v2 en vivo** | **Consulta externa real** (`GET /v2/rate/USD/CRC`) | `referenceRate: 442.9`, `buy: null`, `sell: null` (`v1` verificado `404` para `CRC`) | **PASS** | `616 ms` |
| **DeepSeek API en vivo (8 agentes)** | **Consulta externa real** (`deepseek-flash`, ejecutada en v1.2) | **8 / 8 `origin: "provider"`** (`4,992` tokens) | **PASS** | `406–676 ms` |
| **Open Food Facts en vivo** | **Consulta externa real** (`world.openfoodfacts.org/api/v2`) | 3 códigos probados (`requiresConfirmation: true`) | **PASS** | `177–852 ms` |

- **Total de pruebas automatizadas aprobadas:** **27 / 27 suites · 128 / 128 pruebas (100 % en verde)**.

---

## 2. Suites Backend Ejecutadas contra MySQL 9.3.0 (16 Suites — Mocks de Red)

1. `qa_exchange_rates_multiprovider.integration.test.js` *(nueva)* — **PASS** (`5.08 s`): 15 coberturas obligatorias (PaginasWeb, conversión de fechas, validación compra/venta, JSON vacío/inválido, timeout, HTTP 4xx/5xx, respaldo MySQL `cached_fallback`, `isStale`, Frankfurter `reference_only` separado de compra/venta, compatibilidad `/bccr`, RBAC y aislamiento multi-tenant, historial sin sobrescritura y deduplicación).
2. `qa_deepseek_provider.integration.test.js` — **PASS**
3. `qa_external_integrations.integration.test.js` — **PASS** (incluye parseo XML escapado `&lt;NUM_VALOR&gt;` del adaptador BCCR legado)
4. `integrations_agents.integration.test.js` — **PASS**
5. `qa_roles_and_multitenant.integration.test.js` — **PASS**
6. `qa_governance_security.integration.test.js` — **PASS**
7. `qa_iot_simulation.integration.test.js` — **PASS**
8. `qa_ai_agents.integration.test.js` — **PASS**
9. `qa_inventory_mysql_transactions.integration.test.js` — **PASS**
10. `auth.integration.test.js` — **PASS**
11. `iot_governance.integration.test.js` — **PASS**
12. `rbac_multitenant.integration.test.js` — **PASS**
13. `suppliers_reports.integration.test.js` — **PASS**
14. `inventory_movements.integration.test.js` — **PASS**
15. `database.test.js` — **PASS**
16. `health.test.js` — **PASS**

---

## 3. Pruebas y Verificaciones Pendientes (Transparencia Obligatoria)

1. **Disponibilidad continua de `PaginasWeb` y `Frankfurter v2`:** La consulta en vivo documentada se realizó el **2026-12-03**; su actualización continua en vivo en fechas posteriores queda como **no verificado** fuera de esa ejecución (las suites automatizadas prueban ambos proveedores mediante mocks aislados).
2. **BCCR WS directo en vivo (`gee.bccr.fi.cr`):** Adaptador conservado (`EXCHANGE_RATE_PROVIDER=bccr`), sin credenciales `BCCR_EMAIL`/`BCCR_TOKEN` configuradas localmente.
3. **Hardware físico Bodega Inteligente (ESP32, HX711, celda de carga, cámara):** Pendiente de recepción física (`origin: "simulation"` validado).
4. **Servidor n8n activo con SMTP e inspección Chrome DevTools local (`DevToolsActivePort`):** Pendientes de entorno.
