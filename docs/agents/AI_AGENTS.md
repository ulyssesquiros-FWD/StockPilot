# Verificación y Arquitectura de los 8 Agentes de IA — StockPilot (`AG-01` a `AG-08`)

> **Auditoría estricta sobre código real (sin modificar código fuente).**  
> Fuentes inspeccionadas:
> - `backend/src/services/agents/agentService.js`
> - `backend/src/services/agents/aiProviderAdapter.js`
> - `backend/src/services/agents/aiSecurityGuard.js`
> - `backend/src/controllers/agentController.js`
> - `backend/src/routes/agentRoutes.js`
> - `frontend/src/services/aiService.js`
> - `frontend/src/hooks/useAI.js`
> - `frontend/src/pages/ai/AIAssistantPage.jsx`, `AIAgentsCenterPage.jsx`, `AIAgentDetailPage.jsx`
> - `frontend/src/components/ui/AIChatWidget.jsx`
> - `frontend/src/pages/home/HomePage.jsx`

---

## 1. Resumen Ejecutivo de Clasificación (IA Real vs. Reglas vs. Cosmética)

| Componente | Clasificación técnica real | ¿Llama a `invokeModel`? | ¿Registra en `AiAgentRun`? | Observación verificada en código |
|---|---|---|---|---|
| **Backend `AG-01`..`AG-08`** (`POST /api/v1/agents/:code/run`) | **Híbrido: IA real (condicionada a entorno) + motor determinista de reglas** | **Sí** (los 8 pasan por `invokeModel()` en `agentService.js:431`) | **Sí** (los 8 crean registro en `models.AiAgentRun.create()` en `agentService.js:446`) | Cuando `AI_ENABLED=true`, `AI_API_KEY` y `AI_MODEL` están configurados y el proveedor responde `HTTP 200` con contenido, ejecutan **IA real** (`origin: "provider"`, `usedExternalLlm: true`). Cuando `AI_ENABLED=false`, faltan variables o el proveedor falla/excede timeout/concurrencia, devuelven **reglas deterministas** (`origin: "rules_engine"`, `usedExternalLlm: false`). |
| **`HomePage.jsx` (`aiDemoConversations`)** (`frontend/src/pages/home/HomePage.jsx:47-63`) | **Cosmética (estática)** | **No** | **No** | Presenta 3 preguntas y respuestas fijas escritas en el componente para demostración visual en la landing pública; no consume API ni BD. |
| **`aiService.generateLocalIntelligence`** (`frontend/src/services/aiService.js:63-80`) | **Reglas locales de respaldo offline** | **No** | **No** | Solo se activa en `useAI.js` si `POST /api/v1/agents/AG-01/run` falla (p. ej. backend caído o sesión inactiva). En operación normal autenticada, `AIChatWidget.jsx` y `AIAssistantPage.jsx` sí llaman al backend real `AG-01`. |

---

## 2. Flujo Único de Ejecución y Controles de Seguridad (`agentService.js`)

Los **8 agentes (`AG-01`..`AG-08`)** comparten exactamente la misma tubería de ejecución en `runAgent(businessId, user, agentCode, prompt)`:

1. **Autenticación y RBAC de ruta** (`agentRoutes.js`): `authenticate`, `aiRateLimiter`, `requirePermission('agents:run')` y validación Zod (`prompt` de 2 a 800 caracteres, opcional).
2. **Autorización específica por agente** (`agentService.js:399`): valida `agent.allowedRoles.includes(user.role)`; de lo contrario devuelve `403`.
3. **Defensa anti-inyección y cuota por empresa** (`aiSecurityGuard.js`):
   - `assertSafeAgentPrompt(rawPrompt)` bloquea patrones de prompt injection (`AI_PROMPT_INJECTION_BLOCKED`).
   - `enforceTenantAiQuota(businessId)` cuenta ejecuciones del día UTC en `ai_agent_runs` contra `AI_DAILY_TENANT_QUOTA` (por defecto `100`/día por empresa; devuelve `429 AI_QUOTA_EXCEEDED`).
