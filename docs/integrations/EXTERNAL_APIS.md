# Integraciones Externas — StockPilot

Todas las integraciones externas se ejecutan exclusivamente desde el **backend (`backend/src/services/integrations/`)**. El navegador React nunca almacena secretos ni llama directamente a APIs externas.

## 1. Banco Central de Costa Rica (BCCR)
- **Servicio:** `backend/src/services/integrations/bccrService.js`
- **Indicadores consultados:** `317` (Compra USD) y `318` (Venta USD) mediante el servicio oficial `ObtenerIndicadoresEconomicosXML`.
- **Variables de entorno:** `BCCR_EMAIL`, `BCCR_TOKEN`, `BCCR_NOMBRE`, `BCCR_TIMEOUT_MS`.
- **Resiliencia:** `AbortController` con timeout configurable, caché en memoria (30 min) con fecha de consulta, registro en `external_api_logs` (sin credenciales) y advertencia explícita cuando está usando caché o valor referencial sin credenciales.

## 2. Open Food Facts (API v2)
- **Servicio:** `backend/src/services/integrations/openFoodFactsService.js`
- **Endpoint externo:** `GET https://world.openfoodfacts.org/api/v2/product/:barcode.json`
- **Regla de dominio:** Normaliza nombre, marca, categoría sugerida, descripción e imagen y devuelve `requiresConfirmation: true`; el usuario debe confirmar los campos antes de crear o actualizar un producto en MySQL.

## 3. Proveedor de IA (DeepSeek / Configurable)
- **Servicio:** `backend/src/services/agents/aiProviderAdapter.js`
- **Variables de entorno:** `AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY`, `AI_BASE_URL`, `AI_TIMEOUT_MS`, `AI_MAX_TOKENS`.
- **Regla:** Si `AI_API_KEY` o `AI_MODEL` no están definidos o el proveedor falla, opera un motor determinista local sobre datos reales de SQL y registra el estado en `external_api_logs` y `ai_agent_runs`.
