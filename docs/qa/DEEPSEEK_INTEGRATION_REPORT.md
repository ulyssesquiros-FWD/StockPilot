# Reporte de Integración Real de DeepSeek — StockPilot v1.2

- **Fecha de validación en vivo:** 2026-12-03
- **Rama de desarrollo:** `feature/deepseek-live-integration` (desde `develop`)
- **Proveedor y modelo validado:** `deepseek` / **`deepseek-flash`**
- **Endpoint oficial utilizado:** `POST https://api.deepseek.com/chat/completions` (`Authorization: Bearer <API_KEY>` exclusivamente desde el backend)
- **Seguridad de credenciales:** La clave `AI_API_KEY` reside únicamente en `backend/.env` local (ignorado por Git). Cero secretos en código, frontend, logs, commits, documentación o GitHub Actions.

---

## 1. Configuración Canónica Implementada

Variables estandarizadas en `backend/src/config/env.js` y `backend/.env.example`:

```env
AI_ENABLED=false          # Activar en true solo cuando exista AI_API_KEY válida en backend/.env local
AI_PROVIDER=deepseek
AI_MODEL=deepseek-flash
AI_API_KEY=
AI_BASE_URL=https://api.deepseek.com
AI_TIMEOUT_MS=30000
AI_MAX_TOKENS=800
AI_MAX_CONCURRENT=3
```

- Cuando `AI_ENABLED=false` o falta `AI_API_KEY`/`AI_MODEL`, StockPilot arranca y opera con normalidad utilizando el motor de reglas deterministas (`origin: "rules_engine"`) sin emitir llamadas HTTP salientes.

---

## 2. Controles de Seguridad, Costos y Resiliencia Implementados

Implementados en `backend/src/services/agents/aiProviderAdapter.js`, `backend/src/middlewares/rateLimiter.js` y `backend/src/routes/agentRoutes.js`:

| Control | Implementación | Comportamiento verificado |
|---|---|---|
| **Rate limiting dedicado IA** | `aiRateLimiter` en `POST /api/v1/agents/:code/run` (`30 req / 15 min`) | Protege consumo ante ráfagas HTTP (`429 AI_RATE_LIMIT`) |
| **Control de concurrencia** | Semáforo `AI_MAX_CONCURRENT` (defecto `3`) | Si se satura, degrada de inmediato a `rules_engine` (`fallback_concurrency_limit`) |
| **Prevención de duplicados en vuelo** | Mapa `inFlightRequests` con hash SHA-256 por `(businessId, model, prompt)` | Dos clics simultáneos idénticos comparten 1 sola llamada a DeepSeek (`deduplicated: true`) |
| **Límites de tokens y timeout** | `AI_MAX_TOKENS` (`800`, rango `[32..2000]`) + `AbortController` (`30000 ms`) | Control estricto de latencia y costo por ejecución |
| **Modo sin pensamiento oculto (`deepseek-flash`)** | Envía `thinking: { type: "disabled" }` para modelos no-reasoner | Evita agotamiento de `max_tokens` en `reasoning_content` (`finish_reason: "length"`), reduciendo consumo y asegurando respuesta en `message.content` |
| **Clasificación HTTP y reintentos acotados** | `401/403` (`PROVIDER_AUTH_ERROR`) y `402` (`PROVIDER_QUOTA_EXCEEDED`): **0 reintentos**; `429`, `5xx`, timeout y red: **máximo 1 reintento** | Cero ciclos infinitos; nunca repite solicitudes costosas ante errores de clave o saldo |
| **Redacción PII y secretos** | `redactPII` limpia `sk-*`, `Bearer *`, correos y teléfonos preservando fechas ISO `YYYY-MM-DD` | Corrige falso positivo detectado en pruebas en vivo sobre `2026-12-03` |
| **Endpoint público seguro de estado** | `GET /api/v1/agents/status` | Expone `aiEnabled`, `generativeConfigured`, `provider`, `model`, `executionMode` sin revelar jamás `AI_API_KEY` |

---

## 3. Evidencia de Prueba Real de Conectividad (2026-12-03)

Se ejecutó una prueba única, corta y no sensible (`"Responde únicamente con: OK StockPilot"`, `maxTokens: 40`) mediante `testProviderConnection()`:

| Campo verificado | Resultado real observado |
|---|---|
| `connected` | **`true`** |
| `origin` | **`"provider"`** |
| `provider` | **`"deepseek"`** |
| `model` / `resolvedModel` | **`"deepseek-flash"`** |
| `status` | **`"completed"`** |
| `latencyMs` | **`714 ms`** |
| `tokensUsed` (`prompt` + `completion`) | **`77`** (`59` + `18`) |
| `attempts` | **`1`** |
| `responsePreview` | **`"OK StockPilot"`** |

---

## 4. Hallazgos Reales Detectados y Corregidos Durante la Integración en Vivo

1. **Agotamiento de tokens por razonamiento interno en `deepseek-flash`:** En la primera corrida con `350` y `800` tokens sin parámetro `thinking`, `deepseek-flash` consumía los tokens en `reasoning_content` dejando `message.content` vacío (`finish_reason: "length"`), activando correctamente `fallback_empty`. Al incorporar `thinking: { type: "disabled" }` conforme a la documentación oficial de DeepSeek y registrar `finish_reason`, **8/8 agentes respondieron en vivo con `origin: "provider"` en 406–676 ms**.
2. **Falso positivo de redacción de teléfonos sobre fechas ISO (`YYYY-MM-DD`):** En la primera respuesta en vivo de `AG-01`, la fecha `2026-12-03` se redactó como `[PHONE_REDACTED]`. Se corrigió el regex de `redactPII` para preservar fechas ISO manteniendo la redacción estricta de teléfonos (`+506 8888-1234`), correos y claves `sk-*`.

---

## 5. Estado Oficial

- **Integración DeepSeek (`deepseek-flash`):** **`Validado en vivo`** (conexión real y 8/8 agentes aprobados, con fallback seguro a `rules_engine` probado ante errores `401`, `402`, `429`, `503`, timeout y concurrencia).
