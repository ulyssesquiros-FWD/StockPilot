# StockPilot IoT Architecture & Security Overview

- **Firmware**:
  - `iot/firmware/esp32_stockpilot_pilot/`: Hardened ESP32 + HX711 sketch with `WiFiClientSecure` root CA pinning, non-volatile `Preferences` boot counter in `eventKey`, and bounded ring buffer confirming delivery only after HTTP 200/201.
  - `iot/firmware/esp32_hx711_pilot/`: Initial pilot reference sketch kept for traceability.
- **Secrets**: Copy `config.example.h` to `config.h` locally; `iot/**/config.h` is ignored in `.gitignore`.
- **Security model**: Device HTTP requests authenticate with `X-Device-Key` (HMAC-SHA256 hashed server-side using `IOT_SHARED_PEPPER`), server forces `eventOrigin = 'device_http'`, and `event_key` uniqueness is scoped per `(business_id, event_key)`.
