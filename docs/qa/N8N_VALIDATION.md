# Validación de Workflows n8n — StockPilot v1.1

- **Fecha de auditoría:** 2026-11-30
- **Archivos auditados:**
  - `n8n/WF-01-alerta-stock-critico.json`
  - `n8n/WF-02-resumen-tipo-cambio-bccr.json`
  - `n8n/WF-03-solicitud-eliminacion-cuenta.json`
- **Entorno local detectado:** `n8n` CLI (`C:\Users\dell5\AppData\Roaming\npm\n8n.ps1`) y `docker` presentes en el equipo, **sin instancia activa ni credenciales SMTP configuradas durante esta corrida QA**.

---

## 1. Transparencia del Alcance Validado

- **Validado ahora (verificado con pruebas automatizadas en `qa_external_integrations.integration.test.js`):**
  - Validez sintáctica JSON y estructura de nodos/conexiones (`n8n` schema v1).
  - Ausencia total de secretos, JWTs o contraseñas quemadas (todas las credenciales usan `$env.*`).
  - Alineación exacta con las rutas reales del backend Express (`/api/v1/alerts`, `/api/v1/integrations/bccr/refresh`, `/api/v1/governance/deletion-requests/:id/process`, `/api/v1/integrations/n8n-log`).
  - Callback de trazabilidad `POST /api/v1/integrations/n8n-log` validado contra MySQL `9.3.0` (`external_api_logs`).
- **Pendiente de ejecución en vivo:** Importación y ejecución real dentro de un servidor n8n en marcha con servidor SMTP y secretos (`STOCKPILOT_API_TOKEN`, `N8N_WEBHOOK_SECRET`, `ALERT_SENDER_EMAIL`, `ALERT_RECIPIENT_EMAIL`) configurados.

---

## 2. Defectos Detectados y Corregidos en los JSON de n8n

| Workflow | Hallazgo en auditoría | Corrección aplicada |
|---|---|---|
| `WF-01` | El nodo JS leía `a.alertType` y buscaba `'iot_pending'`, mientras el backend devuelve `a.type` con valor `'iot_review'` (y soporta `data.items` o arreglo en `data`). Además los nodos HTTP carecían de reintentos y timeout en callback. | Actualizado filtro a `a.type \|\| a.alertType` incluyendo `'iot_review'`, agregado `retryOnFail: true`, `maxTries: 3`, `waitBetweenTries: 2000` y `timeout: 10000`. |
| `WF-02` | Los nodos HTTP no tenían política de reintento (`retryOnFail`) ni timeout explícito en el nodo de log. | Agregados `retryOnFail: true`, `maxTries: 3`, `waitBetweenTries: 2000` y `timeout: 10000`. |
| `WF-03` | Los nodos HTTP (`process` y `n8n-log`) tenían `options: {}` sin `timeout` ni reintentos. | Agregados `timeout: 15000` / `10000` y política de reintentos (`retryOnFail: true`, `maxTries: 3`, `waitBetweenTries: 2000`). |

---

## 3. Variables de Entorno Requeridas en n8n y Guía de Importación

### Variables requeridas en n8n (nunca quemadas en JSON)
- `STOCKPILOT_API_URL` (ej. `https://api.tudominio.com` o `http://localhost:4000`)
- `STOCKPILOT_API_TOKEN` (JWT de servicio o cuenta técnica autorizada)
- `N8N_WEBHOOK_SECRET` (debe coincidir con `N8N_WEBHOOK_SECRET` en `backend/.env`)
- `ALERT_SENDER_EMAIL` y `ALERT_RECIPIENT_EMAIL` (junto con credencial SMTP configurada en n8n)

### Pasos exactos de importación
1. Iniciar n8n con las variables de entorno anteriores configuradas.
2. En la interfaz de n8n ir a **Workflows -> Import from File** e importar en orden:
   - `n8n/WF-01-alerta-stock-critico.json`
   - `n8n/WF-02-resumen-tipo-cambio-bccr.json`
   - `n8n/WF-03-solicitud-eliminacion-cuenta.json`
3. Asociar la credencial SMTP en los nodos `emailSend` de los tres flujos.
4. Ejecutar una prueba manual (**Test Workflow**) y confirmar la aparición del registro `provider = 'n8n'` en `GET /api/v1/integrations/logs`.
5. Activar los triggers (`active: true`) una vez verificado el envío de correo y la respuesta HTTP `200/201`.

- **Estado oficial n8n:** **`Implementado`** (JSONs validados, corregidos y callback probado; importación y ejecución en vivo en servidor n8n pendientes de entorno/credenciales SMTP).
