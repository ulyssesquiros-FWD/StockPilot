# Documentación de Automatizaciones con n8n (`WF-01`, `WF-02`, `WF-03`)

## Principio Arquitectónico

En la versión reconstruida de **StockPilot**, **n8n no reemplaza ni contiene la lógica central de negocio**. Las reglas críticas (control de stock negativo, aislamiento multiempresa por `business_id`, RBAC de 5 roles, cálculo de deltas IoT, anonimización Ley N.° 8968 y ejecución de agentes IA) viven exclusivamente en el backend Node.js/Express con MySQL.

n8n opera únicamente como capa externa de orquestación y notificación académica/empresarial sobre endpoints oficiales `/api/v1/*`.

## Catálogo de Workflows Exportados

### 1. `WF-01` — Alerta de Stock Crítico (`n8n/WF-01-alerta-stock-critico.json`)
- **Disparadores**: Programación periódica (cada 2 horas) y Webhook `/webhook/stockpilot-critical-stock`.
- **Flujo de nodos**:
  1. `Fetch Active Alerts (Backend API)`: `GET {{$env.STOCKPILOT_API_URL}}/api/v1/alerts?status=active` autenticado con cabecera `x-stockpilot-service-key: {{$env.STOCKPILOT_SERVICE_API_KEY}}`.
  2. `Filter Critical & Build Summary`: Nodo Code que prioriza `critical`, `out_of_stock`, `low_stock` e `iot_pending` y arma el cuerpo del resumen.
  3. `Has Priority Alerts?`: Condicional IF que evita envíos vacíos.
  4. `Notify Warehouse Manager (Gmail)`: Envío de alerta consolidada a `{{$env.ALERT_RECIPIENT_EMAIL}}` mediante el nodo oficial de Google **Gmail (`n8n-nodes-base.gmail` v2.1, OAuth2)**.
  5. `Log Execution in StockPilot`: Reporta la ejecución a `POST /api/v1/integrations/n8n-log` autenticado con header `x-n8n-secret`.

### 2. `WF-02` — Resumen Diario Tipo de Cambio BCCR (`n8n/WF-02-resumen-tipo-cambio-bccr.json`)
- **Disparador**: Cron diario `0 7 * * *` (07:00 AM).
- **Flujo de nodos**:
  1. `Refresh BCCR via Backend`: `POST {{$env.STOCKPILOT_API_URL}}/api/v1/integrations/bccr/refresh` (el backend consulta BCCR WS 317/318 con credenciales aisladas en `backend/.env` o usa caché/referencia).
  2. `Validate Rates & Format Snapshot`: Verifica que `buyRate > 0` y `sellRate > 0` y construye el resumen en CRC/USD.
  3. `Valid Rate?`: Valida tasa correcta antes de notificar.
  4. `Send Daily BCCR Digest (Gmail)`: Envía el boletín diario al equipo de compras/finanzas mediante **Google Gmail (`n8n-nodes-base.gmail` v2.1, OAuth2)**.
  5. `Log BCCR Sync in StockPilot`: Registra el evento en `external_api_logs` vía `/api/v1/integrations/n8n-log`.

### 3. `WF-03` — Solicitud de Eliminación de Cuenta (`n8n/WF-03-solicitud-eliminacion-cuenta.json`)
- **Disparador**: Webhook `POST /webhook/stockpilot-account-deletion`.
- **Flujo de nodos**:
  1. `Verify Identity & Retention Metadata`: Comprueba `requestId` e `identityVerifiedAt` (verificación previa con contraseña en backend) y extrae el motivo de retención contable (`Kardex`).
  2. `Identity Verified?`: Bloquea el procesamiento si no existe verificación previa.
  3. `Invoke PII Anonymization in Backend`: Ejecuta `POST {{$env.STOCKPILOT_API_URL}}/api/v1/governance/deletion-requests/{{$json.requestId}}/process` para ejecutar la anonimización transaccional conforme a Ley N.° 8968.
  4. `Record Auditable Closure Log`: Registra la trazabilidad en `external_api_logs`.
  5. `Notify Compliance Closure (Gmail)`: Notifica el cierre auditable al responsable de cumplimiento mediante **Google Gmail (`n8n-nodes-base.gmail` v2.1, OAuth2)**.

## Importación y Uso Seguro

1. Abrir n8n local o Docker (`http://localhost:5678`).
2. Importar cada archivo JSON desde **Workflows -> Import from File**.
3. Configurar en n8n las variables de entorno `$env.STOCKPILOT_API_URL`, `$env.STOCKPILOT_SERVICE_API_KEY`, `$env.N8N_WEBHOOK_SECRET`, `$env.ALERT_SENDER_EMAIL` y `$env.ALERT_RECIPIENT_EMAIL` (con `N8N_BLOCK_ENV_ACCESS_IN_NODE=false` si usas Docker/self-hosted) y conectar tu credencial **Google Gmail OAuth2** en los 3 nodos de Gmail.
4. En ningún archivo JSON se almacenan claves, tokens JWT ni contraseñas reales.
