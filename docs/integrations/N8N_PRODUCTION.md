# StockPilot — Integración n8n en Producción (`N8N_PRODUCTION`)

## 1. Arquitectura de Seguridad y Cuenta de Servicio

StockPilot desacopla las automatizaciones de n8n mediante autenticación dedicada de mínimo privilegio y bitácora auditable:

- **Cuenta de servicio MySQL (`seedServiceAccount.js`):** `userId = 8`, `businessId = 1`, rol `service_n8n` con permisos exclusivamente de lectura de alertas y ejecución/bitácora de integraciones (`alerts:read`, `integrations:read`, `integrations:execute`). `governance:manage` permanece deshabilitado hasta activar explícitamente `WF-03`.
- **Variables configuradas en `stockpilot-backend` (Railway):**
  - `N8N_SERVICE_API_KEY` (64 caracteres hexadecimales aleatorios)
  - `N8N_WEBHOOK_SECRET` (48 caracteres hexadecimales aleatorios)
  - `N8N_SERVICE_USER_ID=8`
  - `N8N_SERVICE_BUSINESS_ID=1`
- **Almacenamiento seguro local de claves:** `C:\Users\dell5\.stockpilot-n8n-secrets.txt` (solo lectura/escritura para el usuario actual de Windows, nunca en Git).

---

## 2. Estado de las Pruebas Realizadas

### A. Lado Backend Productivo (Railway HTTPS) — **VERIFICADO EN VIVO (`PASS`)**
- `GET https://stockpilot-backend-production-f1497fbb.up.railway.app/api/v1/alerts?status=active` autenticado con cabecera `x-stockpilot-service-key`: **`200 OK`** (`6` alertas activas leídas correctamente).
- `POST https://stockpilot-backend-production-f1497fbb.up.railway.app/api/v1/integrations/n8n-log` autenticado con `x-n8n-secret` (evento `audit_1797389897896`, workflow `WF-01`, `outcome: success`): **`201 Created`**.
- `GET /api/v1/integrations/status` reporta `N8N` con `configured: true`, **`status: "connected"`**, protección anti-replay de `300s` y último registro persistido en `external_api_logs` (`id = 7`).

### B. Instancia Local de n8n (`http://127.0.0.1:5678`) — **VERIFICADA CON AJUSTE PENDIENTE DE ENTORNO (`PENDING`)**
- En el equipo local corre `n8n` escuchando en el puerto `5678` con el workflow activo `Pct2r4wHVk7ktb1q` (`WF-03 - Orquestación de Eliminación de Cuenta (Ley 8968)`), que agrupa los disparadores y rutas de `WF-01` (`webhook/stockpilot-critical-stock`), `WF-02` y `WF-03` (`webhook/stockpilot-account-deletion`), además de nodos Gmail OAuth2 configurados.
- **Resultado de ejecución controlada real (`id = 148`):** El webhook `POST http://127.0.0.1:5678/webhook/stockpilot-critical-stock` respondió **`200 OK`** (`{"message":"Workflow was started"}`), pero el nodo `Fetch Active Alerts (Backend API)` falló con **`ExpressionError: access to env vars denied`** porque el proceso actual de `n8n` en escritorio fue iniciado sin `N8N_BLOCK_ENV_ACCESS_IN_NODE=false` ni las variables de Railway cargadas en su sesión.

---

## 3. Cómo Completar la Ejecución End-to-End desde n8n Local para la Exposición

1. Detener la sesión anterior de `n8n` en escritorio (si estaba abierta sin variables).
2. Ejecutar el lanzador incluido en el repositorio:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\n8n\start-local-n8n-railway.ps1
   ```
   Este script lee los secretos únicamente desde `$env:USERPROFILE\.stockpilot-n8n-secrets.txt`, establece `N8N_BLOCK_ENV_ACCESS_IN_NODE=false` y configura `STOCKPILOT_API_URL=https://stockpilot-backend-production-f1497fbb.up.railway.app`.
3. Abrir `http://127.0.0.1:5678` y ejecutar manualmente un flujo `WF-01` o `WF-02` para confirmar ejecución en verde con origen Railway.
