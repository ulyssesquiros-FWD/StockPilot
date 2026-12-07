# Reporte de Validación — StockPilot AI Usage & Token Cost Intelligence (`2026-12-07`)

> **Fecha de verificación:** 7 de diciembre de 2026 (`2026-12-07`)  
> **Rama de desarrollo:** `feature/ai-usage-cost-intelligence`  
> **Principio de transparencia:** Se separan explícitamente las pruebas en vivo contra **DeepSeek + MySQL real**, la migración ejecutada sobre **MySQL local** y las suites automatizadas con **mocks HTTP / SQLite / JSDOM**.

---

## 1. Resumen de Ejecuciones Automatizadas

| Verificación | Entorno | Resultado | Conteo exacto |
|---|---|---|---|
| **Backend completo (`npm --prefix backend test`)** | SQLite en memoria + `fetch` mockeado | **PASS** | **`28/28` suites, `131/131` tests** (`144.152 s`) |
| **Suite nueva AI Usage & Cost (`ai_usage_cost_intelligence.integration.test.js`)** | Express + Supertest + Sequelize | **PASS** | **`8/8` bloques, 20 escenarios cubiertos** (`5.817 s`) |
| **Migración MySQL idempotente (`npm --prefix backend run db:migrate`)** | MySQL local (`development`) | **PASS** | `202612070002-ai-usage-cost-intelligence` migrada (`0.092 s`); 2da corrida `"already up to date"` |
| **Frontend completo (`npm run test:frontend`)** | Jest + RTL (`jsdom` + mocks de `aiService`) | **PASS** | **`15/15` suites, `94/94` tests** (`17.156 s`) |
| **Suite UI 3 niveles (`aiUsageCostIntelligence.test.jsx`)** | Jest + RTL + `recharts` | **PASS** | **`4/4` tests** |
| **Linter (`npm run lint`)** | `oxlint` | **PASS** | **`0` errores** |
| **Build de producción (`npm run build`)** | Vite `v8.4.1` | **PASS** | Bundle `dist/` limpio (`1.86 s`) |

---

## 2. Verificación Real en Vivo con DeepSeek + MySQL (`2026-12-07`)

Ejecutada usando la configuración activa de `backend/.env` sin exponer credenciales:
- **Llamada real:** `POST /chat` vía `agentOrchestrator.sendChatMessage` -> `origin: "provider"`, `provider: "deepseek"`, `model: "deepseek-flash"`, latencia `886 ms`.
- **Registro persistido (`ai_usage_logs` id=1, `conversationId=3`):**
  - `usage_source`: `"provider_reported"`
  - `input_tokens`: **`2542`** (`2286` sin caché + `256` `prompt_cache_hit_tokens` reportados por DeepSeek)
  - `output_tokens`: **`234`**
  - `reasoning_tokens`: `null` (no emitido por el modelo; no se inventó)
  - `total_tokens`: **`2776`**
- **Cálculo contable verificado con versión `deepseek-flash-v2026-12-peak`:**
  - `(2,286 / 1,000,000) × $0.300000 = $0.00068580`
  - `(256 / 1,000,000) × $0.006000 = $0.00000154`
  - `(234 / 1,000,000) × $1.200000 = $0.00028080`
  - **Total USD:** **`$0.00096814`** · **Equivalente CRC (`₡445.26`, `2026-12-07`, fuente `paginasweb`):** **`₡0.43`**
- **Consistencia entre endpoints (`getUsageSummary`, `getUsageDetail`, `getSessionUsage`):** todos devolvieron `1` llamada, `2776` tokens y `$0.00096814` USD de forma idéntica.

---

## 3. Matriz de Cumplimiento de las 20 Pruebas Obligatorias

1. Llamada válida registra tokens reales (`provider_reported`, incluyendo caché) — **PASS** (`ai_usage_cost_intelligence.integration.test.js` + vivo).
2. Costo calculado exactamente según tarifa vigente y caché — **PASS** (`ai_usage_cost_intelligence.integration.test.js` + vivo).
3. Llamada sin `usage` marca `usage_unavailable` y no inventa tokens — **PASS**.
4. Modelo sin tarifa muestra `"Tarifa no configurada"` y nunca `$0` — **PASS**.
5. Cambio de tarifa crea nueva versión sin alterar registros históricos — **PASS**.
6. Llamadas múltiples comparten `parent_request_id` y se agregan en `/usage/session/:id` — **PASS**.
7. Reintentos HTTP 503 quedan diferenciados (`is_retry=true`) sin duplicar tokens — **PASS**.
8. Llamadas fallidas no generan costos ficticios (`total_cost=null`) — **PASS**.
9. Resúmenes por día y mes coinciden exactamente con la suma de `ai_usage_logs` — **PASS**.
10. Filtros por fecha, agente, modelo, proveedor y funcionalidad funcionan — **PASS**.
11. Usuario de otra empresa recibe `404` / aislamiento estricto multiempresa — **PASS**.
12. Operador recibe `403` en historial detallado, breakdowns y exportaciones — **PASS**.
13. Usuarios no administradores reciben `403` al crear/editar tarifas — **PASS**.
14. Nivel 1 Dashboard (`WelcomeUsageIndicator`) muestra consumo real y navega al Centro IA — **PASS** (`aiUsageCostIntelligence.test.jsx`).
15. Nivel 2 Chat (`ChatUsagePopover`) muestra desglose exacto de la conversación actual — **PASS** (`aiUsageCostIntelligence.test.jsx`).
16. Nivel 3 Centro de IA (`AIUsageCostPage`) muestra datos reales consistentes — **PASS** (`aiUsageCostIntelligence.test.jsx`).
17. Gráficos y filtros en UI disparan nuevas consultas con filtros actualizados — **PASS** (`aiUsageCostIntelligence.test.jsx`).
18. Exportaciones CSV (`text/csv`) y Excel OOXML (`PK`) coinciden con la consulta filtrada autorizada — **PASS**.
19. UI maneja estados de error honestos, falta de datos y `"Tarifa no configurada"` — **PASS** (`aiUsageCostIntelligence.test.jsx`).
20. Cero errores de lint (`oxlint`), build (`vite build`) y cero regresiones en suites existentes (`28/28` backend, `15/15` frontend) — **PASS**.
