# Reporte de Validación — Smart Warehouse Simulation & Intelligent Monitoring (`2026-12-15`)

> **Fecha de verificación:** 15 de diciembre de 2026 (`2026-12-15`)  
> **Rama:** `feature/smart-warehouse-simulation`  
> **Transparencia:** Todo el ciclo de vigilancia, lectura de báscula, detección de cámara, validación multi-agente, inventario aislado y reportes se ejecutó y validó **en modo `SIMULACIÓN`** sin conexión a hardware físico ESP32/HX711 (`pending_physical_hardware`).

---

## 1. Resumen de Verificaciones Automatizadas y Migración

| Verificación | Entorno | Resultado | Conteo exacto |
|---|---|---|---|
| **Migración MySQL idempotente (`db:migrate`)** | MySQL local (`development`) | **PASS** | `202612150001-smart-warehouse-simulation` migrada (`0.837 s`); 2da corrida `"already up to date"` |
| **Suite Smart Warehouse (`smart_warehouse_simulation.integration.test.js`)** | Express + Supertest + Sequelize | **PASS** | **`5/5` bloques / 22 escenarios cubiertos** (`5.992 s` dentro de corrida completa) |
| **Frontend Smart Warehouse (`smartWarehouseSimulation.test.jsx`)** | Jest + RTL (`jsdom`) | **PASS** | **2/2 escenarios UI aprobados** (`0` regresiones) |
| **Backend completo (`npm --prefix backend test`)** | SQLite en memoria + Supertest | **PASS** | **`30/30` suites, `142/142` pruebas** (`193.591 s`) |
| **Frontend completo (`npm run test:frontend`)** | Jest + RTL (`jsdom`) | **PASS** | **`17/17` suites, `100/100` pruebas** (`17.366 s`) |
| **Linter y Build (`npm run lint`, `npm run build`)** | `oxlint` + Vite `v8.4.1` | **PASS** | `0` errores, build limpio (`1.74 s`) |

---

## 2. Cobertura de las 22 Pruebas Obligatorias

1. **Activación de vigilancia (`POST /warehouses/:id/activate`):** crea sesión activa en `warehouse_monitoring_sessions` y actualiza `operating_mode = 'simulation'`.
2. **Desactivación de vigilancia (`POST /warehouses/:id/deactivate`):** detiene temporizadores, registra usuario/duración y limpia `nextCycleAt`/`nextNotificationAt`.
3. **Detención de ciclos al desactivar:** `/cycle` y `/simulate-scenario` retornan `HTTP 409 MONITORING_INACTIVE`; conteo de `warehouse_sensor_readings` sin cambios; `/notifications/dispatch` retorna `dispatched: false`.
4. **Inicio de ciclos al activar:** `nextCycleAt` programado y ciclo `/cycle` ejecutado con resultado persistido.
5. **Generación de lecturas de peso:** persistencia de `reading_type = 'weight'` con peso previo, actual, delta, peso unitario y calidad.
6. **Generación de detecciones de cámara:** persistencia de `reading_type = 'camera'` con SKU, dirección, unidades y confianza.
7. **Correlación de eventos:** `correlation_id` vincula ambas lecturas, el movimiento simulado y las inspecciones de agentes.
8. **Cálculo de cantidades y no redondeo ambiguo:** `irregular_weight` preserva `weight_ambiguous = true` y asigna `validation_status = 'requires_review'` sin redondear silenciosamente.
9. **Detección de discrepancias y errores de dispositivos:** escenarios `weight_camera_discrepancy`, `unknown_product`, `camera_disconnected` y `sensor_disconnected` clasificados correctamente y con alerta activa `[SIMULACIÓN]`.
10. **Ejecución y registro de agentes:** `AG-07`, `AG-01`, `AG-06` y `ORCH` persistidos en `warehouse_agent_inspections`.
11. **Prevención de movimientos duplicados:** segundo envío con igual `correlationId` devuelve `duplicatePrevented: true`, `stockModified: false`.
12. **Separación real vs simulado:** `products.stock` e `inventory_movements` de producción idénticos antes y después de entradas, salidas y discrepancias simuladas.
13. **Notificación únicamente con cambios:** `POST /notifications/dispatch` genera lote `Cambios detectados` agrupado tras movimientos reales simulados.
14. **Ausencia de notificaciones en períodos sin cambios:** ciclos `stable_no_change` o períodos vacíos retornan `{ dispatched: false, reason: 'no_changes' }`.
15. **Prevención de notificaciones duplicadas:** llamadas consecutivas en la misma ventana no duplican lotes ni re-notifican eventos ya incluidos.
16. **Reportes específicos por bodega:** generación y descarga autenticada en formatos `PDF`, `XLSX` y `CSV` válidos.
17. **Identificación de modo simulación en reportes:** estampa explícita `INFORME GENERADO EN MODO SIMULACIÓN` verificada dentro de `PDF` y `CSV` (y en metadata/resumen ejecutivo de `XLSX`).
18. **Reinicio aislado de datos simulados:** requiere `confirmText = 'REINICIAR'`, limpia eventos/saldos simulados de la bodega y conserva intacto el stock físico real.
19. **Aislamiento multiempresa:** tenant secundario recibe `404` sobre dashboard, activación y reportes de otro tenant.
20. **Protección RBAC:** `operator` y `auditor` solo lectura (`403` en activar/simular); `purchasing` obtiene `403` en todo el módulo.
21. **Operación sin conexión al hardware:** `operatingMode: 'physical'` rechazado explícitamente (`400 PHYSICAL_HARDWARE_UNAVAILABLE`); toda la simulación opera sin hardware conectado.
22. **Conservación de registros históricos:** historial de sesiones (`startedBy`, `stoppedBy`, `durationSeconds`, `cyclesExecuted`) preservado tras desactivar vigilancia.
