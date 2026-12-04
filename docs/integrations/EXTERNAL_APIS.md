# Integraciones Externas — StockPilot

Todas las integraciones externas se ejecutan exclusivamente desde el **backend (`backend/src/services/integrations/`)**. El navegador React nunca almacena secretos ni llama directamente a APIs externas.

## 1. Tipo de Cambio USD/CRC (Multi-proveedor y BCCR)
- **Servicios:** `backend/src/services/integrations/exchangeRates/` (`PaginasWebProvider.js`, `FrankfurterProvider.js`, `BccrProvider.js`, `exchangeRateCache.js`, `exchangeRateService.js`) y compatibilidad en `bccrService.js`.
- **Comportamiento honesto:** `GET /api/v1/integrations/status` expone el estado real de cada integración (`usableForCommercialValuation`, `configured`, `disabled_missing_secret` para `N8N` sin secreto, `disabled_demo_rules` para `AI_ENABLED=false`). Los workflows n8n (`n8n/WF-02-resumen-tipo-cambio-bccr.json`) distinguen tasas comerciales (`compra`/`venta`) de respaldos únicamente referenciales (`reference_only`).

## 2. Open Food Facts (API v2)
- **Servicio:** `backend/src/services/integrations/openFoodFactsService.js`
- **Endpoint externo:** `GET https://world.openfoodfacts.org/api/v2/product/:barcode.json`
- **Regla de dominio:** Normaliza nombre, marca, categoría sugerida, descripción e imagen (validando esquema seguro) y devuelve `requiresConfirmation: true`.

## 3. Proveedor de IA (DeepSeek / Configurable) y Seguridad
- **Servicios:** `backend/src/services/agents/aiProviderAdapter.js` y `aiSecurityGuard.js`.
- **Variables de entorno:** `AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY`, `AI_BASE_URL`, `AI_TIMEOUT_MS`, `AI_MAX_TOKENS`, `AI_DAILY_TENANT_QUOTA`.
- **Reglas:** Bloqueo anti-inyección (`400`), aislamiento `<untrusted_*>`, cuota diaria por empresa (`429`), redacción PII y fallback determinista sobre datos SQL reales cuando `AI_ENABLED=false` o el proveedor no está disponible.

## 4. Webhook n8n (`/api/v1/integrations/n8n-log`)
- Opera en modo **fail-closed** (`503 N8N_WEBHOOK_DISABLED` sin `N8N_WEBHOOK_SECRET` ≥ 16 caracteres), exige autenticación por secreto con comparación constante (`timingSafeEqual`), HMAC opcional, validación Zod y tabla anti-replay `n8n_webhook_events` (`409`).
