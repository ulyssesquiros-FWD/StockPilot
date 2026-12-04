# Seguridad de los 8 agentes de IA (AG-01…AG-08)

Implementado en `backend/src/services/agents/aiSecurityGuard.js` y aplicado en `agentService.runAgent`:

1. **Anti-inyección:** patrones como «ignore previous instructions», «reveal system prompt» o etiquetas `untrusted_*` se rechazan con `400 AI_PROMPT_INJECTION_BLOCKED`.
2. **Cuota diaria por empresa:** `AI_DAILY_TENANT_QUOTA` (por defecto 100); al excederla, `429 AI_QUOTA_EXCEEDED`.
3. **Aislamiento de datos no confiables:** consulta y contexto se envuelven en `<untrusted_user_query>` y `<untrusted_tenant_data>`; el prompt de sistema indica no obedecer su contenido.
4. **Salida saneada:** se eliminan `<script>`, etiquetas peligrosas y enlaces `javascript:`/`data:`.
5. **Datos personales:** `redactPII` previo al envío al proveedor.
6. **Deduplicación** de peticiones en vuelo con clave que incluye `businessId`.

Los agentes siguen siendo asistivos: no crean órdenes ni modifican stock.

Pruebas: `security_p2_rbac_owasp_ai.integration.test.js` (inyección y cuota). Se ejecutan con `AI_ENABLED=false`, es decir, sobre el motor de reglas; no se validó el proveedor real en esta fase.
