# Ocho Agentes de Inteligencia Artificial — StockPilot

Todos los agentes residen en `backend/src/services/agents/`, exigen JWT válido, validan rol autorizado y `business_id`, redactan PII (`redactPII`) y registran cada ejecución en `ai_agent_runs`.

| Código | Nombre | Roles autorizados | Regla de protección |
|---|---|---|---|
| `AG-01` | Asistente de inventario | `admin`, `manager`, `operator` | Solo lectura sobre existencias y alertas de la empresa |
| `AG-02` | Analista de inventario | `admin`, `manager`, `auditor` | Interpreta agregados calculados por SQL sin inventar cifras |
| `AG-03` | Reposición inteligente | `admin`, `manager`, `purchasing` | Propone cantidades; **no emite órdenes sin aprobación humana** |
| `AG-04` | Clasificador de productos | `admin`, `manager`, `operator` | Sugiere ficha/categoría; **requiere confirmación antes de guardar** |
| `AG-05` | Analista de proveedores | `admin`, `purchasing` | Compara métricas reales de proveedores; no envía correos automáticamente |
| `AG-06` | Detector de anomalías | `admin`, `manager`, `auditor` | Señala patrones con evidencia; no corrige saldos ni acusa personas |
| `AG-07` | Analista de Bodega Inteligente | `admin`, `manager` | Evalúa eventos IoT; no altera stock ante incertidumbre |
| `AG-08` | Asistente de gobernanza | Todos los roles (propios derechos); `admin`/`auditor` global | Orienta sobre documentos vigentes; no sustituye asesoría legal |

## Proveedor Configurable
Configurado por `AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY`, `AI_BASE_URL`, `AI_TIMEOUT_MS` y `AI_MAX_TOKENS` en `backend/.env`. Ante ausencia de clave o indisponibilidad, opera el motor determinista local dejando constancia en `ai_agent_runs`.
