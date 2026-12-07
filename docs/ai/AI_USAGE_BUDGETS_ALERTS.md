# Presupuestos de IA, Límites de Tokens y Alertas Inteligentes — StockPilot

## 1. Arquitectura y Punto Único de Control
El control presupuestario opera como ampliación directa de `AI Usage & Token Cost Intelligence` dentro de [`aiProviderAdapter.js`](../../backend/src/services/agents/aiProviderAdapter.js) (`executeProviderRequest` / `invokeModel`) mediante [`aiBudgetService.js`](../../backend/src/services/agents/aiBudgetService.js) y [`aiAlertService.js`](../../backend/src/services/agents/aiAlertService.js). Toda ruta generativa (`POST /api/v1/ai/chat`, ejecución directa de `AG-01..AG-08`, orquestación multi-agente, generación de informes desde chat y bienvenida de 72 h) pasa por la misma reserva y conciliación atómica antes y después de llamar al proveedor externo.

## 2. Tres Niveles de Presupuestos y Precedencia Estricta
Implementados en [`ai_usage_budgets`](../../backend/src/models/AiUsageBudget.js):
1. **Empresa (`scope_type='company'`):** controla el consumo combinado de todos los usuarios de la empresa.
2. **Rol (`scope_type='role'`):** límites predeterminados independientes para `admin`, `manager`, `operator`, `purchasing` y `auditor`.
3. **Usuario (`scope_type='user'`):** límites individuales diarios, semanales y mensuales en tokens y USD, umbrales configurables, fecha de vigencia, zona horaria (`America/Costa_Rica`) y política de bloqueo.

**Regla de precedencia:** se evalúan todos los niveles aplicables simultáneamente y rige el límite más restrictivo. Si un administrador configura una excepción documentada (`is_exception=true`, `exception_note`), esta reemplaza el límite del rol, pero **nunca puede superar el presupuesto máximo de la empresa**. Los usuarios existentes sin límites activos conservan su operación normal sin bloqueos accidentales.

## 3. Políticas al Alcanzar el Límite (`enforcement_mode`)
- `monitor_only` **(Modo 1 — Solo monitoreo):** registra y dispara alertas sin bloquear llamadas.
- `warn` **(Modo 2 — Advertencia):** permite continuar e informa mediante advertencias en chat y Dashboard.
- `block` **(Modo 3 — Bloqueo al 100%):** rechaza nuevas llamadas (`HTTP 429 AI_BUDGET_EXCEEDED`) hasta renovación del período o ajuste administrativo.
- `block_with_approval` **(Modo 4 — Bloqueo con autorización):** exige aprobación administrativa (`POST /api/v1/ai/budget-requests/:id/approve`) antes de continuar (`HTTP 429 AI_BUDGET_APPROVAL_REQUIRED`).

El bloqueo de IA **nunca afecta** inventario, movimientos Kardex, alertas operativas ni reportes estándar. En el Dashboard, [`welcomeBriefingService.js`](../../backend/src/services/agents/welcomeBriefingService.js) entrega el resumen determinista SQL cuando el usuario está bloqueado.

## 4. Reservas Atómicas Contra Concurrencia y Reconciliación
1. Antes de invocar al proveedor, `reserveBudgetCapacity()` adquiere bloqueos de fila (`withTransactionRetry` + `LOCK.UPDATE` en MySQL sobre `ai_usage_budgets`), expira reservas vencidas, suma consumo confirmado (`AiUsageLog`) más reservas activas (`AiUsageReservation`) y verifica cada presupuesto aplicable.
2. Crea una reserva con `request_id` único y TTL de 5 minutos (nunca registrada como consumo real en `ai_usage_logs`).
3. Al responder o fallar la llamada, `reconcileBudgetReservation()` concilia con los tokens reales reportados, libera la reserva en fallos sin consumo o aplica retención conservadora (`reconciled_conservative`) en modos restrictivos cuando el proveedor responde `usage_unavailable`.

## 5. Alertas Inteligentes, Deduplicación y Notificaciones
- [`aiAlertService.js`](../../backend/src/services/agents/aiAlertService.js) evalúa los umbrales configurados (`50%`, `75%`, `90%`, `100%`) por `(business_id, budget_id, alcance, métrica, period_key, umbral)` usando `dedup_key UNIQUE` en `ai_usage_alerts`, evitando duplicados y reiniciando automáticamente al iniciar un nuevo período.
- Integración con notificaciones en tiempo real vía SSE (`budget_alert`, `budget_updated` en [`aiUsageEvents.js`](../../backend/src/services/agents/aiUsageEvents.js)) + fallback polling de 30 s, campana de [`Header.jsx`](../../frontend/src/components/layout/Header.jsx), aviso en Dashboard y chat, y envío por correo electrónico **únicamente cuando SMTP está configurado** (`emailService.isSmtpConfigured()`).

## 6. Ampliaciones Temporales, Auditoría y API REST (`/api/v1/ai/*`)
- **Solicitudes (`ai_budget_requests`):** `POST /budget-requests`, `GET /budget-requests`, `POST /budget-requests/:id/approve` (ampliación temporal con `expires_at` o incremento permanente) y `POST /budget-requests/:id/reject`. Todas las modificaciones administrativas se registran en [`ai_budget_change_logs`](../../backend/src/models/AiBudgetChangeLog.js) y `audit_logs` sin borrar consumos históricos.
- **Presupuestos y alertas:** `GET/POST /budgets`, `PATCH /budgets/:id`, `GET /budgets/users`, `GET /budgets/roles`, `GET /budgets/me`, `GET /budgets/:id/history`, `GET /alerts`, `PATCH /alerts/:id/read`.
- **Permisos RBAC:** `ai_budget:read`, `ai_budget:manage`, `ai_alert:read`, `ai_alert:manage`, `ai_budget_request:create`, `ai_budget_request:approve`.
