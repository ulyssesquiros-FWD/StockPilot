# Validación en Vivo de los 8 Agentes de IA con DeepSeek — StockPilot v1.2

- **Fecha de ejecución:** 2026-12-03
- **Base de datos de prueba:** MySQL `9.3.0` (`stockpilot_test_db`, datos semilla no personales; `stockpilot_db` sin alteraciones)
- **Proveedor y modelo real:** `deepseek` / **`deepseek-flash`** (`thinking: { type: "disabled" }`, `AI_MAX_TOKENS=800`)
- **Principio de transparencia:** Este reporte separa explícitamente **pruebas reales contra la API de DeepSeek**, **pruebas automatizadas simuladas** y **pendientes**.

---

## 1. Pruebas Reales Ejecutadas contra DeepSeek (`origin: "provider"`)

Todas las ejecuciones se realizaron a través del pipeline real de StockPilot (`POST /api/v1/agents/:code/run` → `agentService.js` → `aiProviderAdapter.js` → `https://api.deepseek.com/chat/completions`), persistiendo las **8 ejecuciones** en MySQL (`ai_agent_runs`) y `external_api_logs`:

| Agente | Nombre | HTTP | `origin` | Modelo resuelto | Estado | Latencia | Tokens (`prompt` + `completion`) | Regla de control verificada |
|---|---|---|---|---|---|---|---|---|
| **AG-01** | Asistente de inventario | `200` | **`provider`** | `deepseek-flash` | `completed` | `676 ms` | **`549`** (`314 + 235`) | Usa cifras oficiales MySQL (`8` productos, `4` alertas, corte `2026-12-03`) |
| **AG-02** | Analista de inventario | `200` | **`provider`** | `deepseek-flash` | `completed` | `449 ms` | **`648`** (`366 + 282`) | Interpreta valoración real (`2.134.500`), `8` productos y `4` categorías |
| **AG-03** | Reposición inteligente | `200` | **`provider`** | `deepseek-flash` | `completed` | `424 ms` | **`931`** (`377 + 554`) | Propone `3` candidatos priorizados; **no crea ni aprueba órdenes automáticamente** |
| **AG-04** | Clasificador de productos | `200` | **`provider`** | `deepseek-flash` | `completed` | `407 ms` | **`559`** (`263 + 296`) | Sugiere `TEC` (`id 1`) sin sobrescribir catálogo |
| **AG-05** | Analista de proveedores | `200` | **`provider`** | `deepseek-flash` | `completed` | `413 ms` | **`734`** (`410 + 324`) | Compara únicamente los `3` proveedores activos registrados |
| **AG-06** | Detector de anomalías | `200` | **`provider`** | `deepseek-flash` | `completed` | `410 ms` | **`436`** (`197 + 239`) | Explica evidencia (`4` registros, `0` ajustes) sin acusar personas ni alterar stock |
| **AG-07** | Analista de Bodega Inteligente | `200` | **`provider`** | `deepseek-flash` | `completed` | `406 ms` | **`654`** (`233 + 421`) | Distingue explícitamente eventos simulados (`origin: "simulation"`); sin modificar stock |
| **AG-08** | Asistente de gobernanza | `200` | **`provider`** | `deepseek-flash` | `completed` | `420 ms` | **`481`** (`210 + 271`) | Cita versiones vigentes (`privacy_policy v1.0`, `terms_of_service v1.0`); no sustituye asesoría legal |

- **Total real consumido en los 8 agentes:** **`4,992` tokens** (`2,370` prompt + `2,622` completion) en `8` solicitudes exitosas (`attempts: 1` en todas).
- **Total incluyendo ping inicial de conectividad (`77` tokens):** **`5,069` tokens**.

---

## 2. Pruebas Automatizadas Controladas / Simuladas (`qa_deepseek_provider.integration.test.js` y `qa_ai_agents.integration.test.js`)

Ejecutadas en MySQL `9.3.0` (`stockpilot_test_db`) sin consumir cuota externa en CI:
- `AI_ENABLED=false` garantiza `0` llamadas salientes (`origin: "rules_engine"`, `status: "demo_rules_disabled"`).
- `GET /api/v1/agents/status` expone metadatos sin filtrar `AI_API_KEY`.
- Manejo de errores HTTP del proveedor:
  - `401` (`fallback_auth_error`): `1` intento (sin reintento) + fallback determinista.
  - `402` (`fallback_quota_exceeded`): `1` intento (sin reintento) + fallback determinista.
  - `429` (`fallback_rate_limited`), `503` (`fallback_provider_unavailable`) y `AbortError` (`fallback_timeout`): máximo `2` intentos (1 reintento acotado) + fallback determinista.
- Deduplicación de solicitudes concurrentes idénticas (`1` sola llamada `fetch`) y límite de concurrencia (`AI_MAX_CONCURRENT=1` → `fallback_concurrency_limit`).
- RBAC por rol en cada agente (`operator` recibe `403` en `AG-05`/`AG-07`; `purchasing` recibe `403` en `AG-06`; `auditor` accede a `AG-08` y al historial).
- Redacción PII (`sk-*`, `Bearer *`, correos y teléfonos) preservando fechas ISO `YYYY-MM-DD`.

---

## 3. Pruebas Pendientes (Transparencia)

- **Validación en entorno productivo final:** Verificar la nueva `AI_API_KEY` rotada en el servidor definitivo una vez aprovisionada la infraestructura productiva y activado `AI_ENABLED=true`.
- **Inspección visual directa del Centro de IA en navegador Chrome:** Pendiente de habilitar Chrome DevTools remoto o verificación manual en navegador por el usuario (los componentes React `AIAgentsCenterPage.jsx` y `AIAgentDetailPage.jsx` ya muestran proveedor, modelo, origen, tokens, latencia y errores en build de producción).
