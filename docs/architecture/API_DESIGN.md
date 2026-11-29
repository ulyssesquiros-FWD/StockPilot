# Diseño de API REST Versionada — `/api/v1`

## Convenciones Generales

- **Base URL:** `/api/v1`
- **Formato:** `application/json` (UTF-8)
- **Autenticación:** `Authorization: Bearer <JWT>`
- **Trazabilidad:** Cabecera de respuesta `X-Request-Id` en todas las peticiones.
- **Idempotencia:** Cabecera o campo `idempotency_key` en movimientos y `event_key` en eventos IoT.
- **Formato estándar de error:**
```json
{
  "success": false,
  "code": "FORBIDDEN",
  "message": "Acceso denegado. No tiene permisos para esta operación.",
  "requestId": "..."
}
```

## Grupos de Endpoints

| Grupo | Prefijo | Propósito |
|---|---|---|
| Salud | `GET /api/v1/health` | Estado de API y conexión a MySQL |
| Autenticación | `/api/v1/auth/*` | Registro de empresa, login, logout, perfil, recuperación y cambio de empresa |
| Usuarios y Roles | `/api/v1/users`, `/api/v1/roles`, `/api/v1/settings` | Gestión multiempresa de usuarios, matriz RBAC y configuración |
| Catálogo | `/api/v1/categories`, `/api/v1/products` | CRUD jerárquico de categorías y productos con baja lógica |
| Inventario | `/api/v1/locations`, `/api/v1/balances`, `/api/v1/movements`, `/api/v1/scan` | Bodegas/estantes, saldos por ubicación, Kardex transaccional y escáner QR/barras |
| Proveedores y Reposición | `/api/v1/suppliers`, `/api/v1/replenishment-orders` | Directorio de proveedores, órdenes de compra y aprobación humana |
| Alertas, Dashboard y Reportes | `/api/v1/alerts`, `/api/v1/dashboard/summary`, `/api/v1/reports` | Alertas sin duplicados, KPIs por rol y analítica |
| Agentes IA | `/api/v1/agents`, `/api/v1/agents/:code/run`, `/api/v1/agents/runs` | Los 8 agentes especializados y su historial auditable |
| Integraciones | `/api/v1/integrations/*` | Estado, bitácora, BCCR tipo de cambio y Open Food Facts |
| Bodega Inteligente IoT | `/api/v1/iot/*` | Dispositivos ESP32, calibraciones, eventos y revisión humana |
| Gobernanza y Auditoría | `/api/v1/governance/*`, `/api/v1/audit-logs` | Política, términos, consentimientos, solicitud de supresión y bitácora |
