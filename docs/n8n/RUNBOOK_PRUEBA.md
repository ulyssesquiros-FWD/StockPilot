# Runbook de Prueba en Instancia Real — Workflows n8n (`WF-01`, `WF-02`, `WF-03`)

> **Estado general de ejecución real:** **`PENDIENTE DE EJECUCIÓN`** (no existe una instancia externa de n8n ejecutándose en este entorno local).  
> **Validación estática completada en código:** [`backend/src/tests/n8n_workflows_static.test.js`](../../backend/src/tests/n8n_workflows_static.test.js) verifica la estructura JSON, nodos sin huérfanos, referencias `$node[...]` y variables `$env.*` en los 3 archivos (`WF-01`, `WF-02`, `WF-03`).  
> **Plantilla de evidencia:** Registrar los resultados reales en [`docs/evidencia/EVIDENCIA_N8N.md`](../evidencia/EVIDENCIA_N8N.md).

---

## 1. Resumen de Validación Estática (Completada)

| Archivo | Nodos | Conexiones | Variables `$env.*` referenciadas | Resultado estático |
|---|---|---|---|---|
| `n8n/WF-01-alerta-stock-critico.json` | 7 | Todas válidas, sin nodos huérfanos | `STOCKPILOT_API_URL`, `STOCKPILOT_SERVICE_API_KEY`, `ALERT_SENDER_EMAIL`, `ALERT_RECIPIENT_EMAIL`, `N8N_WEBHOOK_SECRET` | **Validado estáticamente** |
| `n8n/WF-02-resumen-tipo-cambio-bccr.json` | 6 | Todas válidas, sin nodos huérfanos | `STOCKPILOT_API_URL`, `STOCKPILOT_SERVICE_API_KEY`, `ALERT_SENDER_EMAIL`, `ALERT_RECIPIENT_EMAIL`, `N8N_WEBHOOK_SECRET` | **Validado estáticamente** |
| `n8n/WF-03-solicitud-eliminacion-cuenta.json` | 6 | Todas válidas, sin nodos huérfanos | `N8N_WEBHOOK_SECRET`, `STOCKPILOT_API_URL`, `STOCKPILOT_SERVICE_API_KEY`, `ALERT_SENDER_EMAIL`, `ALERT_RECIPIENT_EMAIL` | **Validado estáticamente** |

> **Nota sobre compatibilidad:** Todas las variables `$env.*` coinciden con [`backend/.env.example`](../../backend/.env.example) y [`n8n/README.md`](../../n8n/README.md). En producción, si se habilita `N8N_REQUIRE_HMAC=true` en el backend, los nodos `Log Execution` de n8n deberán añadir además las cabeceras `x-n8n-timestamp` y `x-n8n-signature` (HMAC-SHA256) y opcionalmente `x-n8n-event-id` para anti-replay estricto.

---

## 2. Prerrequisitos antes de Ejecutar en Vivo

| Paso | Acción | Estado |
|---|---|---|
| **PRE-01** | Levantar StockPilot Backend con MySQL activo (`http://localhost:4000` o URL HTTPS de staging). | `PENDIENTE DE EJECUCIÓN` |
| **PRE-02** | Definir en `backend/.env` (sin commitear): `N8N_WEBHOOK_ENABLED=true`, `N8N_WEBHOOK_SECRET` (≥ 24 chars en prod, ≥ 16 mínimo), `N8N_SERVICE_API_KEY` (≥ 32 chars), `N8N_SERVICE_USER_ID` y `N8N_SERVICE_BUSINESS_ID`. Opcional para WF-03: `N8N_DELETION_WEBHOOK_URL`. | `PENDIENTE DE EJECUCIÓN` |
| **PRE-03** | Ejecutar el seeder idempotente de cuenta de servicio: `node backend/src/seeders/seedServiceAccount.js` y confirmar salida `role=service_n8n`. | `PENDIENTE DE EJECUCIÓN` |
| **PRE-04** | Levantar instancia de n8n (local o Docker, ej. `http://localhost:5678`) con `N8N_BLOCK_ENV_ACCESS_IN_NODE=false`, variables de entorno `STOCKPILOT_API_URL`, `STOCKPILOT_SERVICE_API_KEY` (mismo valor que `N8N_SERVICE_API_KEY`), `N8N_WEBHOOK_SECRET`, `ALERT_SENDER_EMAIL`, `ALERT_RECIPIENT_EMAIL` y credencial **Google Gmail OAuth2** conectada en los nodos `Gmail`. | `PENDIENTE DE EJECUCIÓN` |

---

## 3. Procedimiento de Importación (`PENDIENTE DE EJECUCIÓN`)

1. Abrir n8n → **Workflows** → **Import from File**. (`PENDIENTE DE EJECUCIÓN`)
2. Importar en orden:
   - `n8n/WF-01-alerta-stock-critico.json`
   - `n8n/WF-02-resumen-tipo-cambio-bccr.json`
   - `n8n/WF-03-solicitud-eliminacion-cuenta.json`
