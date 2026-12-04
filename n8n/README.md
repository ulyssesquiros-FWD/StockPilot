# Workflows de Automatización n8n — StockPilot

Este directorio contiene los 3 workflows oficiales exportables de n8n (`WF-01`, `WF-02` y `WF-03`) diseñados bajo arquitectura desacoplada: **toda la lógica de negocio, validaciones RBAC, transacciones de inventario y anonimización residen en el backend Express + MySQL**, mientras n8n orquesta automatizaciones programadas o disparadas por webhooks.

## Workflows Oficiales

| Archivo | Código | Disparador | Acción principal | Registro auditable |
|---|---|---|---|---|
| `WF-01-alerta-stock-critico.json` | `WF-01` | Cron cada 2h / Webhook | Consulta `/api/v1/alerts?status=active`, filtra alertas críticas y envía resumen por correo | `POST /api/v1/integrations/n8n-log` |
| `WF-02-resumen-tipo-cambio-bccr.json` | `WF-02` | Cron diario `07:00` | Ejecuta `POST /api/v1/integrations/bccr/refresh`, valida compra/venta USD-CRC y notifica resumen | `POST /api/v1/integrations/n8n-log` |
| `WF-03-solicitud-eliminacion-cuenta.json` | `WF-03` | Webhook | Valida verificación de identidad y retención contable, invoca anonimización `/api/v1/governance/deletion-requests/:id/process` y notifica cierre | `POST /api/v1/integrations/n8n-log` |

> Los archivos previos del prototipo inicial se conservan archivados en `n8n/legacy/` para trazabilidad histórica.

## Variables de entorno requeridas en n8n (sin secretos quemados)

- `STOCKPILOT_API_URL` (ej. `http://localhost:4000`)
- `STOCKPILOT_SERVICE_API_KEY`: clave de larga duración de la cuenta de servicio. Va en la cabecera `x-stockpilot-service-key`. Coincide con `N8N_SERVICE_API_KEY` en `backend/.env` (mínimo 32 caracteres). No expira como un JWT de usuario; se rota cambiando ambos valores.
- `N8N_WEBHOOK_SECRET` (coincidente con `N8N_WEBHOOK_SECRET` en `backend/.env`; mínimo 16 caracteres). WF-03 rechaza cualquier llamada sin este secreto.
- `ALERT_SENDER_EMAIL` y `ALERT_RECIPIENT_EMAIL`

### Configuración en el backend (`backend/.env`)

- `N8N_SERVICE_API_KEY`, `N8N_SERVICE_USER_ID` y `N8N_SERVICE_BUSINESS_ID`: identifican la cuenta de servicio. El usuario debe ser una cuenta dedicada con un rol de mínimo privilegio (alertas, integraciones y `governance:manage` solo si usas WF-03).
- `N8N_DELETION_WEBHOOK_URL` (opcional, desactivado por defecto): URL del webhook de WF-03. Si se configura, el backend notifica a n8n cada vez que se crea una solicitud de eliminación.

> **Advertencia:** con `N8N_DELETION_WEBHOOK_URL` configurado, WF-03 procesa la anonimización automáticamente al crear la solicitud, sin revisión manual del administrador. Actívalo solo si esa es la política que quieres.

Para documentación detallada, ver [`docs/n8n/WORKFLOWS.md`](../docs/n8n/WORKFLOWS.md).
