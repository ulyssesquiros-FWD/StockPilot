# Validación de Integraciones Externas (Tipo de Cambio Multi-Proveedor y Open Food Facts) — StockPilot v1.2+

- **Fecha de última ejecución:** 2026-12-03
- **Suites automatizadas (con mocks aislados):**
  - `backend/src/tests/qa_exchange_rates_multiprovider.integration.test.js`
  - `backend/src/tests/qa_external_integrations.integration.test.js`
  - `backend/src/tests/integrations_agents.integration.test.js`
  - `src/tests/currency.test.js`
- **Consultas reales verificadas en vivo (2026-12-03):**
  - `PaginasWeb` (`https://tipodecambio.paginasweb.cr/api` y `/api/02/12/2026`)
  - `Frankfurter v2` (`https://api.frankfurter.dev/v2/rate/USD/CRC` y `?date=2026-12-02`)
  - `Open Food Facts API v2` (`https://world.openfoodfacts.org/api/v2/product/:barcode.json`)

---

## 1. Clasificación y Gobernanza de Fuentes de Tipo de Cambio USD/CRC

StockPilot distingue explícitamente cuatro tipos de datos cambiarios y **prohíbe mezclarlos**:

1. **Fuente oficial nacional (`source: "bccr"`):** Cotización directa de compra (`317`) y venta (`318`) publicada por el Banco Central de Costa Rica (`gee.bccr.fi.cr`). Requiere suscripción (`BCCR_EMAIL`, `BCCR_TOKEN`) y su disponibilidad en vivo depende del servicio externo (`no verificado` sin credenciales configuradas). El adaptador `bccrService.js` / `BccrProvider.js` se conserva intacto (`EXCHANGE_RATE_PROVIDER=bccr`).
2. **API externa que replica datos (`source: "paginasweb"`):** Servicio `https://tipodecambio.paginasweb.cr/api` (subproducto de Ruta Corta que replica compra y venta del BCCR sin requerir API Key). **No es una fuente oficial nacional independiente.**
   - **Advertencia de frescura:** Las consultas en vivo documentadas se ejecutaron el **2026-12-03**; la continuidad en tiempo real posterior queda como **no verificado** hasta nueva prueba operativa. StockPilot detecta automáticamente fechas estancadas y marca `isStale: true` con advertencia visible.
3. **Tasa referencial internacional (`source: "frankfurter"`, `status: "reference_only"`):** Obtenida desde `https://api.frankfurter.dev/v2/rate/USD/CRC` cuando la fuente principal falla y no existe respaldo local en MySQL.
   - **Limitación técnica verificada:** `api.frankfurter.app` y `/v1` solo cubren 31 monedas del BCE y devuelven **`404 not found`** para `CRC`; por ello se emplea `https://api.frankfurter.dev/v2` (219 divisas).
   - **Regla estricta:** Entrega únicamente `referenceRate` (`buy: null`, `sell: null`, `isLive: false`). Nunca completa ni sustituye compra o venta.
4. **Último dato almacenado localmente (`status: "cached_fallback"`):** Recuperado desde la tabla `exchange_rates` en MySQL (aislado por `business_id`) cuando el proveedor principal no responde. Siempre se marca `isLive: false` e `isStale: true` mostrando su fecha real.

---

## 2. Evidencia de Consultas Reales de Tipo de Cambio (2026-12-03)

| Proveedor / Endpoint real | HTTP | Resultado observado | Persistencia / Invariantes |
|---|---|---|---|
| `GET https://tipodecambio.paginasweb.cr/api` | `200` | `buy: 440.51`, `sell: 445.01`, `date: "2026-12-03"`, `isLive: true`, `isStale: false` | Guardado en `exchange_rates` (`id` incremental) + `external_api_logs` |
| `GET https://tipodecambio.paginasweb.cr/api/02/12/2026` | `200` | `buy: 439.39`, `sell: 445.39`, `date: "2026-12-01"` | Guardado sin sobrescribir `id` previos ni contaminar caché actual |
| `GET https://api.frankfurter.app/latest?from=USD&to=CRC` | `404` | `{"message":"not found"}` (v1 no soporta `CRC`) | Documentado y redirigido en `FrankfurterProvider` a v2 |
| `GET https://api.frankfurter.dev/v2/rate/USD/CRC` | `200` | `referenceRate: 442.9`, `date: "2026-12-03"`, `buy: null`, `sell: null` | Separado estrictamente de compra/venta |

---

## 3. Escenarios Controlados Verificados con Mocks sobre MySQL 9.3.0

1. Normalización de fechas `dd/mm/yyyy` → `YYYY-MM-DD` y rechazo de fechas inválidas (`32/13/2026` → `null` / `400`).
2. Validación estricta de compra/venta (`50 <= tasa <= 5000`, `venta >= compra`) y sanitización contra inyección HTML (`<script>`).
3. Manejo de JSON vacío/inválido y HTTP `4xx` (0 reintentos) vs HTTP `5xx` y timeout `AbortError` (reintento acotado).
4. Escenarios A (éxito en vivo), B (respaldo MySQL `cached_fallback` con `isLive=false, isStale=true`), C (`Frankfurter` `reference_only` con `buy=null, sell=null`) y D (`unavailable` controlado sin bloquear StockPilot).
5. Deduplicación de solicitudes concurrentes idénticas, RBAC (`operator` / `auditor`) y aislamiento estricto multiempresa (`business_id`).
6. Compatibilidad total con rutas legadas (`GET /api/v1/integrations/bccr`, `POST /api/v1/integrations/bccr/refresh`) y adaptador BCCR XML (`&lt;NUM_VALOR&gt;`).

---

## 4. Validación de Open Food Facts (Verificada en Vivo + Mocks)

- Consulta real verificada contra `world.openfoodfacts.org/api/v2` (`3017620422003`, `737628064502`, `0000000000000`) con `requiresConfirmation: true`.
- Estado oficial Open Food Facts: **`Validado`**.

---

## 5. Revalidación en Vivo de Tipo de Cambio USD/CRC (2026-12-06)

- **Entorno:** MySQL `9.3.0` (`stockpilot_test_db`), consulta directa mediante `exchangeRateService.getCurrentRates({ forceRefresh: true })` y `FrankfurterProvider.fetchReference()`.

| Proveedor / Endpoint real | HTTP | Resultado observado (2026-12-06) | Observación técnica |
|---|---|---|---|
| `GET https://tipodecambio.paginasweb.cr/api` | `200` | `buy: 438.12`, `sell: 445.26`, `referenceDate: "2026-12-06"`, `isLive: true`, `isStale: false` | `source: "paginasweb"`, `status: "success"`, persistido en `exchange_rates` + `external_api_logs` |
| `GET https://api.frankfurter.dev/v2/rate/USD/CRC` | `200` | `referenceRate: 443.72`, `date: "2026-12-06"`, `buy: null`, `sell: null`, `durationMs: 342` | `source: "frankfurter"`, estrictamente separado de compra/venta comercial |
| BCCR WS (`gee.bccr.fi.cr`) | No ejecutado | No ejecutado por ausencia de `BCCR_EMAIL` y `BCCR_TOKEN` en entorno | Adaptador legado preservado y cubierto por mocks |
