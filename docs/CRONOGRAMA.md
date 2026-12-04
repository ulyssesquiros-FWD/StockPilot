# Cronograma de Ejecución y Entrega — StockPilot

> Plan de trabajo organizado hacia los dos hitos oficiales de entrega: **jueves 3 de diciembre de 2026 (Hito 1)** y **miércoles 9 de diciembre de 2026 (Hito 2)**.  
> Las actividades completadas reflejan historial verificado en Git (`develop` hasta `3988048`) y trabajo ejecutado el 4 de diciembre de 2026 en la rama `docs/anteproyecto-entrega`. Las actividades posteriores al 4 de diciembre de 2026 se marcan honestamente como **Pendiente** hasta su verificación.

---

## Resumen de Hitos

| Hito | Fecha | Día | Alcance principal | Estado al 2026-12-04 |
|---|---|---|---|---|
| **Hito 1** | 2026-12-03 | Jueves | Integración v1.1.0 + v1.2.0, 8 agentes IA con DeepSeek en vivo y arquitectura multi-proveedor USD/CRC (`PR #7`, `#8`, `#9`, `#10`). | **Completado** |
| **Hito 2** | 2026-12-09 | Miércoles | Cierre de remediación de seguridad P0–P2, prueba de correo de eliminación, documentación formal de entrega, auditoría IA/mockups, QA final y defensa/despliegue. | **En progreso** |

---

## Fase 1 — Construcción Base, Integraciones Externas y Release v1.2.0 (Hacia el 3 de diciembre de 2026)

| Fecha | Día | Actividad | RF o HU | Entregable | Estado |
|---|---|---|---|---|---|
| 2026-11-23 | Lunes | Diseño de esquema relacional multiempresa (`business_id`), autenticación JWT, roles y catálogo inicial de productos/categorías | `RF-01`..`RF-07`, `HU-01`..`HU-04` | Migraciones MySQL, modelos Sequelize y endpoints `/api/v1/auth`, `/products`, `/categories` | **Completado** |
| 2026-11-25 | Miércoles | Implementación de escáner QR/código de barras, movimientos transaccionales (`ENTRY`, `EXIT`, `ADJUSTMENT`, `RETURN`), bloqueo de saldo negativo y Kardex | `RF-09`..`RF-17`, `HU-05`..`HU-08` | `movementService.js`, `scanRoutes.js`, `ScannerPage.jsx`, `MovementsPage.jsx`, `InventoryPage.jsx` | **Completado** |
| 2026-11-27 | Viernes | Desarrollo de alertas automáticas, proveedores, órdenes de reposición, reportes exportables y dashboards por rol | `RF-08`, `RF-18`..`RF-20`, `RF-25`, `HU-08`..`HU-10` | `alertEvaluator.js`, `AlertsPage.jsx`, `SuppliersPage.jsx`, `ReplenishmentOrdersPage.jsx`, `ReportsPage.jsx` | **Completado** |
| 2026-11-30 | Lunes | Implementación de Bodega Inteligente (simulador IoT, dispositivos, calibración, revisión humana), gobernanza Ley N.° 8968 y 3 workflows n8n | `RF-26`..`RF-31`, `HU-12`, `HU-15`..`HU-17` | `iotService.js`, `governanceService.js`, `n8n/WF-01..03.json`, vistas IoT y gobernanza | **Completado** *(hardware ESP32 físico pendiente)* |
| 2026-12-02 | Miércoles | Integración de Open Food Facts, 8 agentes de IA (`AG-01`..`AG-08`), pruebas integrales y consolidación de la versión `v1.1.0` | `RF-22`..`RF-24`, `RF-32`, `HU-11`, `HU-14` | `agentService.js`, `openFoodFactsService.js`, `PR #7` (`release/v1.1.0`, commit `f29d2d2`) | **Completado** |
| 2026-12-03 | Jueves | **HITO 1:** Validación en vivo de proveedor DeepSeek para los 8 agentes, arquitectura multi-proveedor USD/CRC (`PaginasWeb`, `Frankfurter`, legado `BCCR`) y liberación `v1.2.0` | `RF-21`, `RF-23`, `RF-24`, `HU-11`, `HU-13` | `exchangeRateService.js`, `qa_exchange_rates_multiprovider.integration.test.js`, `PR #8`, `PR #9`, `PR #10` (`2af626e`) | **Completado** |

