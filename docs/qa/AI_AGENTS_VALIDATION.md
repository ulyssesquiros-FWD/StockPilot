# Validación de los 8 Agentes de IA sin API Key de DeepSeek — StockPilot v1.1

- **Fecha de ejecución:** 2026-11-30
- **Configuración activa:** `AI_ENABLED=false`, `AI_PROVIDER=deepseek`, `AI_API_KEY=` (vacía), `AI_MODEL=` (vacío), `AI_TIMEOUT_MS=30000`, `AI_MAX_TOKENS=800`.
- **Estado oficial de conexión DeepSeek:** **`Pendiente de credenciales`** (NO conectado ni validado contra la API externa de DeepSeek por ausencia de API Key; cero llamadas salientes ejecutadas).
- **Suite automatizada:** `backend/src/tests/qa_ai_agents.integration.test.js` (ejecutada contra MySQL `9.3.0`).

---

## 1. Estabilizaciones Aplicadas en v1.1

1. **Bandera explícita `AI_ENABLED=false`:** Agregada en `backend/src/config/env.js`, `backend/.env.example`, `backend/.env` local y `backend/src/services/agents/aiProviderAdapter.js`. Cuando `AI_ENABLED=false`, el adaptador **bloquea cualquier llamada HTTP saliente** incluso si existieran valores residuales en `AI_API_KEY` o `AI_MODEL`.
2. **Diferenciación estricta del origen de respuesta (`origin`):**
   - `rules_engine`: Motor determinista sobre datos reales del tenant en MySQL (`status: 'demo_rules_disabled'` cuando `AI_ENABLED=false`).
   - `provider`: Exclusivamente cuando un proveedor IA configurado responde con éxito.
   - `demo`: Respaldo local en frontend únicamente si el backend no es alcanzable.
3. **Alineación completa de DTOs Frontend ↔ Backend:**
   - Corregido el desfase entre `agentService.js` y `aiService.js` / `AIAgentsCenterPage.jsx` / `AIAgentDetailPage.jsx` para renderizar `response`, `output.summary`, `origin`, `limitation`, `summary`/`objective` y `inputSummary`/`promptExcerpt`.
   - Corregida la invocación en `ProductFormPage.jsx` de `AG-05` -> **`AG-04`** (*Clasificador de productos*) y los prompts de ejemplo intercambiados en `AIAgentDetailPage.jsx`.
4. **Visibilidad honesta en UI:** Tanto `AIAgentsCenterPage.jsx` como `AIAgentDetailPage.jsx` y `IntegrationsCenterPage.jsx` muestran un distintivo claro indicando que el modo generativo DeepSeek está pendiente de configuración y que los resultados provienen del motor de reglas deterministas.

---

## 2. Validación Individual de los 8 Agentes (`AG-01` a `AG-08`)

| Código | Nombre | Roles autorizados | Datos MySQL reales consultados | `origin` verificado | Acción autónoma bloqueada | Estado sin DeepSeek |
|---|---|---|---|---|---|---|
| `AG-01` | Asistente de inventario | `admin`, `manager`, `operator` | Productos, saldos, alertas, movimientos | `rules_engine` | Solo lectura | **Validado (modo reglas)** |
| `AG-02` | Analista de inventario | `admin`, `manager`, `auditor` | Agregados analíticos, rotación, valoración | `rules_engine` | Solo lectura | **Validado (modo reglas)** |
| `AG-03` | Reposición inteligente | `admin`, `manager`, `purchasing` | Stock, mínimos, proveedores, lead time | `rules_engine` | **Verificado:** no crea órdenes automáticamente | **Validado (modo reglas)** |
| `AG-04` | Clasificador de productos | `admin`, `manager`, `operator` | Categorías y unidades del tenant | `rules_engine` | Solo propuesta; requiere confirmación | **Validado (modo reglas)** |
| `AG-05` | Analista de proveedores | `admin`, `purchasing` | Proveedores, plazos y tasa a tiempo | `rules_engine` | Solo lectura; `operator` recibe `403` | **Validado (modo reglas)** |
| `AG-06` | Detector de anomalías | `admin`, `manager`, `auditor` | Ajustes y salidas elevadas en Kardex | `rules_engine` | Solo señalamiento; `purchasing` recibe `403` | **Validado (modo reglas)** |
| `AG-07` | Analista de Bodega Inteligente | `admin`, `manager` | Dispositivos ESP32 y eventos `pending_review` | `rules_engine` | No modifica stock; `operator` recibe `403` | **Validado (modo reglas)** |
| `AG-08` | Asistente de gobernanza | Todos los 5 roles | Políticas vigentes, consentimientos, solicitudes | `rules_engine` | Informativo; no ejecuta supresiones | **Validado (modo reglas)** |

---

## 3. Controles de Seguridad, Privacidad y Activación Futura de DeepSeek

- **Redacción PII verificada:** Se probó enviar un correo electrónico (`prueba@empresa.cr`) y teléfono (`+506 8888-9999`) en el prompt de `AG-01`; en `ai_agent_runs` quedaron persistidos como `[EMAIL_REDACTED]` y `[PHONE_REDACTED]`.
- **Cero llamadas salientes:** Spy sobre `global.fetch` confirmó `0` llamadas durante la ejecución de los 8 agentes con `AI_ENABLED=false`.
- **Activación futura de DeepSeek (cuando se disponga de API Key):**
  1. Configurar en `backend/.env` (nunca en frontend ni Git):
     ```env
     AI_ENABLED=true
     AI_PROVIDER=deepseek
     AI_MODEL=deepseek-chat
     AI_API_KEY=<clave_valida_en_entorno_seguro>
     AI_BASE_URL=https://api.deepseek.com/v1
     AI_TIMEOUT_MS=30000
     AI_MAX_TOKENS=800
     ```
  2. Reiniciar el backend Express y ejecutar prueba de humo verificando `origin: "provider"`, registro de `tokens_used` y `latency_ms` en `ai_agent_runs` y respaldo automático a `rules_engine` ante timeout o error HTTP.
