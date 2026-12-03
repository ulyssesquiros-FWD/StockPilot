# Estado Real de Integraciones y Servicios Externos — StockPilot v1.2.0

**Fecha de evaluación:** 2026-12-03  
**Base auditada:** `origin/main` (`78930f1`) / rama `audit/pre-production-v1.2.0`  
**Alcance:** Dominio **G. Integraciones** — arquitectura, fallbacks, caché, auditoría `external_api_logs`, continuidad operativa y separación explícita entre integrado en vivo, simulado y pendiente de infraestructura/credenciales.

---

## 1. Clasificación General por Integración

| Integración / Servicio | Clasificación Oficial | Estado Real al 2026-12-03 | Limitaciones / Riesgos Abiertos |
|---|---|---|---|
| **PaginasWeb Tipo de Cambio CR** (`tipodecambio.paginasweb.cr/api`) | **Integrado y Verificado en código + BD (Pendiente verificación post-2026-12-04)** | Proveedor activo por defecto (`EXCHANGE_RATE_PROVIDER=paginasweb`); persistencia append-only en MySQL (`exchange_rates`), caché TTL (`60m`), deduplicación en vuelo, reintentos y bitácora en `external_api_logs`. | **Continuidad posterior al 2026-12-04 sin verificar aún** (auditoría realizada el 2026-12-03). Si BCCR interrumpe el origen el 4 de diciembre de 2026, dependerá del respaldo histórico en MySQL y/o Frankfurter referencial (`INT-01`). |
| **Frankfurter v2** (`api.frankfurter.dev/v2`) | **Integrado (Referencia Secundaria Únicamente)** | Resuelve `USD/CRC` (actualiza hosts bare `.app` o `/v1` a `/v2` porque `/v1` solo cubre 31 divisas ECB). **Invariante verificada:** nunca rellena `buy` ni `sell` (`status: 'reference_only'`). | No entrega tasas oficiales de compra/venta de Costa Rica (`INT-02`). |
| **BCCR WS Legado** (`bccrService.js` + `BccrProvider.js`) | **Integrado Parcialmente (Pendiente de credenciales)** | Adaptador preservado cuando `EXCHANGE_RATE_PROVIDER=bccr`; parseo XML 317/318, caché y fallback validados por pruebas automatizadas. | `BCCR_EMAIL`/`BCCR_TOKEN` no configurados en `.env` local; sujeto a cambios de conexión BCCR desde el 2026-12-04. |
| **Open Food Facts API v2** (`openFoodFactsService.js`) | **Integrado y Verificado** | Proxy backend seguro, normalización descriptiva y flujo UI `OpenFoodFactsPage.jsx` con confirmación humana obligatoria (`requiresConfirmation: true`). | Depende de disponibilidad externa de `world.openfoodfacts.org`; no probado en vivo nuevamente en esta sesión para evitar tráfico externo innecesario (cubierto por `qa_external_integrations`). |
| **DeepSeek IA (`AG-01`..`AG-08`)** | **Integrado (Validado en v1.2.0; verificado con `AI_ENABLED=false` en esta auditoría)** | Adaptador `aiProviderAdapter.js` + 8 agentes RBAC + redacción PII + semáforo `AI_MAX_CONCURRENT` + degradación determinista a `rules_engine` verificados (`16/16` suites PASS). | En esta auditoría **no se ejecutaron consultas de pago** al API externo (`AI_ENABLED=false`); producción requiere rotación de API Key, cuota por empresa (`AI-01`) y activar `AI_ENABLED=true` solo tras control de costos. |
| **Workflows n8n (`WF-01`, `WF-02`, `WF-03`)** | **Parcial / Pendiente de servidor n8n y SMTP** | 3 flujos JSON versionados en `n8n/` con `retryOnFail` y callback `/api/v1/integrations/n8n-log`. | No hay instancia n8n ni servidor SMTP desplegados; `/n8n-log` queda sin autenticación si falta `N8N_WEBHOOK_SECRET` (**`SEC-01 CRÍTICO`**); webhooks entrantes de n8n sin auth (`SEC-13`); `WF-02` falla ante respuesta `reference_only` (`INT-03`). |
| **IoT Bodega Inteligente (ESP32 + HX711)** | **Simulado en Software / Pendiente de Hardware Físico** | Simulador en app + ingestión autenticada (`X-Device-Key` HMAC) + revisión humana (`pending_review` -> Kardex) validados en pruebas MySQL. | Hardware físico no conectado; sketch `.ino` carece de TLS verificable, persistencia tras fallo HTTP y `eventKey` no volátil (`IOT-02`); aprobación UI/backend divide transacción (`IOT-01`). |
| **Correo Transaccional (SMTP)** | **No Implementado / Ausente** | No existe módulo mailer en `backend/src/services/`. | Recuperación de contraseña (`authService.requestPasswordReset`) inoperante en `NODE_ENV=production` (`SEC-06`), notificaciones n8n sin servidor SMTP. |

