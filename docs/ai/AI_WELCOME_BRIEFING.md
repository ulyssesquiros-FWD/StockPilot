# Bienvenida Inteligente 72 Horas (`AIWelcomeBriefing`) — StockPilot

## 1. Objetivo y Alcance
Al iniciar sesión en el Dashboard, [`welcomeBriefingService.js`](../../backend/src/services/agents/welcomeBriefingService.js) analiza la operación real de la empresa durante una **ventana móvil exacta de 72 horas** (`now - 72h` en zona horaria `America/Costa_Rica`) y presenta un resumen ejecutivo accionable en [`WelcomeBriefing.jsx`](../../frontend/src/components/briefing/WelcomeBriefing.jsx).

## 2. Fuentes Analizadas bajo Control RBAC
Cada fuente se consulta en paralelo únicamente si el usuario posee el permiso correspondiente:
- **Inventario (`inventory:read`):** referencias activas, productos agotados y bajo mínimo.
- **Movimientos y Transferencias (`movements:read`):** entradas, salidas, ajustes y traslados en las últimas 72 horas.
- **Alertas (`alerts:read`):** alertas nuevas en 72h, resueltas, activas, críticas y alertas repetitivas.
- **Compras y Reposición (`replenishment:read`):** órdenes nuevas, recibidas en 72h y órdenes pendientes.
- **Proveedores (`suppliers:read`):** total activo y nuevos proveedores en el período.
- **Agentes IA (`agents:read`):** ejecuciones y fallbacks en 72h.
- **Bodega Inteligente IoT (`iot:read`):** lecturas recibidas separando explícitamente `origin: 'simulation'` vs `hardware` (manteniendo `pending_physical_hardware`), eventos pendientes y dispositivos offline.
- **Integraciones (`integrations:read`):** fallos recientes en bitácora y detección de tipo de cambio USD/CRC desactualizado (`age > 3` días).

## 3. Reglas de Honestidad y Separación
- Separa en la estructura y narrativa qué ocurrió (`happened`), cuál es el estado actual (`currentState`), prioridades urgentes (`priorities`) y recomendaciones.
- **Período sin actividad:** únicamente si todas las consultas confirmaron `0` movimientos, `0` alertas y `0` pendientes, informa *"Todo está tranquilo por ahora..."*.
- **Error parcial o indisponibilidad:** si falla alguna consulta, marca `status: 'partial'` o `'unavailable'` e informa con transparencia que el resumen es incompleto o no está disponible.

## 4. Deduplicación, Persistencia y UI
- Caché de sesión de 15 minutos en backend + deduplicación de solicitudes concurrentes (`inFlightBriefings`) y caché en `sessionStorage` del navegador vinculada a `(businessId, userId)` para evitar reconsultas por render.
- Persistido en la tabla [`ai_welcome_briefings`](../../backend/src/models/AiWelcomeBriefing.js) y consultable mediante `GET /api/v1/ai/briefing`, `POST /api/v1/ai/briefing/refresh` y `GET /api/v1/ai/briefing/history`.
- Interfaz modular no invasiva en Dashboard: `WelcomeBriefing.jsx`, `BriefingSummary.jsx`, `BriefingHighlights.jsx`, `BriefingPriorityCard.jsx`, `BriefingActivityTimeline.jsx` y `BriefingActions.jsx`.
