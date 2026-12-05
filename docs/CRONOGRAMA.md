# Cronograma de Ejecución y Entrega — StockPilot

> Plan de trabajo organizado hacia los dos hitos oficiales de entrega: **jueves 3 de diciembre de 2026 (Hito 1)** y **miércoles 9 de diciembre de 2026 (Hito 2)**.  
> Los estados reflejan estrictamente lo verificado en Git (`develop` en `adf933d`, `main` en `e1bdea5`), las suites de pruebas automatizadas y el trabajo actual en `feature/pre-entrega-completa`. Ninguna actividad externa no ejecutada se declara completada.

---

## Resumen de Hitos

| Hito | Fecha | Día | Alcance principal | Estado real al 2026-12-04 |
|---|---|---|---|---|
| **Hito 1** | 2026-12-03 | Jueves | Integración v1.1.0 + v1.2.0, 8 agentes IA y arquitectura multi-proveedor USD/CRC (`PR #7`, `#8`, `#9`, `#10`). | **Completado** *(verificado en Git)* |
| **Hito 2** | 2026-12-09 | Miércoles | Cierre de seguridad P0–P2, cuenta de servicio n8n, pruebas mock IA, navegación móvil, documentación de entrega sin referencias rotas, ejecuciones externas y cierre final. | **En progreso** *(código y documentación local listos; ejecuciones externas y datos de usuario pendientes)* |

---

## Fase 1 — Construcción Base, Integraciones Externas y Release v1.2.0 (Hacia el 3 de diciembre de 2026)

| Fecha | Día | Actividad | RF o HU | Entregable | Estado |
|---|---|---|---|---|---|
| 2026-11-23 | Lunes | Diseño de esquema relacional multiempresa (`business_id`), autenticación JWT, roles y catálogo inicial de productos/categorías | `RF-01`..`RF-07`, `HU-01`..`HU-04` | Migraciones MySQL, modelos Sequelize y endpoints `/api/v1/auth`, `/products`, `/categories` | **Completado** |
| 2026-11-25 | Miércoles | Implementación de escáner QR/código de barras, movimientos transaccionales (`ENTRY`, `EXIT`, `ADJUSTMENT`, `RETURN`), bloqueo de saldo negativo y Kardex | `RF-09`..`RF-17`, `HU-05`..`HU-08` | `movementService.js`, `scanRoutes.js`, `ScannerPage.jsx`, `MovementsPage.jsx`, `InventoryPage.jsx` | **Completado** |
| 2026-11-27 | Viernes | Desarrollo de alertas automáticas, proveedores, órdenes de reposición, reportes exportables y dashboards por rol | `RF-08`, `RF-18`..`RF-20`, `RF-25`, `HU-08`..`HU-10` | `alertEvaluator.js`, `AlertsPage.jsx`, `SuppliersPage.jsx`, `ReplenishmentOrdersPage.jsx`, `ReportsPage.jsx` | **Completado** |
| 2026-11-30 | Lunes | Implementación de Bodega Inteligente (simulador IoT, dispositivos, calibración, revisión humana), gobernanza Ley N.° 8968 y 3 workflows n8n | `RF-26`..`RF-31`, `HU-12`, `HU-15`..`HU-17` | `smartWarehouseService.js`, `governanceService.js`, `n8n/WF-01..03.json`, vistas IoT y gobernanza | **Completado** *(hardware físico fuera de alcance)* |
| 2026-12-02 | Miércoles | Integración de Open Food Facts, 8 agentes de IA (`AG-01`..`AG-08`), pruebas integrales y consolidación de la versión `v1.1.0` | `RF-22`..`RF-24`, `RF-32`, `HU-11`, `HU-14` | `agentService.js`, `openFoodFactsService.js`, `PR #7` (`f29d2d2`) | **Completado** |
| 2026-12-03 | Jueves | **HITO 1:** Integración de proveedor DeepSeek para los 8 agentes, arquitectura multi-proveedor USD/CRC (`PaginasWeb`, `Frankfurter`, legado `BCCR`) y liberación `v1.2.0` | `RF-21`, `RF-23`, `RF-24`, `HU-11`, `HU-13` | `exchangeRateService.js`, `qa_exchange_rates_multiprovider.integration.test.js`, `PR #8`, `#9`, `#10` (`2af626e`) | **Completado** |

