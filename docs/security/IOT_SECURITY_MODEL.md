# Modelo de seguridad IoT

- **Autenticación del dispositivo:** cabecera `X-Device-Key`, almacenada como HMAC-SHA256 con `IOT_SHARED_PEPPER`.
- **Origen del evento (IOT-01):** lo fija el servidor. Con `X-Device-Key` siempre es `device_http`; desde el panel autenticado siempre `simulation`. Un `origin` enviado por el cliente se ignora (prueba en `security_p1_inventory_iot_concurrency`).
- **Revisión (IOT-02):** `reviewEvent` corre en una sola transacción con `LOCK.UPDATE`; la segunda aprobación concurrente recibe `409 EVENT_ALREADY_REVIEWED`.
- **Sin ajuste automático de stock:** los eventos quedan en `pending_review` hasta aprobación humana.
- **Idempotencia:** `event_key` único por empresa.
- **Alertas:** `alerts.device_event_id` vincula cada alerta con su evento.
- **Firmware:** `iot/firmware/esp32_stockpilot_pilot/` usa `WiFiClientSecure` con CA, contador de arranques en NVS dentro de `eventKey` y avanza `lastReportedKg` solo tras HTTP 200/201.

**Límite:** el firmware no se compiló ni se probó en hardware en esta fase.
