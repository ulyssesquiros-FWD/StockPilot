# Orquestación de los 8 Agentes Especializados — StockPilot AI

Implementada en [`backend/src/services/agents/agentOrchestrator.js`](../../backend/src/services/agents/agentOrchestrator.js) sobre las definiciones de [`agentService.js`](../../backend/src/services/agents/agentService.js).

## 1. Principio de Selección Selectiva
El orquestador **nunca invoca los 8 agentes en cada pregunta**. Enruta cada consulta únicamente al especialista autorizado (y opcionalmente a 1 agente colaborador cuando aporta valor real) para mantener baja latencia y consumo controlado de tokens:

- **Consultas generales de existencias, categorías o ubicaciones:** `AG-01` (*Asistente de inventario*).
- **Rotación, cobertura y comparación de períodos:** `AG-02` (*Analista de inventario*) + contexto de `AG-01`.
- **Reabastecimiento y compras prioritarias:** `AG-03` (*Reposición inteligente*) + `AG-01`.
- **Clasificación de productos y taxonomía:** `AG-04` (*Clasificador de productos*).
- **Evaluación de proveedores y órdenes históricas:** `AG-05` (*Analista de proveedores*).
- **Ajustes inusuales y anomalías de Kardex:** `AG-06` (*Detector de anomalías*) + `AG-01`.
- **Eventos de peso HX711, QR y Bodega Inteligente:** `AG-07` (*Analista de Bodega Inteligente*).
- **Ley N.° 8968, privacidad, auditoría de IA e integraciones:** `AG-08` (*Asistente de gobernanza*).

## 2. Flujo de Ejecución (`POST /api/v1/ai/chat`)
1. Validación anti-inyección (`assertSafeAgentPrompt`), cuota diaria por tenant (`enforceTenantAiQuota`) y redacción PII (`redactPII`).
2. Carga o creación de `AiConversation` y recuperación de hasta 8 mensajes previos de `AiMessage`.
3. Detección de intención:
   - Propuesta sensible → crea tarjeta de confirmación humana (`pendingAction`).
   - Solicitud de reporte → valida permiso RBAC y ejecuta `reportOrchestrator.generateReport(...)`.
   - Consulta operativa/analítica → ejecuta herramientas autorizadas de `agentToolkit`.
4. Invocación controlada de `invokeModel` (DeepSeek) o respaldo determinista honesto (`origin: 'rules_engine'`) si `AI_ENABLED=false` o hay error transitorio del proveedor.
5. Limpieza de Markdown crudo, guardado de mensajes y registro auditable en `ai_agent_runs` (con `conversation_id`, `tools_used_json`, `prompt_tokens` y `completion_tokens`).

## 3. Observabilidad (`GET /api/v1/ai/metrics`)
Expone métricas reales agregadas por tenant (y acotadas al propio usuario cuando su rol no es `admin`/`manager`/`auditor`): total de ejecuciones, tasa de éxito vs fallback, latencia promedio, consumo de tokens entrada/salida, reportes generados/fallidos y ranking de agentes y herramientas más utilizadas.
