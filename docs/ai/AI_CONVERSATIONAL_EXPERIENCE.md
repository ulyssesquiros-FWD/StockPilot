# Experiencia Conversacional Natural — StockPilot AI

## 1. Propósito y Principio de Diseño
El asistente empresarial de StockPilot prioriza respuestas en español natural, claras, breves y contextualizadas, evitando formatos técnicos rígidos (encabezados Markdown `##`/`###`, asteriscos `**`, tablas ASCII o volcados JSON) salvo cuando el usuario solicita explícitamente un formato técnico, SQL o código.

## 2. Política Conversacional (`conversationalPolicy.js`)
Implementada en [`backend/src/services/agents/conversationalPolicy.js`](../../backend/src/services/agents/conversationalPolicy.js):
- **`CONVERSATIONAL_SYSTEM_RULES`**: instruye al modelo (DeepSeek) a responder en párrafos cortos, sin muletillas robóticas (*"Como modelo de lenguaje..."*, *"Como inteligencia artificial..."*), sin simular emociones y distinguiendo explícitamente origen de datos (`MySQL`, proveedor externo, caché o motor determinista).
- **`userRequestedTechnicalFormat(prompt)`**: detecta peticiones explícitas de Markdown, SQL, JSON, XML o código antes de suprimir formato.
- **`stripRawMarkdown(text)`**: elimina encabezados `#{1,6}`, marcadores `**`/`__`, delimitadores de bloques de código y etiquetas `<untrusted_*>` en conversación estándar.
- **`buildNaturalGreeting(fullName, 'America/Costa_Rica')`**: construye saludos contextuales (*Buenos días / Buenas tardes / Buenas noches*) según la hora local oficial en Costa Rica.

## 3. Memoria Contextual Multi-Turno
- Persistida en [`ai_conversations`](../../backend/src/models/AiConversation.js) y [`ai_messages`](../../backend/src/models/AiMessage.js), aislada estrictamente por `(business_id, user_id)`.
- [`aiProviderAdapter.js`](../../backend/src/services/agents/aiProviderAdapter.js) incorpora los últimos **8 turnos** de la conversación tras aplicar `redactPII` para evitar reenviar datos personales sensibles o historiales ilimitados.
- El frontend ([`useAI.js`](../../frontend/src/hooks/useAI.js) y [`aiHistoryStorage.js`](../../frontend/src/utils/aiHistoryStorage.js)) vincula la sesión al par `(businessId, userId)` evitando mezcla de conversaciones entre empresas.

## 4. Presentación Visual en Interfaz
- [`NaturalMessageContent.jsx`](../../frontend/src/components/ai/NaturalMessageContent.jsx) renderiza párrafos tipográficos limpios y listas discretas.
- [`ExecutionStepsIndicator.jsx`](../../frontend/src/components/ai/ExecutionStepsIndicator.jsx) muestra estados operativos breves (*Consultando inventario*, *Analizando movimientos*, *Documento listo*) sin exponer prompts internos ni cadenas de pensamiento.