---

## 2. Revisión Técnica del Subsistema Multi-Proveedor de Tipo de Cambio (`exchangeRates/*`)

Archivo principal inspeccionado: `backend/src/services/integrations/exchangeRates/exchangeRateService.js` y módulos auxiliares (`PaginasWebProvider.js`, `FrankfurterProvider.js`, `BccrProvider.js`, `exchangeRateCache.js`, `exchangeRateValidator.js`, `exchangeRateNormalizer.js`, `httpClient.js`).

### Aspectos Sólidos Verificados
1. **Cascada explícita y segura (`Escenarios A → B → C → D`):**
   - **A:** Consulta `PaginasWebProvider` con `AbortController`, timeout (`8000 ms`) y reintento acotado (`5xx`/timeout únicamente; 0 reintentos en `4xx`/JSON inválido/respuesta vacía), validando rangos plausibles CRC (`50..5000`), `sell >= buy`, y saneando textos ante HTML (`sanitizeText`).
   - **B:** Si falla el proveedor principal, recupera el último registro válido `buy/sell` del tenant en MySQL (`getLatestStoredBuySell`), marcando `isLive: false`, `isStale: true`, `isCached: true`, `status: 'cached_fallback'`.
   - **C:** Solo si no hay respaldo local en MySQL y `EXCHANGE_RATE_ALLOW_REFERENCE_RATE !== false`, consulta Frankfurter v2 y normaliza garantizando `buy: null, sell: null, referenceRate, status: 'reference_only'`.
   - **D:** Respuesta controlada no bloqueante (`status: 'unavailable'`) si todo falla.
2. **Aislamiento multi-tenant y deduplicación:**
   - Caché en memoria con clave `businessId:provider` y consultas MySQL filtradas por `buildTenantWhere(businessId)`.
   - Deduplicación de peticiones simultáneas vía `inFlightRequests` (`current:...` e `historical:...`).
   - Consultas históricas (`/historical` o `?date=`) no sobrescriben caché en memoria actual y registran trazabilidad separada.
3. **Suite de integración completa (`qa_exchange_rates_multiprovider.integration.test.js`):** Aprobada sobre MySQL 9.3.0 real (`stockpilot_test_db`) en esta auditoría.

---

## 3. Hallazgos de Integraciones (`INT-01` a `INT-05`)

### `INT-01` · Dependencia externa de tercera parte (`paginasweb.cr`) sin verificación operativa post-2026-12-04
- **Identificador:** `INT-01`
- **Severidad:** **`ALTO`**
- **Evidencia:**
  - `backend/src/services/integrations/exchangeRates/providers/PaginasWebProvider.js` (L4): apunta a `https://tipodecambio.paginasweb.cr/api` (servicio no oficial que replica datos del BCCR).
  - `backend/src/services/integrations/exchangeRates/exchangeRateService.js` (L492): advierte explícitamente `"continuidad posterior al 2026-12-04 sujeta a verificación operativa"`.
  - A la fecha de esta auditoría (**2026-12-03**), los cambios de conexión anunciados por el BCCR a partir del **4 de diciembre de 2026** aún no entran en vigencia.
- **Archivo(s) afectado(s):** `backend/src/services/integrations/exchangeRates/providers/PaginasWebProvider.js`, `exchangeRateService.js` (L492).
- **Riesgo:** Si `tipodecambio.paginasweb.cr` queda desactualizada o interrumpida tras el 2026-12-04, el sistema operará indefinidamente con último valor almacenado stale (`cached_fallback`) o tasa referencial sin compra/venta oficial (`reference_only`), afectando cotizaciones y valoración contable USD/CRC.
- **Recomendación:** Ejecutar verificación automática diaria a partir del 2026-12-04 comprobando `isStale === false` y fecha vigente de Costa Rica; contar con credenciales oficiales `bccr` vigentes o segundo espejo oficial de compra/venta como contingencia y mostrar alerta administrativa en UI si `isStale` persiste > 24 h hábiles.
- **Estado:** `Pendiente de verificación operativa post-2026-12-04`

