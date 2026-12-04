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

## Aprovisionamiento de la Cuenta de Servicio (Idempotente)

StockPilot incluye el seeder [`backend/src/seeders/seedServiceAccount.js`](../backend/src/seeders/seedServiceAccount.js) que crea o sincroniza el rol técnico de mínimo privilegio `service_n8n`:

- **Permisos base (WF-01 y WF-02):** `alerts:read`, `integrations:read`, `integrations:execute`.
- **Permiso opcional (solo WF-03):** `governance:manage`, concedido únicamente si `N8N_DELETION_WEBHOOK_URL` no está vacío o si `N8N_SERVICE_ENABLE_WF03=true`. Si se desactiva y se vuelve a ejecutar el script, el permiso se revoca automáticamente.
- **Ejecución:** definir `N8N_SERVICE_API_KEY`, `N8N_SERVICE_USER_ID` y `N8N_SERVICE_BUSINESS_ID` en el entorno del backend y correr:
  ```bash
  node backend/src/seeders/seedServiceAccount.js
  ```

## Procedimiento de Rotación de Credenciales

Se recomienda rotar `N8N_SERVICE_API_KEY` y `N8N_WEBHOOK_SECRET` periódicamente (por ejemplo cada 90 días) o de inmediato ante cualquier sospecha de exposición:

1. **Generar nuevas claves aleatorias de alta entropía** (nunca reutilizar contraseñas humanas ni guardarlas en Git):
   - `N8N_SERVICE_API_KEY` / `STOCKPILOT_SERVICE_API_KEY`: mínimo 32 caracteres aleatorios (ej. `openssl rand -hex 32`).
   - `N8N_WEBHOOK_SECRET`: mínimo 24 caracteres aleatorios en producción (mínimo técnico 16; ej. `openssl rand -hex 24`).
2. **Pausar temporalmente los disparadores programados** (`WF-01`, `WF-02`) en la instancia de n8n para evitar fallos `401` durante la ventana de cambio (ventana estimada < 2 minutos).
3. **Actualizar el secreto en el backend (`backend/.env` o gestor de secretos):** reemplazar `N8N_SERVICE_API_KEY` y/o `N8N_WEBHOOK_SECRET` y reiniciar el proceso del backend.
4. **Actualizar el mismo secreto en n8n:** reemplazar `STOCKPILOT_SERVICE_API_KEY` y/o `N8N_WEBHOOK_SECRET` en las variables de entorno del servidor n8n y reiniciar/recargar n8n.
5. **Verificar conectividad sin exponer valores:** ejecutar manualmente una prueba de `WF-01` y confirmar `HTTP 200` en `GET /api/v1/alerts?status=active` y registro exitoso en `external_api_logs` vía `POST /api/v1/integrations/n8n-log`.
6. **Confirmar invalidación de la clave anterior:** validar que una solicitud con la clave previa devuelve `HTTP 401` (`SERVICE_KEY_INVALID` o error de secreto webhook) y reactivar los triggers en n8n.
7. **Revocación de emergencia:** para cortar acceso de inmediato sin esperar rotación, desactivar el usuario `N8N_SERVICE_USER_ID` (`status = 'inactive'`) o vaciar `N8N_SERVICE_API_KEY` en el backend y reiniciar.

Para documentación detallada y pasos de prueba, ver [`docs/n8n/WORKFLOWS.md`](../docs/n8n/WORKFLOWS.md) y [`docs/n8n/RUNBOOK_PRUEBA.md`](../docs/n8n/RUNBOOK_PRUEBA.md).
