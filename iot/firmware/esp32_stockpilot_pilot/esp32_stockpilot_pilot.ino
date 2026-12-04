/**
 * StockPilot Smart Warehouse — Hardened ESP32 + HX711 + TLS Firmware
 * Features:
 *  - TLS certificate pinning / Root CA validation (WiFiClientSecure)
 *  - Non-volatile NVS boot counter in eventKey preventing replay collisions after reboot
 *  - Bounded ring buffer queue; lastReportedKg advances ONLY after HTTP 200/201 confirmation
 */
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <Preferences.h>
#include <HX711.h>
#include "config.h"

#define LOADCELL_DOUT_PIN 16
#define LOADCELL_SCK_PIN  4

HX711 scale;
Preferences prefs;

uint32_t bootCount = 0;
uint32_t eventSequence = 0;
float lastReportedKg = -1.0;

struct PendingReading {
  char eventKey[64];
  float weightBeforeKg;
  float weightValueKg;
  bool occupied;
};

const size_t MAX_QUEUE = 12;
PendingReading readingQueue[MAX_QUEUE];
size_t queueHead = 0;
size_t queueTail = 0;
size_t queueCount = 0;

void enqueueReading(const char* eventKey, float beforeKg, float valueKg) {
  if (queueCount >= MAX_QUEUE) {
    // Drop oldest sample to preserve ring buffer integrity
    queueHead = (queueHead + 1) % MAX_QUEUE;
    queueCount--;
  }
  PendingReading& slot = readingQueue[queueTail];
  snprintf(slot.eventKey, sizeof(slot.eventKey), "%s", eventKey);
  slot.weightBeforeKg = beforeKg;
  slot.weightValueKg = valueKg;
  slot.occupied = true;
  queueTail = (queueTail + 1) % MAX_QUEUE;
  queueCount++;
}

bool sendReadingHttps(const PendingReading& item) {
  if (WiFi.status() != WL_CONNECTED) return false;

  WiFiClientSecure secureClient;
  secureClient.setCACert(STOCKPILOT_ROOT_CA_PEM);

  HTTPClient http;
  if (!http.begin(secureClient, STOCKPILOT_IOT_ENDPOINT)) {
    return false;
  }

  http.setTimeout(8000);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Key", STOCKPILOT_DEVICE_API_KEY);

  String body = "{";
  body += "\"deviceCode\":\"" + String(STOCKPILOT_DEVICE_CODE) + "\",";
  body += "\"eventKey\":\"" + String(item.eventKey) + "\",";
  body += "\"weightBeforeKg\":" + String(item.weightBeforeKg, 3) + ",";
  body += "\"weightValueKg\":" + String(item.weightValueKg, 3);
  body += "}";

  int httpCode = http.POST(body);
  http.end();

  // Only confirm success on 200 OK (idempotent replay) or 201 Created
  return (httpCode == 200 || httpCode == 201);
}

void flushPendingQueue() {
  while (queueCount > 0) {
    PendingReading& front = readingQueue[queueHead];
    if (!sendReadingHttps(front)) {
      break;
    }
    lastReportedKg = front.weightValueKg;
    front.occupied = false;
    queueHead = (queueHead + 1) % MAX_QUEUE;
    queueCount--;
  }
}

void setup() {
  Serial.begin(115200);
  prefs.begin("stockpilot", false);
  bootCount = prefs.getUInt("boot_cnt", 0) + 1;
  prefs.putUInt("boot_cnt", bootCount);

  scale.begin(LOADCELL_DOUT_PIN, LOADCELL_SCK_PIN);
  scale.set_scale(HX711_CALIBRATION_FACTOR);
  scale.tare();

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  uint8_t attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 30) {
    delay(500);
    attempts++;
  }
}

void loop() {
  flushPendingQueue();

  if (scale.is_ready()) {
    float currentKg = scale.get_units(5) / 1000.0;
    if (currentKg < 0) currentKg = 0.0;

    if (lastReportedKg < 0) {
      lastReportedKg = currentKg;
    }

    float delta = fabs(currentKg - lastReportedKg);
    if (delta >= MIN_DELTA_KG) {
      eventSequence++;
      char keyBuf[64];
      snprintf(keyBuf, sizeof(keyBuf), "%s-b%lu-%lu",
               STOCKPILOT_DEVICE_CODE,
               (unsigned long)bootCount,
               (unsigned long)eventSequence);

      enqueueReading(keyBuf, lastReportedKg, currentKg);
      flushPendingQueue();
    }
  }

  delay(2000);
}
