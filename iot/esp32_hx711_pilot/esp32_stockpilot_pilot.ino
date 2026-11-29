/**
 * StockPilot — Piloto de Bodega Inteligente (ESP32 + HX711 + Celda de carga)
 * Regla arquitectónica: El ESP32 NUNCA se conecta directamente a MySQL.
 * Envía lecturas estabilizadas vía HTTPS hacia POST /api/v1/iot/events con X-Device-Key.
 */

#include <WiFi.h>
#include <HTTPClient.h>
#include "HX711.h"

const char* WIFI_SSID = "CONFIGURAR_WIFI_SSID";
const char* WIFI_PASS = "CONFIGURAR_WIFI_PASS";
const char* API_URL   = "https://tu-backend-stockpilot.example.com/api/v1/iot/events";
const char* DEVICE_CODE = "ESP32-BODEGA-01";
const char* DEVICE_API_KEY = "CONFIGURAR_X_DEVICE_KEY";

const int LOADCELL_DOUT_PIN = 16;
const int LOADCELL_SCK_PIN  = 4;
const float CALIBRATION_FACTOR = 420.0; // Ajustar según celda de carga de 5 kg
const float CHANGE_THRESHOLD_KG = 0.080;

HX711 scale;
float lastReportedKg = 0.0;
unsigned long eventSeq = 0;

void setup() {
  Serial.begin(115200);
  scale.begin(LOADCELL_DOUT_PIN, LOADCELL_SCK_PIN);
  scale.set_scale(CALIBRATION_FACTOR);
  scale.tare();

  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
  }
  lastReportedKg = scale.get_units(5);
}

void loop() {
  float r1 = scale.get_units(3);
  delay(200);
  float r2 = scale.get_units(3);
  delay(200);
  float r3 = scale.get_units(3);

  float spread = max(r1, max(r2, r3)) - min(r1, min(r2, r3));
  float avgKg = (r1 + r2 + r3) / 3.0;

  if (spread <= 0.030 && fabs(avgKg - lastReportedKg) >= CHANGE_THRESHOLD_KG) {
    eventSeq++;
    if (WiFi.status() == WL_CONNECTED) {
      HTTPClient http;
      http.begin(API_URL);
      http.addHeader("Content-Type", "application/json");
      http.addHeader("X-Device-Key", DEVICE_API_KEY);

      String eventKey = String(DEVICE_CODE) + "-" + String(millis()) + "-" + String(eventSeq);
      String payload = String("{") +
        "\"deviceCode\":\"" + DEVICE_CODE + "\"," +
        "\"eventKey\":\"" + eventKey + "\"," +
        "\"weightBeforeKg\":" + String(lastReportedKg, 3) + "," +
        "\"weightValueKg\":" + String(avgKg, 3) + "," +
        "\"readings\":[" + String(r1, 3) + "," + String(r2, 3) + "," + String(r3, 3) + "]" +
      "}";

      int code = http.POST(payload);
      Serial.printf("Event sent -> HTTP %d\n", code);
      http.end();
    }
    lastReportedKg = avgKg;
  }

  delay(2000);
}
