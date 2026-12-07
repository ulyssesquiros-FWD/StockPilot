# AI Usage & Token Cost Intelligence — StockPilot

## 1. Arquitectura General e Instrumentación Central
Toda invocación externa real a modelos de IA pasa exclusivamente por [`aiProviderAdapter.js`](../../backend/src/services/agents/aiProviderAdapter.js) (`invokeModel` -> `executeProviderRequest`). La contabilización se realiza directamente en ese punto común mediante [`aiUsageService.js`](../../backend/src/services/agents/aiUsageService.js):
- **Cero llamadas omitidas o duplicadas:** cada intento HTTP real recibe un `request_id` UUID único con restricción `UNIQUE` en `ai_usage_logs`. Las respuestas deduplicadas en vuelo, las herramientas internas de toolkit y el motor determinista (`AI_ENABLED=false`) no generan registros de tokens ficticios.
- **Vinculación padre-hijo y reintentos:** [`agentOrchestrator.js`](../../backend/src/services/agents/agentOrchestrator.js), [`agentService.js`](../../backend/src/services/agents/agentService.js) y [`welcomeBriefingService.js`](../../backend/src/services/agents/welcomeBriefingService.js) propagan `parentRequestId`, `conversationId`, `agentId`, `feature` y `executionType` (`direct_agent` vs `orchestrated` vs `system_feature`). Si un intento transitorio (ej. HTTP 503) se reintenta, el intento fallido queda registrado sin costo ficticio y el reintento queda identificado con `is_retry=true`.

## 2. Modelos de Datos y Migración (`202612070002-ai-usage-cost-intelligence`)
- **[`ai_model_pricing`](../../backend/src/models/AiModelPricing.js):** Catálogo versionado configurable por `provider` y `model` (soporta catálogo global `business_id = NULL` y tarifas específicas por empresa), con tarifas por millón de tokens para `input`, `output`, `cached_input` y `reasoning`, moneda (`USD`), rango de vigencia (`effective_from`, `effective_to`), fuente verificada y fecha de verificación.
- **[`ai_usage_logs`](../../backend/src/models/AiUsageLog.js):** Registro contable individual por llamada real con `request_id` único, `parent_request_id`, `conversation_id`, `message_id`, contadores reales (`input_tokens`, `output_tokens`, `cached_input_tokens`, `reasoning_tokens`, `total_tokens`), `usage_source` (`provider_reported` vs `usage_unavailable`), instantánea inmutable de tarifas aplicadas (`pricing_version`, `*_price_snapshot`), costos calculados (`DECIMAL(16,8)`), `pricing_status` (`configured`, `unconfigured`, `not_applicable`) y estado (`completed`, `failed`, `usage_unavailable`). Nunca almacena prompts completos ni llaves API.

## 3. Fórmulas Contables Exactas e Inmutabilidad
Calculadas en [`aiPricingService.js`](../../backend/src/services/agents/aiPricingService.js):
- **Entrada con caché diferenciada** (cuando `cached_input_tokens > 0` y existe tarifa de caché):
  - $\text{Costo entrada sin caché} = \frac{\max(0, \text{input\_tokens} - \text{cached\_input\_tokens})}{1\,000\,000} \times \text{tarifa\_entrada}$
  - $\text{Costo caché entrada} = \frac{\text{cached\_input\_tokens}}{1\,000\,000} \times \text{tarifa\_caché}$
- **Entrada estándar:** $\text{Costo entrada} = \frac{\text{input\_tokens}}{1\,000\,000} \times \text{tarifa\_entrada}$
- **Salida** (y razonamiento si existe tarifa diferenciada): $\text{Costo salida} = \frac{\text{output\_tokens}}{1\,000\,000} \times \text{tarifa\_salida}$
- **Inmutabilidad histórica:** al registrar la llamada se congelan `pricing_id`, `pricing_version` y `*_price_snapshot`. Cambios futuros en `ai_model_pricing` no alteran costos históricos.
- **Modelo sin tarifa / uso no reportado:** nunca asigna `$0` ficticio ni estima tokens; marca `pricing_status = 'unconfigured'` (`"Tarifa no configurada"`) o `usage_source = 'usage_unavailable'`.

## 4. Moneda USD y Equivalencia CRC
- La moneda contable base es **USD**. Cuando hay tipo de cambio disponible en [`exchangeRateService.js`](../../backend/src/services/integrations/exchangeRates/exchangeRateService.js), la interfaz y exportaciones presentan adicionalmente una equivalencia informativa en colones costarricenses (**CRC**) indicando tasa aplicada, fecha y fuente sin alterar el monto USD original, aclarando que es un estimado contable y no sustituye factura oficial del proveedor.

## 5. Seguridad, Aislamiento Multiempresa y Permisos RBAC
- Todos los endpoints filtran estrictamente por `req.tenantId` (`business_id`) derivado del JWT verificado.
- Distinción granular en [`permissions.js`](../../backend/src/constants/permissions.js):
  - `ai_usage:read` (`admin`, `manager`, `auditor`, `purchasing`, `operator`): resumen propio y consumo de sus conversaciones; operadores no ven gastos financieros de otros usuarios ni detalle global.
  - `ai_usage:detail` (`admin`, `manager`, `auditor`): historial completo multiusuario de la empresa, desglose por funcionalidad/agente/modelo, detalle contable y exportación CSV/XLSX (auditada con `VIEW_AI_USAGE_DETAIL` y `EXPORT_AI_USAGE`).
  - `ai_pricing:manage` (solo `admin`): creación y actualización versionada de tarifas en `ai_model_pricing` (auditada con `CREATE_AI_PRICING` y `UPDATE_AI_PRICING`).
- No existen endpoints públicos para editar o borrar registros históricos en `ai_usage_logs`.

## 6. Endpoints REST y Tiempo Real (`/api/v1/ai/*`)
- **Consumo:** `GET /usage/summary`, `GET /usage/stream` (Server-Sent Events con fallback a polling 30s en [`useAiUsageRealtime.js`](../../frontend/src/hooks/useAiUsageRealtime.js) y caché de 30s invalidada en [`aiUsageEvents.js`](../../backend/src/services/agents/aiUsageEvents.js)), `GET /usage/session/:requestId`, `GET /usage/history`, `GET /usage/:id`, `GET /usage/by-feature`, `GET /usage/by-agent`, `GET /usage/by-model`, `GET /usage/timeline`, `GET /usage/export?format=csv|xlsx`.
- **Tarifas:** `GET /pricing`, `POST /pricing`, `PATCH /pricing/:id`.
- **Interfaz 3 Niveles:**
  1. Dashboard ([`WelcomeUsageIndicator.jsx`](../../frontend/src/components/briefing/WelcomeUsageIndicator.jsx)).
  2. Chat ([`ChatUsagePopover.jsx`](../../frontend/src/components/ai/ChatUsagePopover.jsx) en [`AIAssistantPage.jsx`](../../frontend/src/pages/ai/AIAssistantPage.jsx) y [`AIChatWidget.jsx`](../../frontend/src/components/ui/AIChatWidget.jsx)).
  3. Centro de IA «Consumo y costos» ([`AIUsageCostPage.jsx`](../../frontend/src/pages/ai/AIUsageCostPage.jsx) en `/agentes-ia/consumo`).
