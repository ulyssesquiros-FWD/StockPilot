# Validación de Bodega Inteligente en Modo Simulación — StockPilot v1.1

- **Fecha de validación:** 2026-11-30
- **Estado de hardware físico:** **`Pendiente de hardware`** (ESP32, HX711, celda de carga y cámara física aún no han llegado; **ninguna prueba física ni calibración con pesas reales ha sido ejecutada ni declarada**).
- **Estado de arquitectura software + simulador:** **`Validado (modo simulación)`** contra MySQL `9.3.0` (`backend/src/tests/qa_iot_simulation.integration.test.js`).

---

## 1. Separación Estricta entre Simulación y Hardware Físico

- Se incorporó la migración incremental `backend/migrations/202611300001-add-iot-simulation-metadata.js` agregando las columnas `event_origin` (`simulation` | `hardware`) y `simulation_scenario` en `device_events`.
- Todo evento generado desde el simulador web, las semillas o pruebas piloto se almacena y expone explícitamente con **`origin: "simulation"`** e insignia visible **`simulation`** en:
  - `SmartWarehousePage.jsx` (`MODO SIMULACIÓN · HARDWARE FÍSICO PENDIENTE`)
  - `IoTEventReviewPage.jsx` (badge `simulation` + nombre del escenario)
  - `SensorCalibrationPage.jsx` (`CALIBRACIÓN SIMULADA · HARDWARE FÍSICO PENDIENTE` + corrección de lectura camelCase `unitWeightKg` / `minChangeThresholdKg`)
  - `AG-07` (`Analista de Bodega Inteligente`, que identifica explícitamente `[simulation]` en su informe).

---

## 2. Escenarios Simulados Validados en MySQL 9.3.0

| Escenario (`simulationScenario`) | Comportamiento verificado | Confianza calculada | Impacto automático en stock |
|---|---|---|---|
| `stable_exit` | Delta negativo estable + QR coincidente -> `pending_review` con unidades estimadas | `>= 0.90` | **No** (hasta aprobación humana) |
| `stable_entry` | Delta positivo estable + QR coincidente -> `pending_review` | `>= 0.90` | **No** |
| `unstable_reading` | Dispersión de lecturas `> 0.03 kg` -> `stable: false`, alerta de lectura inestable | `<= 0.45` | **No** |
| `unknown_code` | QR/barras inexistente en catálogo -> `productId: null`, alerta código desconocido; aprobar sin producto devuelve `400` | `<= 0.25` | **No** |
| `reading_conflict` | Código visual de otro producto distinto al calibrado en el estante -> `conflictDetected: true` | `<= 0.40` | **No** |
| `device_disconnected` | Marca el nodo en `offline`, registra evento con confianza `0` y crea alerta `iot_review` | `0.00` | **No** |

---

## 3. Flujo de Revisión Humana y Correcciones Realizadas

- **Aprobación humana (`action: 'approve'`):** Invoca `movementService.createMovement` con `source: 'iot'` y clave de idempotencia `iot-approve-${event.id}`, actualiza `inventory_balances`, crea registro en `inventory_movements` y resuelve **únicamente** la alerta `iot_review` correspondiente a `event.event_code` (corrección de v1.1 para no cerrar alertas de otros eventos pendientes).
- **Rechazo humano (`action: 'reject'`):** Marca el evento como `rejected`, registra auditoría `REJECT_IOT_EVENT`, resuelve la alerta específica y **no altera existencias**.
- **Integración con `AG-07`:** Verificada ejecución del agente leyendo eventos simulados reales desde MySQL sin modificar existencias.

---

## 4. Pendiente cuando Llegue el Hardware Físico

1. Flashear firmware ESP32 con `X-Device-Key` (autenticación HMAC-SHA256) y `origin: 'hardware'`.
2. Realizar calibración física de celda de carga HX711 con pesos patrón certificados.
3. Validar deriva térmica, ruido real de vibración y latencia Wi-Fi en estantería real.
4. Capturar evidencia real de cámara/QR del prototipo físico.