---

## Fase 2 — Remediación de Seguridad, Validación Integral y Documentación (4 al 9 de diciembre de 2026)

| Fecha | Día | Actividad | RF o HU | Entregable | Estado |
|---|---|---|---|---|---|
| 2026-12-04 | Viernes | Auditoría pre-producción y remediación P0–P2: webhook n8n fail-closed, cookies HttpOnly, SMTP reset, invitaciones, traslados, reservas, RBAC granular, anti-inyección IA y reorganización modular | `RF-02`..`RF-05`, `RF-15`, `RF-23`, `RF-28`, `RF-30`, `RF-33`, `RF-34`, `HU-02`, `HU-03`, `HU-17`..`HU-19` | `PR #12` (`a46de9f`) y `PR #15` (`3988048`) integrados en `develop` y `main` con CI en verde | **Completado** |
| 2026-12-04 | Viernes | Prueba de correo de eliminación de cuenta hacia correo original + documentación inicial de entrega (Anteproyecto, Historias de Usuario, Cronograma, Libro de Marca, IA y Mockups) | `RF-01`..`RF-34`, `HU-01`..`HU-19` | `PR #17` (`adf933d` en `develop`) y `PR #18` (`e1bdea5` en `main`) con CI en verde | **Completado** |
| 2026-12-04 | Viernes | Endurecimiento `IOT_SHARED_PEPPER`, fixture de prueba de eliminación, seeder idempotente `seedServiceAccount.js`, validación estática n8n + runbooks (`n8n` e `IA`), mocks `invokeModel` (`AG-01`..`AG-08`), decisión RAG, menú móvil completo + pruebas, especificaciones de 6 pantallas, corrección de referencias RF/HU y `PENDIENTES_USUARIO.md` | `RF-01`..`RF-34`, `RNF-02`, `RNF-08`, `RNF-15`, `HU-11`, `HU-17` | Rama `feature/pre-entrega-completa` con suites backend, frontend, `lint` y `build` en verde | **Completado** *(sin commit/push hasta confirmación)* |
| 2026-12-05 | Sábado | Revisión y fusión del PR `feature/pre-entrega-completa -> develop` y completado de datos `[PENDIENTE: usuario]` (portada académica, Pantone/ICC si aplica) | `RF-01`..`RF-34` | PR revisado y campos `[PENDIENTE: usuario]` completados en `docs/PENDIENTES_USUARIO.md` | **Pendiente** |
| 2026-12-06 | Domingo | Ejecución en vivo de `docs/n8n/RUNBOOK_PRUEBA.md` (instancia real n8n) y `docs/agents/RUNBOOK_IA_REAL.md` (`AI_ENABLED=true` con llave real del usuario) | `RF-23`, `RF-24`, `RF-28`, `HU-11` | Evidencia de ejecución real de `WF-01..03` y `AG-01..08` con `origin: "provider"` | **PENDIENTE DE EJECUCIÓN** |
| 2026-12-07 | Lunes | Monitoreo de tipo de cambio USD/CRC post-cambio BCCR (4 dic 2026) e inspección visual interactiva en navegador móvil real (`375px`/`390px`) | `RF-21`, `RNF-08`, `HU-13` | Evidencia de tasas reales post-transición y QA visual móvil en navegador | **Pendiente** |
| 2026-12-08 | Martes | Ensayo general de demostración, revisión legal de borradores de Privacidad/Términos y preparación de fusión final `develop -> main` | `RF-29`, `HU-01`..`HU-19` | Guion de demostración y verificación final de CI en `main` | **Pendiente** |
| 2026-12-09 | Miércoles | **HITO 2 (Entrega Final):** Entrega oficial del repositorio, documentación formal y demostración del sistema | `RF-01`..`RF-34`, `HU-01`..`HU-19` | Paquete final entregado desde `main` | **Pendiente** |

---

## Notas de Transparencia

- La integración con **hardware IoT físico real (ESP32, HX711, cámara)** queda **fuera de alcance** hasta nuevo aviso y conserva su estado `pending_physical_hardware`.
- Ningún paso de los runbooks externos (`n8n` en vivo e `IA` con llave real) se marca como completado hasta que el usuario lo ejecute en su entorno con credenciales reales.