4. **Redacción de PII** (`aiProviderAdapter.js:12`): `redactPII()` enmascara posibles API keys (`sk-...`), tokens `Bearer`, correos electrónicos y teléfonos preservando fechas ISO `YYYY-MM-DD`.
5. **Recolección determinista de contexto y respaldo** (`buildDeterministicContextAndFallback()`): consulta únicamente registros del `businessId` autenticado en MySQL y construye `contextData` + `fallbackText`.
6. **Llamada al modelo (`invokeModel`)** (`aiProviderAdapter.js:362`):
   - Envuelve consulta y datos en etiquetas `<untrusted_user_query>` y `<untrusted_tenant_data>` (`wrapUntrustedXml`).
   - Si `AI_ENABLED=true`, `AI_API_KEY` y `AI_MODEL` existen: realiza `POST ${AI_BASE_URL}/chat/completions` con `temperature: 0.2`, límite `AI_MAX_TOKENS`, timeout `AI_TIMEOUT_MS`, deduplicación en vuelo (`inFlightRequests`), concurrencia acotada (`AI_MAX_CONCURRENT`), hasta 1 reintento en HTTP `429/5xx` y bitácora en `ExternalApiLog`.
   - Si `AI_ENABLED=false`, faltan credenciales o hay fallo HTTP/red/timeout: devuelve `fallbackText` con `origin: "rules_engine"` y `status` explícito (`demo_rules_disabled`, `fallback_unconfigured`, `fallback_timeout`, `fallback_auth_error`, etc.).
7. **Sanitización de salida y etiqueta IoT**: `sanitizeAiOutput()` elimina etiquetas peligrosas (`<script>`, `<iframe>`, `javascript:`, etc.) y en `AG-07` el backend antepone forzosamente `> **[simulation]**` si hay eventos simulados (`ensureSimulationTag`).
8. **Persistencia auditable**: crea registro en `models.AiAgentRun` (`ai_agent_runs`) con `business_id`, `user_id`, `agent_code`, `provider`, `model`, `input_summary` (≤400), `output_summary` redactado (≤1200), `status`, `latency_ms` y `tokens_used`.

---

## 3. Matriz Verificada de los 8 Agentes (`AG-01` a `AG-08`)

