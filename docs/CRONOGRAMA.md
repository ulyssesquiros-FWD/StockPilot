# Cronograma de Ejecución y Entrega — StockPilot

> **Fecha de actualización:** domingo **6 de diciembre de 2026** (`2026-12-06`).  
> Plan de trabajo organizado hacia los hitos **3 de diciembre de 2026 (Hito 1 — vencido)** y **9 de diciembre de 2026 (Hito 2 — faltan 3 días)**.  
> Todas las fechas históricas pasadas corresponden exclusivamente a commits verificados en `git log origin/main` (`5c7261b`). Ninguna ejecución externa sin comprobar se declara completada.

---

## Resumen de Hitos (Corte al 2026-12-06)

| Hito | Fecha | Día | Alcance principal | Estado real al 2026-12-06 |
|---|---|---|---|---|
| **Hito 1** | 2026-12-03 | Jueves | Liberación v1.1.0 + v1.2.0, 8 agentes IA con DeepSeek y arquitectura multi-proveedor USD/CRC (`PR #4`, `#6`, `#7`, `#8`, `#9`, `#10`, `#11`). **Vencido (hace 3 días).** | **Parcial** *(el código v1.2.0 se entregó y fusionó a `main` en `78930f1` el 2026-12-03; la remediación de seguridad P0–P2 y el anteproyecto formal se integraron posteriormente el 2026-12-04)* |
| **Hito 2** | 2026-12-09 | Miércoles | Cierre de seguridad, pruebas automatizadas en CI, documentación formal verificada, plantillas de evidencia externa, llenado de datos `[PENDIENTE: usuario]` y entrega final. **Faltan 3 días.** | **Pendiente (en curso — 3 días restantes)** *(código y documentación técnica cerrados y validados; faltan datos administrativos, SMTP real, n8n e inspección móvil)* |

---

## Fase 1 — Línea Base Verificada en Git hasta el Hito 1 (2026-09-24 al 2026-12-03)

| Fecha real (Git) | Día | Actividad verificada en commits | RF o HU | Entregable / Evidencia Git | Estado real |
|---|---|---|---|---|---|
| 2026-09-24 a 2026-09-29 | Jueves a Martes | Prototipo inicial v1.0, taxonomía SKU/EAN-13, reportes PDF, widget IA y landing page | `RF-06`, `RF-09`, `RF-19` | `8dcca7e` .. `a7d7970` en `origin/main` | **Completado** |
| 2026-11-28 | Sábado | Reconstrucción SaaS multiempresa: esquema MySQL, auth/JWT, RBAC 5 roles, catálogo, Kardex transaccional, escáner, proveedores, alertas, reportes, integraciones, 8 agentes IA, Bodega Inteligente (simulación), gobernanza Ley N.° 8968, 3 workflows n8n, 44 mockups y suites `T-01..T-12` | `RF-01`..`RF-32`, `HU-01`..`HU-17` | `95318cc` .. `0badb11` en `origin/main` *(hardware IoT físico fuera de alcance)* | **Completado** |
| 2026-11-30 | Lunes | Verificación inicial MySQL, restauración de logos originales, simulación IoT explícita y alineación DTOs de agentes | `RF-09`, `RF-23`, `RF-26` | `PR #1`..`#5` (`52dbeec` .. `aebe1b9`) | **Completado** |
| 2026-12-01 | Martes | Guardas de producción (`NODE_ENV=production`), guía de respaldo/restauración MySQL y matriz de trazabilidad | `RNF-15`, `RNF-17` | `cb92a59` .. `4549cfe` en `origin/main` | **Completado** |
| 2026-12-03 | Jueves | **HITO 1 (vencido):** Code-splitting Vite (`PR #6`), liberación `v1.1.0` (`PR #7`), integración DeepSeek (`PR #8`), liberación `v1.2.0` (`PR #9`), arquitectura multi-proveedor USD/CRC (`PR #10`) y fusión a `main` (`PR #11`) | `RF-21`, `RF-23`, `RF-24`, `HU-11`, `HU-13` | `63eea17` .. `78930f1` en `origin/main` | **Parcial** *(software v1.2.0 entregado en fecha; remediación P0–P2 y anteproyecto formal se completaron después)* |

