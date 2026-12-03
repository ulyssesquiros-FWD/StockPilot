# Validación de Integraciones Externas (BCCR y Open Food Facts) — StockPilot v1.1

- **Fecha de ejecución:** 2026-11-30
- **Suites automatizadas:** `backend/src/tests/qa_external_integrations.integration.test.js`, `backend/src/tests/integrations_agents.integration.test.js`, `src/tests/currency.test.js`
- **Prueba real en vivo ejecutada:** Open Food Facts API v2 (`https://world.openfoodfacts.org/api/v2/product/:barcode.json`)

---

## 1. Defectos Críticos Corregidos en v1.1

1. **Bug crítico en Open Food Facts (`src/services/externalService.js`):**
   - El backend devolvía `{ found: true, data: normalized }`, mientras el frontend buscaba `res.suggestion`, provocando falsos negativos permanentes en `OpenFoodFactsPage.jsx`.
   - **Solución:** Se alineó `externalService.js` para leer `res.data || res.suggestion`, propagando `quantityText`, `unitWeightKg`, `imageUrl` y `reviewStatus`.
   - Adicionalmente se enriqueció `openFoodFactsService.js` para extraer `quantityText` y `unitWeightKg` cuando los datos vienen disponibles en Open Food Facts.
2. **Bug crítico de falso positivo `isLive` en BCCR (`src/services/currencyService.js` y `src/pages/integrations/BccrExchangePage.jsx`):**
   - `currencyService.js` evaluaba `isLive: bccr?.status !== 'fallback_reference'`, lo que resultaba `true` cuando `status` era `undefined` (aun sin credenciales BCCR).
   - `BccrExchangePage.jsx` leía `data?.status`, `data?.cached` y `data?.fetchedAt` en lugar de `isLive`, `isCached`, `updatedAt` y `warning`.
   - **Solución:** Se alinearon ambos archivos al contrato real del backend y se muestra una advertencia visible cuando no existen credenciales oficiales BCCR para que un valor de referencia **nunca** se presente como tasa oficial en vivo.

---

## 2. Validación de Open Food Facts (Prueba Real en Vivo + Pruebas Controladas)

### 2.1 Prueba Real Ejecutada contra `world.openfoodfacts.org` (2026-11-30)

| Código probado | Latencia real | `found` | Datos normalizados observados | `requiresConfirmation` |
|---|---|---|---|---|
| `3017620422003` | `852 ms` | `true` | `Nutella` · Marca: `Ferrero, Nutella` · Cantidad: `400 g e` (`0.4 kg`) | `true` |
| `737628064502` | `183 ms` | `true` | `Thai peanut noodle kit...` · Marca: `Simply Asia, Thai Kitchen` · Cantidad: `155 g` (`0.155 kg`) | `true` |
| `0000000000000` | `177 ms` | `false` | Mensaje claro habilitando registro manual sin bloquear al usuario | `true` |

### 2.2 Escenarios Controlados Verificados en Suite Automatizada (MySQL `9.3.0`)
- Producto encontrado completo: normalización de nombre, marca, categoría sugerida, descripción, peso unitario e imagen + `requiresConfirmation: true`.
- Producto con campos incompletos: rellena valores seguros (`Sin marca registrada`) sin fallos ni sobrescritura automática.
- Producto inexistente (`status: 0` / HTTP 404): responde `200` con `found: false` y mensaje guía.
- Timeout (`AbortError`) y error de red: responde `200` con `unavailable: true` y registra evento en `external_api_logs` sin devolver `500`.

- **Estado oficial Open Food Facts:** **`Validado`** (conectividad real en vivo y pruebas controladas en verde).

---

## 3. Validación de API BCCR (Indicadores 317 Compra / 318 Venta)

- **Estado de credenciales locales:** `BCCR_EMAIL` y `BCCR_TOKEN` vacías en `backend/.env` -> **no se ejecutó consulta oficial en vivo contra `gee.bccr.fi.cr`**.
- **Escenarios validados con suite automatizada sobre MySQL `9.3.0` (`qa_external_integrations.integration.test.js`):**
  1. Sin credenciales configuradas: devuelve `isLive: false`, `warning` explícito indicando que faltan `BCCR_EMAIL`/`BCCR_TOKEN` y registra `outcome: 'fallback_unconfigured'` en `external_api_logs`.
  2. Respuesta XML válida (simulada en test con estructura `<NUM_VALOR>` para indicadores 317 y 318): parseo exacto (`504.15` / `511.90`), `isLive: true`, `isCached: false`.
  3. Caché TTL (30 minutos): segunda lectura no realiza llamadas `fetch` y marca `isCached: true`.
  4. Timeout (`AbortError`): conserva la última cotización válida en caché con `isLive: false`, `isCached: true` y advertencia.
  5. Error HTTP 500 sin caché previa: responde con referencia marcada (`isLive: false`) y advertencia sin interrumpir el sistema.
  6. Seguridad: credenciales permanecen exclusivamente en backend; cero referencias en el bundle frontend.

- **Estado oficial BCCR:** **`Pendiente de credenciales`** (lógica backend, parseo XML, caché, logs y fallback validados; consulta oficial en vivo pendiente de `BCCR_EMAIL` y `BCCR_TOKEN`).
