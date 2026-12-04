// Rename this file to config.h (NEVER commit config.h to Git)
#pragma once

#define WIFI_SSID "YOUR_CORP_WIFI_SSID"
#define WIFI_PASSWORD "YOUR_CORP_WIFI_PASSWORD"

// Must be HTTPS in production
#define STOCKPILOT_IOT_ENDPOINT "https://api.example.com/api/v1/iot/events"
#define STOCKPILOT_DEVICE_CODE "ESP32-BODEGA-01"
#define STOCKPILOT_DEVICE_API_KEY "REPLACE_WITH_PROVISIONED_X_DEVICE_KEY"

#define HX711_CALIBRATION_FACTOR 2280.0
#define MIN_DELTA_KG 0.08

// PEM Root CA certificate used by WiFiClientSecure::setCACert
static const char* STOCKPILOT_ROOT_CA_PEM = R"EOF(
-----BEGIN CERTIFICATE-----
REPLACE_WITH_PRODUCTION_CA_CERT
-----END CERTIFICATE-----
)EOF";