---

## Fase 2 — Remediación, Cierre Documental y Camino al Hito 2 (2026-12-04 al 2026-12-09)

| Fecha | Día | Actividad | RF o HU | Entregable | Estado real al 2026-12-06 |
|---|---|---|---|---|---|
| 2026-12-04 | Viernes | Auditoría pre-producción, remediación de seguridad P0–P2 (`PR #12`..`#16`, incluye `PR #14` en `fb7031d` mergeado a `main` sin autor identificado en esta sesión), documentación de entrega inicial (`PR #17`..`#18`), cuenta de servicio n8n, validación estática n8n, mocks `AG-01`..`AG-08`, menú móvil, migración `202612040003` y fusión a `main` (`PR #19`, `PR #20`) con CI en verde sobre MySQL 8.4 (`26/26` backend, `13/13` frontend) | `RF-01`..`RF-34`, `RNF-01`..`RNF-18`, `HU-01`..`HU-19` | `794926c` .. `5c7261b` en `origin/main` | **Completado** |
| 2026-12-06 | Domingo (**Hoy**) | Cierre técnico, validación integral y limpieza final de GitHub: cherry-pick limpio a `feature/final-documentation-evidence`, pruebas completas SQLite (`26/26`, `107`) y MySQL `9.3.0` (`26/26`, `107`), `8/8` migraciones idempotentes, DeepSeek `AG-01`..`AG-08` en vivo (`8/8` `provider`), divisas `2026-12-06` (`PaginasWeb` & `Frankfurter v2`), eliminación de rama redundante `docs/cierre-100`, activación de Branch Protection en `main`/`develop` y fusión controlada vía PR | `RF-01`..`RF-34`, `RNF-01`..`RNF-18`, `HU-01`..`HU-19` | `FINAL_CLOSURE_REPORT.md`, `FINAL_GIT_INTEGRATION_STATUS.md`, `FINAL_REPOSITORY_CLEANUP.md`, `FINAL_EVIDENCE_INDEX.md`, `GO_LIVE_READINESS.md`, `EVIDENCIA_IA_VIVO.md` | **Completado** |
| 2026-12-07 | Lunes *(falta 2 días)* | Llenado de datos `[PENDIENTE: usuario]` (`ANTEPROYECTO.md`, `LIBRO_DE_MARCA.md`), configuración de `SMTP_*` real, revisión jurídica de borradores Ley N.° 8968 y ejecución en instancia real de `docs/n8n/RUNBOOK_PRUEBA.md` | `RF-28`, `RF-29`, `RNF-16` | `docs/PENDIENTES_USUARIO.md`, `docs/evidencia/EVIDENCIA_N8N.md` | **PENDIENTE DE EJECUCIÓN** |
| 2026-12-08 | Martes *(falta 1 día)* | Inspección visual en navegador/dispositivo móvil real (`375 px` / `390 px`) en `EVIDENCIA_MOVIL.md` y ensayo general de demostración | `RNF-08`, `HU-01`..`HU-19` | `docs/evidencia/EVIDENCIA_MOVIL.md` | **PENDIENTE DE EJECUCIÓN** |
| 2026-12-09 | Miércoles *(faltan 3 días desde hoy)* | **HITO 2 (Entrega Final):** Entrega oficial del repositorio y documentación final desde `main` | `RF-01`..`RF-34`, `RNF-01`..`RNF-18`, `HU-01`..`HU-19` | Entrega final desde `main` | **Pendiente** |

---

## Notas de Transparencia

- **Fuera de alcance:** La integración con **hardware IoT físico real (ESP32, HX711, cámara)** permanece fuera de alcance hasta nuevo aviso y conserva su estado `pending_physical_hardware`.
- **Criterio de estado:** Las fechas de Fase 1 y 2026-12-04 fueron verificadas directamente contra `git log origin/main`. Ninguna ejecución dependiente de instancia externa n8n, SMTP o navegador móvil físico se reporta como completada.
