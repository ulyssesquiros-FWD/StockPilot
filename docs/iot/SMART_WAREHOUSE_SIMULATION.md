# Bodega Inteligente · Simulación Realista y Vigilancia Automatizada — StockPilot

## 1. Visión General y Principio de Aislamiento

El módulo **Smart Warehouse Simulation & Intelligent Monitoring** extiende el módulo IoT de StockPilot (`/api/v1/iot/warehouses/*` y `/bodega-inteligente`) para permitir demostraciones y operación completa **sin depender de hardware físico ESP32/HX711**.

> **Separación estricta de datos:** Todo evento, lectura, movimiento, balance o alerta generado por este módulo queda etiquetado con `source = 'simulation'` y reside en tablas simuladas independientes (`warehouse_sensor_readings`, `warehouse_simulated_balances`, `warehouse_simulated_movements`, `warehouse_agent_inspections`, `warehouse_notification_batches`), **sin modificar nunca** `inventory_balances` ni `inventory_movements` de producción.

---

## 2. Arquitectura por Adaptadores Desacoplada

La capa de captura de hardware se encapsula en [`backend/src/services/iot/hardware/`](../../backend/src/services/iot/hardware/):

1. [`HardwareAdapterInterface.js`](../../backend/src/services/iot/hardware/HardwareAdapterInterface.js): Define el contrato común (`normalizeWeightEvent`, `normalizeCameraEvent`) independiente del origen (`simulation` vs `physical`).
2. [`SimulationHardwareAdapter.js`](../../backend/src/services/iot/hardware/SimulationHardwareAdapter.js): Adaptador activo para operación en modo `SIMULACIÓN`. Reproduce los 11 escenarios operacionales y de falla usando pesos unitarios reales configurados en productos y calibraciones.
3. [`ESP32HardwareAdapter.js`](../../backend/src/services/iot/hardware/ESP32HardwareAdapter.js): Adaptador preparado para futura integración física (`ESP32 + HX711 + cámara QR/barras`). Reporta honestamente `connected: false`, `hardwareStatus: 'pending_physical_hardware'` y rechaza activar el modo físico mientras no exista dispositivo verificado.

---

## 3. Servicios Especializados

- [`WeightSensorService.js`](../../backend/src/services/iot/WeightSensorService.js): Calcula variación de masa usando `unit_weight_kg` o calibración activa; detecta estabilidad de lecturas HX711 y marca `weightAmbiguous = true` cuando la fracción supera `weight_tolerance_pct` **sin redondear silenciosamente**.
- [`CameraDetectionService.js`](../../backend/src/services/iot/CameraDetectionService.js): Valida SKUs y códigos QR/barras estrictamente dentro del catálogo de la empresa (`business_id`), identificando productos desconocidos o cámaras desconectadas.
- [`WarehouseAgentSupervisor.js`](../../backend/src/services/iot/WarehouseAgentSupervisor.js): Ejecuta verificación determinista coordinada reutilizando los perfiles de agentes (`AG-07` Monitoreo, `AG-01` Conciliación, `AG-06` Anomalías, `ORCH` Coordinador) únicamente ante cambios o anomalías (**cero consumo DeepSeek** en ciclos rutinarios), persistiendo evidencia en `warehouse_agent_inspections`.
- [`WarehouseMonitoringService.js`](../../backend/src/services/iot/WarehouseMonitoringService.js): Orquesta activación/desactivación por bodega, sesiones (`warehouse_monitoring_sessions`), lock anti-ciclos simultáneos (`inFlightCycles`), idempotencia por `correlation_id`, ejecución reproducible de escenarios y reinicio aislado (`confirmText = 'REINICIAR'`).
- [`WarehouseNotificationService.js`](../../backend/src/services/iot/WarehouseNotificationService.js): Emite resúmenes periódicos **únicamente cuando existen cambios** desde la última notificación (`dispatchPeriodicChangeSummary`), previene duplicados con `notification_key` único, transmite eventos en tiempo real vía [`warehouseEvents.js`](../../backend/src/services/iot/warehouseEvents.js) (SSE `/api/v1/iot/warehouses/stream`) y solo envía correo SMTP si `emailService.isSmtpConfigured()` está disponible.
- [`WarehouseReportService.js`](../../backend/src/services/iot/WarehouseReportService.js): Reutiliza `pdfReportService`, `excelReportService`, `csvReportService` y `reportStorageService` para exportar reportes específicos de bodega estampados con **`INFORME GENERADO EN MODO SIMULACIÓN`**.

---

## 4. Seguridad, RBAC y Endpoints (`/api/v1/iot/warehouses/*`)

- **Permisos:** `warehouse_monitoring:read` (`admin`, `manager`, `operator`, `auditor`), `warehouse_monitoring:manage` y `warehouse_monitoring:simulate` (`admin`, `manager`; bloqueados para `operator`, `auditor` y `purchasing`).
- **Aislamiento multiempresa:** Todas las consultas y descargas validan `req.tenantId` (`business_id`) desde sesión autenticada.
- **Migración:** [`202612150001-smart-warehouse-simulation.js`](../../backend/migrations/202612150001-smart-warehouse-simulation.js).
