# Modelo de Seguridad y Aislamiento Multiempresa — StockPilot AI Intelligence

## 1. Principios de Seguridad Aplicados
1. **Aislamiento estricto por empresa (`business_id`):** el `business_id` se obtiene únicamente desde `req.tenantId` resuelto por la sesión autenticada (`authenticate.js`). Cualquier `businessId` sugerido por el usuario o por el LLM es ignorado.
2. **Control RBAC obligatorio antes de consultar herramientas o reportes:**
   - Si un rol no tiene permiso sobre un módulo (por ejemplo `operator` no tiene `reports:read`, `suppliers:read` ni `replenishment:read`), `agentToolkit.js`, `reportPermissionService.js` y `welcomeBriefingService.js` bloquean la herramienta/fuente en backend.
3. **Cero SQL libre ni llamadas externas arbitrarias:** todas las consultas provienen de constructores Sequelize parametrizados en `reportDataService.js` y `agentToolkit.js`.
4. **Protección contra Prompt Injection y fuga de PII:**
   - `assertSafeAgentPrompt()` bloquea instrucciones de anulación de políticas o extracción de prompts.
   - `wrapUntrustedXml()` encapsula consulta del usuario y datos de negocio en etiquetas `<untrusted_user_query>` y `<untrusted_tenant_data>`.
   - `redactPII()` elimina llaves `sk-*`, tokens Bearer, correos y teléfonos antes de enviar contexto a DeepSeek o persistir en `ai_agent_runs` / `ai_conversations`.
5. **Confirmación humana explícita para acciones sensibles:**
   - Las propuestas (`resolve_alert`, `create_replenishment_draft`) quedan en estado `pending_confirmation` con TTL de 15 minutos y solo se ejecutan mediante `POST /api/v1/ai/actions/:actionId/confirm` tras revalidar usuario, empresa, permiso y estado actual.
6. **Seguridad de reportes descargables:**
   - Directorio privado fuera de rutas estáticas (`backend/storage/private_reports/<business_id>/`), validado con `path.resolve` contra path traversal, límite de tasa `reportRateLimiter`, protección contra CSV/XLSX formula injection, `X-Content-Type-Options: nosniff`, expiración automática y limpieza periódica.
7. **Cabeceras `no-store`:** aplicadas a `/api/v1/ai` en [`backend/src/app.js`](../../backend/src/app.js) para evitar cacheo HTTP de datos privados de empresa.