| Código | Nombre | Roles permitidos (`allowedRoles`) | Entrada (API + contexto MySQL del tenant) | Salida entregada | ¿Llama a `invokeModel`? | ¿Registra en `AiAgentRun`? | Clasificación real |
|---|---|---|---|---|---|---|---|
| **AG-01** | Asistente de inventario | `admin`, `manager`, `operator` | `prompt` (opcional, máx. 800 chars) + hasta 100 productos (`catalogService.listProducts`), alertas activas (`operationsService.listAlerts`) y 15 movimientos recientes (`movementService.listMovements`). | Respuesta contextual en texto (`response` / `output.summary`), lista `recommendations`, `metrics` (`totalProducts`, `outOfStock`, `lowStock`, `activeAlerts`, `recentMovementsCount`), `requiresHumanApproval: false`, metadatos de origen/tokens/latencia. | **Sí** | **Sí** | **IA real** con proveedor activo (`AI_ENABLED=true` + credenciales); **Reglas deterministas** (resumen de conteos SQL) cuando está desactivada o en fallback. |
| **AG-02** | Analista de inventario | `admin`, `manager`, `auditor` | `prompt` + reporte analítico (`operationsService.getAnalyticsReport`: `summary`, `topMovingProducts`, `categoryDistribution`, movimientos). | Análisis de rotación/cobertura en texto, `recommendations`, `metrics` de agregados y valoración CRC, `requiresHumanApproval: false`. | **Sí** | **Sí** | **IA real** con proveedor activo; **Reglas deterministas** (plantilla con sumas y ranking de `topMovingProducts`) en fallback o `AI_ENABLED=false`. |
| **AG-03** | Reposición inteligente | `admin`, `manager`, `purchasing` | `prompt` + hasta 150 productos (`catalogService.listProducts`) y proveedores (`operationsService.listSuppliers`). | Propuesta de reposición priorizada, `proposedItems` (SKU, stock, mínimo, `recommendedQty`, proveedor, `leadTimeDays`, prioridad `Crítica`/`Alta`), `requiresHumanApproval: candidates.length > 0`. Nunca crea ni aprueba órdenes. | **Sí** | **Sí** | **IA real** para redacción/priorización sobre candidatos calculados por regla determinista (`stock <= minimumStock`, `recommendedQty = max(1, ceil(min*2 - stock))`); **Reglas deterministas** si la IA no está activa. |
| **AG-04** | Clasificador de productos | `admin`, `manager`, `operator` | `prompt` (nombre/descripción de artículo) + categorías del tenant (`catalogService.listCategories`). | Ficha sugerida (categoría, código y unidad predeterminada), `metrics.categories`, `requiresHumanApproval: true`. Nunca modifica el catálogo automáticamente. | **Sí** | **Sí** | **IA real** cuando el proveedor está activo; en modo **Reglas deterministas** (`AI_ENABLED=false`/fallback) aplica coincidencia básica de subcadenas (`cable/mouse/laptop/usb`→`TEC`, `taladro/martillo/tornillo`→`FER`, `cafe/agua/alimento`→`ALI`, o `categories[0]`). |
| **AG-05** | Analista de proveedores | `admin`, `purchasing` | `prompt` + directorio de proveedores del tenant (`operationsService.listSuppliers`). | Comparativa ordenada por `onTimeRate` descendente y `leadTimeDays` ascendente, `metrics.suppliers`, `requiresHumanApproval: false`. Solo lectura. | **Sí** | **Sí** | **IA real** con proveedor activo; **Reglas deterministas** (ordenamiento y listado tabular de proveedores) en modo fallback o desactivado. |
| **AG-06** | Detector de anomalías | `admin`, `manager`, `auditor` | `prompt` + últimos 100 movimientos del tenant (`movementService.listMovements`). | Alertas preventivas con evidencia (`adjustmentsCount`, `largeExitsCount`, `totalReviewed`), `requiresHumanApproval: false`. No acusa personas ni corrige saldos. | **Sí** | **Sí** | **IA real** con proveedor activo; en **Reglas deterministas** marca exactamente 2 reglas fijas: movimientos `type === 'ADJUSTMENT'` y salidas `type === 'EXIT' && quantity >= 15`. |
| **AG-07** | Analista de Bodega Inteligente | `admin`, `manager` | `prompt` + dispositivos `IotDevice` del tenant y últimos 10 `DeviceEvent` (filtrando `pending_review`). | Interpretación de eventos IoT con `weightDeltaKg`, `estimatedUnits`, `confidence` y `origin` (`simulation`/`hardware`), prefijo `[simulation]` forzado por backend si existen eventos simulados, `requiresHumanApproval: pending.length > 0`. Nunca actualiza stock. | **Sí** | **Sí** | **IA real** con proveedor activo; **Reglas deterministas** (listado de eventos `pending_review` con variación y confianza) si no hay LLM activo. Nota: `contextData.hardwareStatus` se marca explícitamente como `'pending_physical_hardware'`. |
| **AG-08** | Asistente de gobernanza | `admin`, `manager`, `operator`, `purchasing`, `auditor` | `prompt` + documentos legales activos (`LegalDocumentVersion`), consentimientos del usuario (`ConsentRecord`) y solicitudes de eliminación propias (`AccountDeletionRequest`). | Orientación sobre versiones vigentes, consentimientos y flujo de eliminación Ley N.° 8968, con aviso explícito de que no sustituye asesoría legal ni ejecuta supresiones, `requiresHumanApproval: false`. | **Sí** | **Sí** | **IA real** con proveedor activo; **Reglas deterministas** (plantilla con versiones activas y conteos propios) cuando `AI_ENABLED=false` o en fallback. |

---

## 4. Elementos Cosméticos y de Respaldo Local Identificados en Frontend

Para evitar confundir elementos visuales de demostración con agentes de IA reales, se documentan dos casos encontrados en el frontend:

1. **Demostración conversacional estática en la landing (`frontend/src/pages/home/HomePage.jsx`, líneas 47–63) — COSMÉTICA:**
   - Define el arreglo estático `aiDemoConversations` con 3 pares pregunta/respuesta fijos (por ejemplo, menciones de `"FAR-GEL-1L"`, `"FER-STA-TAPE8"` y `"$16,917.50 USD"`).
   - Su propósito es únicamente ilustrativo para visitantes no autenticados; **no consulta la API `/api/v1/agents`**, **no llama a `invokeModel`** y **no genera registros en `ai_agent_runs`**.
2. **Motor de respaldo offline en el cliente (`frontend/src/services/aiService.js`, líneas 50–80, invocado por `frontend/src/hooks/useAI.js`, líneas 72–78) — REGLAS LOCALES OFFLINE:**
   - Tanto `AIChatWidget.jsx` como `AIAssistantPage.jsx` consumen primero el agente real `AG-01` en backend (`POST /api/v1/agents/AG-01/run`).
   - Únicamente si la petición HTTP falla (sin sesión o servidor inaccesible), `aiService.askAssistant()` cae en `generateLocalIntelligence()`, devolviendo `source: 'local_engine'` con sumas básicas de productos y alertas cargados en el cliente, sin `invokeModel` y sin registro en `AiAgentRun`.