### `INT-02` · Ausencia de cliente SMTP / envío transaccional real para recuperación y alertas
- **Identificador:** `INT-02`
- **Severidad:** **`ALTO`**
- **Evidencia:** No existe servicio de correo en `backend/src/services/`; `authService.js` no envía emails en `requestPasswordReset`, y los nodos `emailSend` de `n8n/WF-01..WF-03` dependen de variables/servidor SMTP externo aún no aprovisionado ni validado.
- **Archivo(s) afectado(s):** `backend/src/services/authService.js`, `n8n/WF-01-alerta-stock-critico.json`, `n8n/WF-02-resumen-tipo-cambio-bccr.json`, `n8n/WF-03-solicitud-eliminacion-cuenta.json`.
- **Riesgo:** Funcionalidad incompleta en producción tanto para restablecimiento de cuentas como para notificaciones críticas por correo.
- **Recomendación:** Aprovisionar proveedor SMTP/API transaccional real con SPF/DKIM/DMARC e integrar envío en backend para recuperación de contraseñas y pruebas end-to-end en staging.
- **Estado:** `Abierto`

### `INT-03` · Incompatibilidad parcial de `WF-02` ante fallback `reference_only` + ausencia de disparo automático `WF-03`
- **Identificador:** `INT-03`
- **Severidad:** **`MEDIO`**
- **Evidencia:**
  - `n8n/WF-02-resumen-tipo-cambio-bccr.json` (L49): valida estrictamente `buy > 0 && sell > 0` (`res?.buyRate`). Si PaginasWeb y MySQL fallan y el backend retorna Frankfurter (`buy: null, sell: null, referenceRate: ...`, `status: 'reference_only'`), `WF-02` marca `valid: false` y emite error en lugar de enviar resumen de contingencia aclarando tasa referencial. Además su cron `0 7 * * *` depende de la zona horaria del servidor n8n.
  - `n8n/WF-03-solicitud-eliminacion-cuenta.json` (L5–62) expone webhook `stockpilot-account-deletion`, pero `governanceService.js` nunca invoca dicho webhook al crearse una solicitud (`requestAccountDeletion`), dependiendo de ejecución manual o disparador externo.
  - Relacionado con **`SEC-01` (`CRÍTICO`)**: los 3 flujos llaman a `/api/v1/integrations/n8n-log` con `x-n8n-secret`.
- **Archivo(s) afectado(s):** `n8n/WF-02-resumen-tipo-cambio-bccr.json`, `n8n/WF-03-solicitud-eliminacion-cuenta.json`, `backend/src/services/governanceService.js`.
- **Riesgo:** Falsos negativos diarios en resumen de tipo de cambio durante degradaciones y flujos n8n desacoplados que requieren operación manual.
- **Recomendación:** Actualizar `WF-02` para manejar explícitamente `status === 'reference_only'` y zona horaria `America/Costa_Rica`, asegurar endpoints y JWT de servicio en n8n, e integrar dispatch opcional asíncrono con timeout corto hacia `N8N_WEBHOOK_*` desde backend cuando esté configurado.
- **Estado:** `Abierto`

### `INT-04` · Documentación `docs/integrations/EXTERNAL_APIS.md` desactualizada respecto a v1.2.0
- **Identificador:** `INT-04`
- **Severidad:** **`BAJO`**
- **Evidencia:** `docs/integrations/EXTERNAL_APIS.md` (líneas 1–19) sigue describiendo exclusivamente el servicio legado `bccrService.js` (`BCCR_EMAIL`, `BCCR_TOKEN`, caché de 30 min) sin documentar `exchangeRates/*`, PaginasWeb (`EXCHANGE_RATE_PROVIDER`), Frankfurter v2, tabla `exchange_rates` ni caché de 60 min implementados en PR #10.
- **Archivo(s) afectado(s):** `docs/integrations/EXTERNAL_APIS.md`.
- **Riesgo:** Confusión del equipo de operaciones o DevOps al configurar variables de entorno en servidores nuevos.
- **Recomendación:** Actualizar `docs/integrations/EXTERNAL_APIS.md` reflejando la arquitectura multi-proveedor vigente y sus variables de entorno.
- **Estado:** `Abierto`

### `INT-05` · `external_api_logs` sin política de retención / archivado
- **Identificador:** `INT-05`
- **Severidad:** **`BAJO`**
- **Evidencia:** Tanto llamadas de tipo de cambio (`PaginasWeb`, `MySQLCache`, `Frankfurter`) como Open Food Facts, IA y `/n8n-log` insertan registros append-only en `external_api_logs` y `exchange_rates` sin mecanismo de depuración/retención programada.
- **Archivo(s) afectado(s):** `backend/src/services/integrations/exchangeRates/exchangeRateService.js`, `exchangeRateCache.js`.
- **Riesgo:** Crecimiento ilimitado de tablas de log en MySQL a mediano plazo en producción con consultas frecuentes.
- **Recomendación:** Definir política de retención/purga periódica (ej. conservar 90 días en `external_api_logs`) e índices/particionado según volumen esperado.
- **Estado:** `Abierto`
