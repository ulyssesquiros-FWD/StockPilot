# Reporte de Validación — AI Usage Budgets, Token Limits & Smart Alerts (`2026-12-07`)

> **Fecha de verificación:** 7 de diciembre de 2026 (`2026-12-07`)  
> **Rama:** `feature/ai-usage-budgets-alerts`  
> **Transparencia:** Las pruebas automatizadas validan las políticas de presupuestos, concurrencia, precedencia, alertas y bloqueos usando SQLite/MySQL con respuestas HTTP de DeepSeek mockeadas (`global.fetch`), mientras la migración `202612070003` se ejecutó directamente sobre MySQL local y CI MySQL 8.4.

---

## 1. Resumen de Verificaciones Automatizadas y Migración

| Verificación | Entorno | Resultado | Conteo exacto |
|---|---|---|---|
| **Migración MySQL idempotente (`db:migrate`)** | MySQL local (`development`) | **PASS** | `202612070003-ai-usage-budgets-alerts` migrada (`0.506 s`); 2da corrida `"already up to date"` |
| **Suite AI Budgets & Alerts (`ai_usage_budgets_alerts.integration.test.js`)** | Express + Supertest + Sequelize | **PASS** | **`6/6` bloques / 24 escenarios cubiertos** (`6.727 s`) |
| **Frontend UI Budgets & Alerts (`aiUsageBudgetsAlerts.test.jsx`)** | Jest + RTL (`jsdom`) | **PASS** | **`4/4` tests, `0` warnings** (`5.624 s`) |
| **Backend completo (`npm --prefix backend test`)** | SQLite en memoria + Supertest | **PASS** | **`29/29` suites, `137/137` pruebas** (`164.894 s`) |
| **Frontend completo (`npm run test:frontend`)** | Jest + RTL (`jsdom`) | **PASS** | **`16/16` suites, `98/98` pruebas** (`27.409 s`) |
| **Linter y Build (`npm run lint`, `npm run build`)** | `oxlint` + Vite `v8.4.1` | **PASS** | `0` errores, build limpio (`1.83 s`) |

---

## 2. Cobertura de las 24 Pruebas Obligatorias

1. **Presupuesto general por empresa:** verificado límite mensual empresarial aplicado sobre usuarios (`ai_usage_budgets_alerts.integration.test.js`).
2. **Presupuesto individual por usuario:** verificado límite diario/mensual asignado a `operator` y `purchasing`.
3. **Presupuesto predeterminado por rol:** verificado con `operator` y `purchasing` independientes.
4. **Precedencia de límites:** verificado que aplica el menor límite vigente; una excepción documentada (`is_exception=true`) anula el tope de rol sin poder exceder el tope de empresa.
5. **Alertas en cada umbral (`50%`, `75%`, `90%`, `100%`):** verificado disparo exacto al cruzar cada porcentaje.
6. **Ausencia de alertas duplicadas:** verificado que llamadas subsecuentes en el mismo período (`period_key`) no duplican alertas previas.
7. **Bloqueo al 100%:** verificado `HTTP 429` (`AI_BUDGET_APPROVAL_REQUIRED` / `AI_BUDGET_EXCEEDED`) con mensaje natural en español.
8. **Modo monitoreo sin bloqueo:** `monitor_only` registra tokens y emite alertas superando 100% sin bloquear nuevas consultas.
9. **Solicitud de ampliación por usuario:** `POST /api/v1/ai/budget-requests` crea solicitud `pending`.
10. **Aprobación administrativa de ampliación:** `POST /approve` desbloquea el acceso, audita `AiBudgetChangeLog` y mantiene intactos los registros en `ai_usage_logs`.
11. **Rechazo administrativo:** `POST /reject` marca estado `rejected` con motivo y notifica al solicitante.
12. **Vencimiento de ampliación temporal:** tras `expires_at < now`, la siguiente consulta vuelve a bloquearse (`429`).
13. **Solicitudes simultáneas concurrentes:** `Promise.all` con 4 peticiones compitiendo por tope estricto de `2000` tokens permite como máximo 2 y bloquea las restantes sin sobrepasar el presupuesto.
14. **Liberación de reservas ante fallos:** respuesta HTTP `503` pasa reserva a `reservation_status = 'released'` (`actual_tokens = 0`).
15. **Conciliación exacta reserva vs real:** reservas preliminares pasan a `reconciled` con los tokens exactos reportados (`600`).
16. **Reintentos sin duplicar consumo:** intento 1 fallido libera reserva; intento 2 reconcilia `250` tokens reales una sola vez.
17. **Renovación por cambio de período sin borrar historial:** consumo de hace 2 días conserva su registro en `ai_usage_logs` mientras el consumo de hoy reinicia en `0`.
18. **Aislamiento multiempresa:** segundo tenant recibe `404` en ediciones/historial de presupuestos de otra empresa.
19. **Protección RBAC:** `operator` recibe `403` al crear/editar presupuestos o listar usuarios; `manager` recibe `403` al intentar aprobar ampliaciones.
20. **Operación normal de inventario bajo bloqueo IA:** usuario bloqueado en IA ejecuta `GET /api/v1/products` con respuesta `200`.
21. **SSE en tiempo real:** `subscribeTenantUsage` emite eventos `budget_alert` y `budget_updated`.
22. **Historial y marcado como leída:** `GET /api/v1/ai/alerts` y `PATCH /api/v1/ai/alerts/:id/read` actualizan `read_at` y estado persistido.
23. **Manejo conservador de `usage_unavailable` bajo bloqueo estricto:** reserva pasa a `reconciled_conservative` protegiendo el tope sin inventar tokens reales en `ai_usage_logs`.
24. **Usuario sin presupuestos configurados:** opera normalmente sin restricciones ni alertas falsas.