---

## Fase 2 — Auditoría Pre-Producción, Remediación de Seguridad y Documentación de Entrega (4 al 9 de diciembre de 2026)

| Fecha | Día | Actividad | RF o HU | Entregable | Estado |
|---|---|---|---|---|---|
| 2026-12-04 | Viernes | Auditoría integral pre-producción y remediación P0–P2: webhook n8n fail-closed, cookies HttpOnly, SMTP reset, invitaciones, traslados atómicos, reservas, RBAC granular, anti-inyección IA, reorganización modular y CI verde | `RF-02`..`RF-05`, `RF-15`, `RF-23`, `RF-28`, `RF-30`, `RF-33`, `RF-34`, `HU-02`, `HU-03`, `HU-17`..`HU-19` | `PR #12` (`a46de9f`) y `PR #15` (`3988048`) integrados en `develop` y `main` con CI en verde | **Completado** |
| 2026-12-04 | Viernes | Prueba de integración de correo de eliminación de cuenta hacia el correo ORIGINAL del titular y bitácora `NOTIFY_ACCOUNT_DELETION` (`notified=true`) | `RF-30`, `RF-31`, `HU-17` | `backend/src/tests/account_deletion_email.integration.test.js` + suite completa `23/23` suites / `81/81` tests en verde | **Completado** *(sin commit/push hasta confirmación)* |
| 2026-12-04 | Viernes | Redacción de documentación formal de entrega: Anteproyecto, Historias de Usuario, Cronograma, Libro de Marca, verificación de agentes IA y auditoría móvil de mockups | `RF-01`..`RF-34`, `HU-01`..`HU-19` | `docs/ANTEPROYECTO.md`, `HISTORIAS_DE_USUARIO.md`, `CRONOGRAMA.md`, `LIBRO_DE_MARCA.md`, `AI_AGENTS.md`, `MOCKUP_IMPLEMENTATION_MATRIX.md` | **Completado** *(sin commit/push hasta confirmación)* |
| 2026-12-05 | Sábado | Revisión de PR documental hacia `develop`, validación de campos administrativos de portada (institución, curso, integrantes) y revisión editorial | `RF-01`..`RF-34` | Pull Request `docs/anteproyecto-entrega -> develop` aprobado | **Pendiente** |
| 2026-12-06 | Domingo | Verificación operativa de tipo de cambio USD/CRC posterior al cambio BCCR (4 dic 2026) y prueba visual en navegador real (escritorio y viewport móvil `375px`) | `RF-21`, `RNF-08`, `HU-13` | Evidencia de tasa actualizada en vivo y reporte visual en Chrome/móvil | **Pendiente** |
| 2026-12-07 | Lunes | Revisión de brechas de mockups móviles priorizadas (`/movimientos`, `/alertas`, `/bodega-inteligente`, `/agentes-ia`, `/login`) y verificación de suite frontend + backend + build | `RNF-08`, `RNF-09`, `RNF-14` | Checklist de calidad visual móvil y verificación de `npm run build` / `npm test` | **Pendiente** |
| 2026-12-08 | Martes | Ensayo general de demostración (flujos multiempresa, Kardex, 8 agentes IA, integraciones, eliminación de cuenta) y congelamiento de rama de entrega (`release` -> `main`) | `HU-01`..`HU-19` | Guion de demostración, tag de entrega y verificación final de CI en `main` | **Pendiente** |
| 2026-12-09 | Miércoles | **HITO 2 (Entrega Final):** Presentación y entrega oficial del repositorio, documentación técnica/anteproyecto y evidencia de pruebas automatizadas | `RF-01`..`RF-34`, `HU-01`..`HU-19` | Paquete de entrega final en GitHub (`main`) y defensa del proyecto | **Pendiente** |

---

## Notas de Transparencia

- Los días de la semana para noviembre y diciembre de 2026 fueron verificados contra calendario real (`2026-12-03` jueves, `2026-12-04` viernes, `2026-12-09` miércoles).
- Los elementos que dependen de recursos externos no disponibles en el entorno actual (**hardware físico ESP32/HX711** y **servidor n8n productivo externo**) permanecen identificados como pendientes de entorno físico y no se contabilizan como validados en campo.
