# Bodega Inteligente IoT — Piloto Controlado

## Arquitectura de Seguridad y Flujo de Datos

1. **Hardware del piloto:** `ESP32` + amplificador `HX711` + celda de carga (`5 kg`) en un compartimento de estantería, más apoyo opcional de cámara para lectura de QR/evidencia.
2. **Aislamiento:** El microcontrolador **nunca** se conecta a MySQL. Envía lecturas estabilizadas por HTTP/HTTPS a `POST /api/v1/iot/events` autenticándose con `X-Device-Key` (cuyo hash HMAC se almacena en `iot_devices.api_key_hash`).
3. **Estabilización y calibración:** El backend promedia lecturas consecutivas, aplica la calibración vigente en `sensor_calibrations`, evalúa el umbral mínimo de cambio y estima unidades/confianza.
4. **Revisión humana obligatoria:** Los eventos quedan en estado `pending_review` sin alterar `inventory_balances`. Un encargado o administrador aprueba (`POST /api/v1/iot/events/:id/review` con `action: "approve"` -> ejecuta transacción en MySQL) o rechaza (`action: "reject"` -> descarta sin modificar existencias).
