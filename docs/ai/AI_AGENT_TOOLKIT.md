# Catálogo de Herramientas Seguras (`agentToolkit.js`) — StockPilot AI

Implementado en [`backend/src/services/agents/agentToolkit.js`](../../backend/src/services/agents/agentToolkit.js), expone **13 herramientas validadas en backend**. El modelo de IA nunca ejecuta SQL libre ni accede sin control a tablas o acciones.

| Herramienta | Propósito | Permisos RBAC requeridos | Agentes autorizados |
|---|---|---|---|
| `getInventorySummary` | Catálogo activo, categorías, ubicaciones y valoración desde MySQL | `inventory:read` | `AG-01`, `AG-02`, `AG-04` |
| `getCriticalProducts` | Productos agotados o por debajo del stock mínimo | `inventory:read` | `AG-01`, `AG-03` |
| `getMovementHistory` | Historial reciente en Kardex, ajustes y salidas elevadas | `movements:read` | `AG-01`, `AG-02`, `AG-06` |
| `getProductDetails` | Búsqueda detallada de referencias por nombre o SKU | `products:read` | `AG-01`, `AG-04` |
| `getStockByLocation` | Existencias agrupadas por bodega y compartimento | `inventory:read` | `AG-01` |
| `getPendingAlerts` | Alertas activas críticas, de stock bajo y revisión IoT | `alerts:read` | `AG-01`, `AG-06`, `AG-07` |
| `getSupplierSummary` | Directorio de proveedores, lead time y tasa de cumplimiento | `suppliers:read` | `AG-03`, `AG-05` |
| `getPurchaseOrders` | Órdenes de reposición pendientes, aprobadas y recibidas | `replenishment:read` | `AG-03`, `AG-05` |
| `getReplenishmentSuggestions` | Cálculo de cantidades sugeridas según mínimos y proveedor | `inventory:read` | `AG-03` |
| `getAgentExecutionHistory` | Registro reciente auditable de ejecuciones IA (`ai_agent_runs`) | `agents:read` | `AG-08` |
| `getIoTEvents` | Eventos de Bodega Inteligente diferenciando `simulation` y `hardware` | `iot:read` | `AG-07` |
| `createReport` | Generación privada y auditable en PDF, XLSX o CSV | `reports:read` | `AG-01`, `AG-02`, `AG-03`, `AG-05`, `AG-06`, `AG-07` |
| `getIntegrationStatus` | Estado del proveedor IA y del tipo de cambio USD/CRC | `integrations:read` | `AG-08` |

## Acciones con Confirmación Humana Explícita
- Las operaciones que alteran estado operativo (`resolve_alert`, `create_replenishment_draft`) generan una propuesta temporal (`createPendingAction`, TTL 15 min) mostrada mediante [`ToolResultCards.jsx`](../../frontend/src/components/ai/ToolResultCards.jsx).
- La ejecución requiere llamada autenticada explícita a `POST /api/v1/ai/actions/:actionId/confirm`, donde el backend vuelve a validar usuario, empresa (`business_id`), permisos RBAC y estado del recurso antes de persistir y registrar auditoría.
- Están bloqueadas de forma absoluta las mutaciones de roles/permisos, borrados masivos o SQL arbitrario.
