# Evidencia de Validación en Vivo — Agentes de IA (`AG-01` a `AG-08`)

> **Ejecución real verificada:** `2026-12-06` (`2026-12-07T01:56:00Z`) sobre MySQL `9.3.0` (`stockpilot_test_db`) con credenciales configuradas en `backend/.env` local (`AI_ENABLED=true`, `AI_PROVIDER=deepseek`, sin exponer valores secretos).  
> **Prueba previa de conectividad (`testProviderConnection`):** `connected: true`, `origin: "provider"`, `provider: "deepseek"`, `model: "deepseek-flash"`, `status: "completed"`, `latencyMs: 659`, `tokensUsed: 38` (`34` prompt / `4` completion), `responsePreview: "OK StockPilot"`.  
> **Aislamiento multiempresa verificado en vivo:** Tenant 1 registró `8` ejecuciones en `ai_agent_runs`; Tenant 2 aislado consultó `listAgentRuns()` y obtuvo `0` registros cruzados.  
> **Guía de referencia:** [`docs/agents/RUNBOOK_IA_REAL.md`](../agents/RUNBOOK_IA_REAL.md).

| Agente | Fecha | Proveedor | Modelo | `origin` devuelto | Registro en `AiAgentRun` | Latencia | Observaciones | Estado |
|---|---|---|---|---|---|---|---|---|
| `AG-01` — Asistente de inventario | 2026-12-06 | `deepseek` | `deepseek-flash` | `provider` | `runId=1` (`business_id` verificado) | `403 ms` | `usedExternalLlm: true`, `status: completed`, `698` tokens (`379` prompt / `319` completion) | **VALIDADO EN VIVO** |
| `AG-02` — Analista de inventario | 2026-12-06 | `deepseek` | `deepseek-flash` | `provider` | `runId=2` (`business_id` verificado) | `424 ms` | `usedExternalLlm: true`, `status: completed`, `1135` tokens (`431` prompt / `704` completion) | **VALIDADO EN VIVO** |
| `AG-03` — Reposición inteligente | 2026-12-06 | `deepseek` | `deepseek-flash` | `provider` | `runId=3` (`business_id` verificado) | `402 ms` | `usedExternalLlm: true`, `status: completed`, `881` tokens (`443` prompt / `438` completion) | **VALIDADO EN VIVO** |
| `AG-04` — Clasificador de productos | 2026-12-06 | `deepseek` | `deepseek-flash` | `provider` | `runId=4` (`business_id` verificado) | `411 ms` | `usedExternalLlm: true`, `status: completed`, `561` tokens (`326` prompt / `235` completion) | **VALIDADO EN VIVO** |
| `AG-05` — Analista de proveedores | 2026-12-06 | `deepseek` | `deepseek-flash` | `provider` | `runId=5` (`business_id` verificado) | `396 ms` | `usedExternalLlm: true`, `status: completed`, `799` tokens (`475` prompt / `324` completion) | **VALIDADO EN VIVO** |
| `AG-06` — Detector de anomalías | 2026-12-06 | `deepseek` | `deepseek-flash` | `provider` | `runId=6` (`business_id` verificado) | `424 ms` | `usedExternalLlm: true`, `status: completed`, `585` tokens (`259` prompt / `326` completion) | **VALIDADO EN VIVO** |
| `AG-07` — Analista de Bodega Inteligente | 2026-12-06 | `deepseek` | `deepseek-flash` | `provider` | `runId=7` (`business_id` verificado) | `427 ms` | `usedExternalLlm: true`, `status: completed`, `772` tokens (`301` prompt / `471` completion) | **VALIDADO EN VIVO** |
| `AG-08` — Asistente de gobernanza | 2026-12-06 | `deepseek` | `deepseek-flash` | `provider` | `runId=8` (`business_id` verificado) | `405 ms` | `usedExternalLlm: true`, `status: completed`, `729` tokens (`275` prompt / `454` completion) | **VALIDADO EN VIVO** |