3. Asignar tu credencial **Google Gmail OAuth2** en los nodos `Notify Warehouse Manager (Gmail)` (WF-01), `Send Daily BCCR Digest (Gmail)` (WF-02) y `Notify Compliance Closure (Gmail)` (WF-03). (`PENDIENTE DE EJECUCIÓN`)
4. Mantener los 3 workflows inicialmente inactivos (`active: false`) hasta completar la ejecución manual paso a paso. (`PENDIENTE DE EJECUCIÓN`)

---

## 4. Casos de Prueba por Workflow

### 4.1 `WF-01` — Alerta de Stock Crítico y Bajo (`PENDIENTE DE EJECUCIÓN`)

- **Preparación:** Asegurar al menos 1 producto en stock bajo o agotado para que exista una alerta activa (`GET /api/v1/alerts?status=active`). (`PENDIENTE DE EJECUCIÓN`)
- **Ejecución:**
  1. Abrir `WF-01` en n8n y ejecutar manualmente desde `Webhook Stock Alert` (enviando `POST` a `/webhook-test/stockpilot-critical-stock`) o pulsando **Test workflow**. (`PENDIENTE DE EJECUCIÓN`)
- **Resultados esperados:**
  - `Fetch Active Alerts (Backend API)` responde `HTTP 200` usando `x-stockpilot-service-key`.
  - `Filter Critical & Build Summary` produce `hasAlerts: true` y `count >= 1`.
  - `Has Priority Alerts?` toma la rama verdadera (`index 0`).
  - `Notify Warehouse Manager (Email)` envía el correo consolidado a `ALERT_RECIPIENT_EMAIL`.
  - `Log Execution in StockPilot` recibe `HTTP 201` de `POST /api/v1/integrations/n8n-log` y queda un registro nuevo con `provider='n8n'`, `endpoint_code='WF-01'` en `external_api_logs`.
- **Prueba negativa:** Cambiar temporalmente `STOCKPILOT_SERVICE_API_KEY` por un valor inválido y confirmar `HTTP 401` (`SERVICE_KEY_INVALID`). (`PENDIENTE DE EJECUCIÓN`)

### 4.2 `WF-02` — Resumen Diario Tipo de Cambio USD/CRC (`PENDIENTE DE EJECUCIÓN`)

- **Preparación:** Verificar conectividad saliente desde el backend hacia el proveedor configurado (`EXCHANGE_RATE_PROVIDER=paginasweb` o `bccr`). (`PENDIENTE DE EJECUCIÓN`)
- **Ejecución:**
  1. Abrir `WF-02` y ejecutar manualmente pulsando **Test workflow**. (`PENDIENTE DE EJECUCIÓN`)
- **Resultados esperados:**
  - `Refresh BCCR via Backend` (`POST /api/v1/integrations/bccr/refresh`) responde `HTTP 200` con `buyRate > 0` y `sellRate > 0`.
  - `Validate Rates & Format Snapshot` marca `valid: true` si la tasa es comercial (o `valid: false` y detiene el envío si `isReferenceOnly: true`).
  - `Send Daily BCCR Digest` envía el boletín diario con compra, venta, fuente y fecha.
  - `Log BCCR Sync in StockPilot` recibe `HTTP 201` y crea un registro `endpoint_code='WF-02'` en `external_api_logs`.

### 4.3 `WF-03` — Orquestación de Eliminación de Cuenta Ley N.° 8968 (`PENDIENTE DE EJECUCIÓN`)

> **Precaución:** Usar exclusivamente una cuenta de prueba dedicada, nunca una cuenta productiva ni el único `admin` de la empresa.

- **Preparación:**
  1. Definir `N8N_DELETION_WEBHOOK_URL` apuntando al webhook de `WF-03` y re-ejecutar `node backend/src/seeders/seedServiceAccount.js` para conceder `governance:manage` a `service_n8n`. (`PENDIENTE DE EJECUCIÓN`)
  2. Crear un usuario de prueba de un solo tenant y generar una solicitud de eliminación autenticada (`POST /api/v1/governance/deletion-requests`). (`PENDIENTE DE EJECUCIÓN`)
- **Ejecución:**
  1. Disparar `WF-03` con cabecera `x-n8n-secret` válida y cuerpo JSON `{ "requestId": <id>, "businessId": <businessId>, "identityVerifiedAt": "<ISO>", "retentionReason": "..." }`. (`PENDIENTE DE EJECUCIÓN`)
- **Resultados esperados:**
  - `Verify Identity & Retention Metadata` evalúa `authorized: true` y `readyToProcess: true`.
  - `Invoke PII Anonymization in Backend` recibe `HTTP 200` desde `POST /api/v1/governance/deletion-requests/:id/process`, anonimiza el usuario en BD y el backend envía el aviso de confirmación al correo **original** del titular registrando `NOTIFY_ACCOUNT_DELETION` (`notified: true`) en `audit_logs`.
  - `Record Auditable Closure Log` recibe `HTTP 201` y registra `endpoint_code='WF-03'` en `external_api_logs`.
  - `Notify Compliance Closure` envía el correo de cierre al responsable de cumplimiento.
- **Prueba negativa fail-closed:** Invocar el webhook de `WF-03` sin `x-n8n-secret` o con secreto incorrecto y verificar que `Identity Verified?` detiene el flujo (`readyToProcess: false`) sin invocar el backend. (`PENDIENTE DE EJECUCIÓN`)