---

## 5. Estado de Verificación de IA Real

- **En código y pruebas automatizadas (`AI_ENABLED=false` en CI):** verificada la tubería completa (RBAC por agente, anti-inyección, cuota diaria, redacción PII, persistencia en `AiAgentRun`, mock de proveedor `invokeModel` y respaldo determinista para los 8 agentes) en `backend/src/tests/qa_ai_agents.integration.test.js`, `ai_agents_provider_mock.integration.test.js`, `qa_deepseek_provider.integration.test.js` y `security_p2_rbac_owasp_ai.integration.test.js`.
- **En vivo contra proveedor externo (`2026-12-06`):** verificada la ejecución real de los 8 agentes (`AG-01`..`AG-08`) y `testProviderConnection()` con `deepseek` (`deepseek-flash`) sobre MySQL `9.3.0` (`stockpilot_test_db`), obteniendo **8/8 `origin: "provider"`** (`usedExternalLlm: true`, `status: "completed"`, `runId=1..8` persistidos en `ai_agent_runs` y `0` fugas a un segundo tenant). Evidencia exacta en [`docs/evidencia/EVIDENCIA_IA_VIVO.md`](../evidencia/EVIDENCIA_IA_VIVO.md) y procedimiento en [`docs/agents/RUNBOOK_IA_REAL.md`](RUNBOOK_IA_REAL.md).

---

## 6. Decisión Arquitectónica sobre RAG (Retrieval-Augmented Generation)

- **Resultado de auditoría documental:** Tras revisar el catálogo completo de documentación en `docs/` (`docs/ANTEPROYECTO.md`, `docs/requirements/TRACEABILITY_MATRIX.md`, `docs/checklist-rubrica.md`, `docs/ia.md`, `docs/qa/AI_AGENTS_VALIDATION.md` y `docs/security/AI_AGENT_SECURITY.md`), **RAG (bases vectoriales / embeddings) NO está exigido en ningún requerimiento funcional (`RF-01`..`RF-34`), no funcional (`RNF-01`..`RNF-18`) ni rubro de rúbrica.**
- **Decisión adoptada:** **No implementar RAG ni infraestructura vectorial adicional.** En su lugar, StockPilot mantiene **inyección de contexto estructurado directo desde MySQL por tenant** (`buildDeterministicContextAndFallback()` en `backend/src/services/agents/agentService.js` y el toolkit de 13 herramientas en `agentToolkit.js`), encapsulado en etiquetas `<untrusted_tenant_data>` con aislamiento estricto por `business_id`.
- **Justificación técnica:** En un sistema transaccional de inventarios, las existencias, mínimos, movimientos Kardex y alertas son datos tabulares exactos que cambian en tiempo real; consultarlos directamente en SQL garantiza cifras exactas sin desfase de indexación vectorial ni riesgo de fuga semántica entre empresas.

---

## 7. Extensión AI Intelligence Experience (`2026-12-07`)

Sobre esta arquitectura de 8 agentes se extendió la experiencia conversacional sin reemplazar las definiciones base:
- **Conversación natural y memoria:** [`conversationalPolicy.js`](../../backend/src/services/agents/conversationalPolicy.js) + tablas `ai_conversations` y `ai_messages` (`POST /api/v1/ai/chat`).
- **Orquestación y toolkit (13 herramientas):** [`agentOrchestrator.js`](../../backend/src/services/agents/agentOrchestrator.js) y [`agentToolkit.js`](../../backend/src/services/agents/agentToolkit.js) con confirmación humana explícita (`POST /api/v1/ai/actions/:actionId/confirm`).
- **Reportes descargables privados (PDF, XLSX, CSV):** [`docs/ai/AI_REPORT_GENERATION.md`](../ai/AI_REPORT_GENERATION.md).
- **Bienvenida inteligente de últimas 72 horas:** [`docs/ai/AI_WELCOME_BRIEFING.md`](../ai/AI_WELCOME_BRIEFING.md).
- **Validación integral:** [`docs/qa/AI_INTELLIGENCE_VALIDATION.md`](../qa/AI_INTELLIGENCE_VALIDATION.md).
