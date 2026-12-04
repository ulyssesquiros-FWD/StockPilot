# Plan de Acción para Producción — StockPilot v1.2.0

**Fecha:** 2026-12-03  
**Base auditada:** `origin/main` (`78930f1`) / rama `audit/pre-production-v1.2.0`  
**Objetivo:** Hoja de ruta priorizada para cerrar todos los hallazgos **`CRÍTICO`** y **`ALTO`** antes de habilitar StockPilot en producción con empresas reales, sin alterar el diseño ni la arquitectura base existente.

---

## 1. Política de Lanzamiento (Gate de Producción)

StockPilot v1.2.0 **NO debe desplegarse a producción** hasta cumplir el **100 %** de los ítems **P0** y los criterios de salida de la Sección 3.

| Prioridad | Criterio de Inclusión | Total Hallazgos | Obligatorio para Go-Live |
|---|---|---|---|
| **P0 — Bloqueantes Inmediatos** | Hallazgos **`CRÍTICO`** y **`ALTO`** de Seguridad, Multi-tenancy e Integridad | **10 ítems** | **Sí (100% obligatorio)** |
| **P1 — Estabilidad Operativa** | Hallazgos **`ALTO`** de Infraestructura/IoT/Integraciones y **`MEDIO`** de Concurrencia/Validación | **8 ítems** | **Sí (salvo Hardware IoT físico si fase 1 es solo SaaS/simulador)** |
| **P2 — Hardening, UX y CI/CD** | Hallazgos **`MEDIO`/`BAJO`** de Frontend, DTOs, Documentación y Pipeline | **8 ítems** | Recomendado previo o en primer parche v1.2.1 |
| **P3 — Escalado y Post-Lanzamiento** | Retención histórica, rate limit distribuido, reservas de stock avanzadas | **4 ítems** | Roadmap post-lanzamiento controlado |

---

## 2. Matriz de Remediación Priorizada

### P0 — Bloqueantes de Seguridad, Multi-Tenancy e Integridad (Antes de Producción)

| Orden | ID | Sev. | Descripción de la Corrección Requerida | Responsable Sugerido | Criterio de Aceptación Verificable |
|---|---|---|---|---|---|
| 1 | **`SEC-01`** | `CRÍTICO` | Hacer obligatorio `N8N_WEBHOOK_SECRET` (rechazar con `401`/`503` si falta o no coincide); bloquear arranque `NODE_ENV=production` en `env.js` si `N8N_WEBHOOK_SECRET` falta o es débil (<32 chars). | Backend / DevSecOps | Test de integración demuestra HTTP `401/503` en `POST /api/v1/integrations/n8n-log` cuando el secreto falta o es inválido, incluso sin variable configurada. |
| 2 | **`MT-01`** | `CRÍTICO` | En `governanceService.processDeletionRequest`: comprobar membresías activas en `business_user_roles`; si el usuario pertenece a otras empresas, desactivar únicamente su membresía y sesiones del `business_id` solicitante sin anonimizar `users` globalmente. | Arquitecto / Backend | Nuevo test multi-tenant verifica que al eliminar usuario compartido en Empresa A, su cuenta y sesión en Empresa B permanecen intactas y operativas. |
| 3 | **`MT-02`** | `ALTO` | En `userManagementService.js`: sustituir el adjunto silencioso de correos existentes por flujo de invitación aceptada (token) y prohibir que un admin de Empresa A modifique `full_name`/`phone` global o lea `phone` de usuarios de otra empresa antes de aceptar. | Backend / Seguridad | Test verifica que Empresa A no puede sobrescribir nombre/teléfono visible por Empresa B ni adjuntar usuario sin consentimiento. |
| 4 | **`SEC-02`** | `ALTO` | Escapar estrictamente HTML (`escapeHtml`) sobre todos los campos dinámicos en `src/utils/pdfReportGenerator.js`, aislar/sanitizar contenido del reporte y evaluar migración del token de `localStorage` a cookies `HttpOnly; Secure; SameSite`. | Frontend / Seguridad | Prueba unitaria inyecta `<img src=x onerror=alert(1)>` en nombre de producto/nota y verifica salida escapada `&lt;img...` en HTML PDF sin ejecución JS. |
| 5 | **`SEC-03`** | `ALTO` | En `authService.changePassword`: revocar todas las sesiones activas en `user_sessions` (excepto opcionalmente la actual) al cambiar contraseña. | Backend | Test verifica que JWT previo a `/change-password` recibe `401` inmediatamente después del cambio. |
| 6 | **`SEC-04`** | `ALTO` | Reemplazar `xlsx@0.18.5` (sin parche oficial) por `exceljs` o parseo CSV seguro + worker aislado en `ImportMovementsModal.jsx`; actualizar `react-router-dom` y evaluar actualización `zod@4.x` validando esquemas. | Frontend / Backend / QA | `npm audit --omit=dev` en raíz y `backend/` reporta `0 critical` y `0 high` en runtime. |
| 7 | **`SEC-05` / `DB-01`** | `ALTO` | Endurecer `env.assertProductionSecurity()` (validar `DB_PASSWORD`, prohibir `DB_USER=root` en prod, requerir `N8N_WEBHOOK_SECRET`, validar `AI_API_KEY` si `AI_ENABLED=true`), soportar `DB_SSL` en `database.js`, fallar arranque si MySQL falla en prod y manejar `SIGTERM`/`SIGINT`. | Backend / DevOps | Prueba de arranque en `NODE_ENV=production` falla determinísticamente ante cada credencial ausente/débil o BD caída, y cierra conexiones limpiamente ante `SIGTERM`. |
| 8 | **`SEC-06` / `INT-02`** | `ALTO` | Implementar transporte SMTP/email transaccional real en `requestPasswordReset` para producción y corregir `ForgotPasswordPage.jsx` L32 (`demoResetToken`). | Backend / Frontend / Infra | En staging/producción el enlace de recuperación llega por correo autenticado (SPF/DKIM) y el token no se expone en HTTP. |
| 9 | **`INV-01` / `INV-02`** | `ALTO` | En `movementService.js`: manejar creación concurrente inicial de `inventory_balances` sin error `409` y agregar operación atómica `TRANSFER`; en `operationsService.js`: lock pesimista (`LOCK.UPDATE`) en `/receive` y generación atómica de `orderCode` + prevención de alertas activas duplicadas. | Especialista MySQL / Backend | Pruebas concurrentes sobre MySQL `stockpilot_test_db` (alta inicial paralela, doble `/receive` paralelo y `TRANSFER` con fallo simulado en destino) pasan al 100 %. |
| 10 | **`MT-03`** | `ALTO` | Añadir `business_id` explícito en todos los `findByPk`/consultas residuales de `smartWarehouseService.js` (`active: true` en productos) y `movementService.js` (`Location` y `InventoryBalance`). | Backend | Revisión estática confirma cero consultas operativas sin `business_id` sobre tablas multiempresa; test específico pasa. |

---

### P1 — Estabilidad Operativa, IoT, Integraciones y CI/CD

| Orden | ID | Sev. | Descripción de la Corrección Requerida | Responsable | Criterio de Aceptación Verificable |
|---|---|---|---|---|---|
| 11 | **`IOT-01`** | `ALTO` | Unificar aprobación IoT (`reviewEvent`) + `createMovement` + cierre de alerta en **una sola transacción** con `LOCK.UPDATE`; derivar `origin` estrictamente de la autenticación (`hardware` vs `simulation`) sin confiar en `payload.origin`; reemplazar contadores no atómicos `EVT-*` y búsquedas `LIKE`. | Backend / IoT | Test simula fallo intermedio en aprobación IoT y verifica rollback completo sin dejar evento `pending_review` con stock alterado ni `origin` falseable. |
| 12 | **`IOT-02`** | `ALTO` | *(Bloqueante si se conecta hardware físico)* Corregir firmware `esp32_stockpilot_pilot.ino`: usar `WiFiClientSecure` con CA raíz, persistir secuencia/usar timestamp NTP para `eventKey`, reconexión Wi-Fi no bloqueante y actualizar `lastReportedKg` **únicamente** tras recibir HTTP `2xx`. | Especialista IoT | Prueba de banco física con corte temporal de Wi-Fi confirma cero pérdida de deltas al reconectar y validación TLS exitosa. |
| 13 | **`INT-01`** | `ALTO` | Monitoreo y verificación operativa post-2026-12-04 de `tipodecambio.paginasweb.cr/api`; configurar alerta operativa si `isStale` supera 24h hábiles y mantener contingencia documentada con BCCR oficial / respaldo MySQL. | DevOps / Integraciones | Verificación en vivo ejecutada a partir del `2026-12-04` confirma `isLive: true`, `isStale: false` y fecha del día hábil vigente. |
| 14 | **`OPS-01`** | `ALTO` | Crear artefactos de despliegue (`Dockerfile`, `docker-compose.yml` o unidades Nginx/TLS + cron de respaldo `mysqldump`), cambiar `npm --prefix backend install` por `npm --prefix backend ci` en `.github/workflows/` y añadir gate `npm audit --omit=dev` en CI. | DevOps | Pipeline CI verde usando `ci`, auditoría automática de paquetes y despliegue reproducible en staging con HTTPS activo. |
| 15 | **`MT-04` / `INV-03`** | `MEDIO` | Migración MySQL para índices compuestos `(business_id, idempotency_key)` en `inventory_movements`, `(business_id, event_key)` en `device_events` y unicidad por empresa para `barcode`/`qr_code` no nulos; soportar modo atómico en carga masiva (`createBatchMovements`). | Especialista MySQL | Migración aplicada en `stockpilot_db` y `stockpilot_test_db`; dos tenants usan el mismo `idempotencyKey`/`deviceCode` sin colisión. |
| 16 | **`SEC-07` / `SEC-08`** | `MEDIO` | Mitigar timing enumeration con `bcrypt.compare` constante y lockout por cuenta en `loginUser`; añadir protección contra CSV Formula Injection (`= + - @ \t \r`) en `reportService.exportToCSV`. | Seguridad / Frontend | Test unitario CSV verifica prefijo `'` ante fórmulas peligrosas y test de login confirma bloqueo temporal tras múltiples fallos por cuenta. |
| 17 | **`SEC-09` / `SEC-10`** | `MEDIO` | Responder `403` tipado ante rechazo CORS; restringir esquemas de URL en `avatarUrl`/`imageUrl` (`https:` / `data:image/*`) y reducir límite JSON por defecto de `express.json`. | Backend | Test verifica HTTP `403` ante origen prohibido y `400/422` ante `javascript:` o `data:text/html` en URLs. |
| 18 | **`MT-05`** | `MEDIO` | Proteger verificación de último administrador activo en `userManagementService.js` dentro de transacción con `LOCK.UPDATE`. | Backend | Test de concurrencia bloquea desactivar al único `admin` en peticiones paralelas. |

---

### P2 — Calidad Frontend, Integraciones n8n, Base de Datos y Documentación

| Orden | ID | Sev. | Descripción de la Corrección Requerida | Responsable | Criterio de Aceptación |
|---|---|---|---|---|---|
| 19 | **`FE-01` / `MT-06`** | `MEDIO` | Corregir etiqueta `{b.name || b.businessName}` en `Sidebar.jsx`, alinear DTO `auditLogs` en `DashboardPage.jsx` y añadir `belongsTo(Business)` en `DeviceEvent`/`SensorCalibration`. | Frontend / Backend | Test RTL valida despliegue del nombre real de empresa en selector y campos completos en CSV de auditoría. |
| 20 | **`FE-02`** | `MEDIO` | Sustituir `$` hardcodeado por moneda dinámica de la empresa en Dashboard, Reportes, Formulario de Producto y Órdenes; eliminar límite estático `limit: 200` paginando contra API en `ProductsListPage`. | Frontend | Pruebas UI verifican formato `₡` (CRC) cuando el tenant opera en colones y paginación funcional con >200 SKUs. |
| 21 | **`AI-01`** | `MEDIO` | Añadir cuota diaria/mensual por `business_id` sobre `ai_agent_runs` y validar configuración coherente si `AI_ENABLED=true` en arranque productivo. | Ingeniero IA / Backend | Test confirma rechazo controlado `429` cuando un tenant supera su cuota diaria configurada. |
| 22 | **`INT-03` / `SEC-13`** | `MEDIO` | Ajustar `WF-02` para tolerar `reference_only` y TZ `America/Costa_Rica`; añadir auth a webhooks n8n entrantes (`WF-01`, `WF-03`), cuenta/token de servicio renovable e integración opcional de disparo desde `governanceService`. | Integraciones / DevOps | Validación de esquemas JSON n8n y prueba en staging con instancia n8n real. |
| 23 | **`DB-02`** | `MEDIO` | Completar `down()` en `202611280001-demo-seed.js`, leer versión dinámica en `/api/v1/health` y actualizar `docs/deployment/BACKUP_AND_RESTORE.md` a **28 tablas / 5 migraciones**. | Backend / DevOps | `db:seed:undo` ejecuta sin errores FK en ambiente de pruebas y `/health` muestra `1.2.0`. |
| 24 | **`INT-04` / `FE-03`** | `BAJO` | Actualizar `docs/integrations/EXTERNAL_APIS.md` al diseño multi-proveedor (`PaginasWeb`, `Frankfurter`, `BCCR`) y ejecutar prueba E2E visual en Chrome real (`1280px` y `375px`) sin romper diseño ni logos. | QA / UX / Documentación | Checklist visual Chrome verificado y documentación alineada 100 % al código. |

---

### P3 — Escalado y Evolución Post-Lanzamiento

| Orden | ID | Descripción | Beneficio |
|---|---|---|---|
| 25 | **`SEC-11`** | Migrar `express-rate-limit` a store distribuido (Redis) al escalar horizontalmente (`>1` réplica Node). | Límites consistentes entre instancias. |
| 26 | **`INV-01` (Ext.)** | Incorporar reservas explícitas de inventario (`reserved_quantity` en `inventory_balances` + expiración de reservas). | Soporte completo para pedidos comprometidos/e-commerce. |
| 27 | **`INT-05`** | Job programado de archivado/retención para `external_api_logs`, `user_sessions` expiradas y `audit_logs` antiguos. | Control sostenido de tamaño y rendimiento MySQL. |
| 28 | **`SEC-12` / `FE-03`** | Resolver 65 warnings heredados de `oxlint` y mantener actualización periódica de `devDependencies` (`jest`, `vite`, `sqlite3`). | Código libre de advertencias estáticas y cadena de desarrollo al día. |

---

## 3. Criterios Finales de Salida para Autorizar Producción (`Go-Live Checklist`)

1. **Cero hallazgos `CRÍTICO` o `ALTO` abiertos** en `SECURITY_AUDIT.md`, `MULTITENANCY_AUDIT.md` y `PRE_PRODUCTION_AUDIT.md`.
2. **Validación en staging con MySQL dedicado:** usuario `stockpilot_app` de mínimo privilegio, TLS en proxy y BD, secretos rotados (`JWT_SECRET`, `IOT_SHARED_PEPPER`, `N8N_WEBHOOK_SECRET`, `AI_API_KEY` nueva), **0 cuentas demo**.
3. **Verificación externa real aprobada:**
   - Tipo de cambio `paginasweb` validado operacionalmente **después del 2026-12-04** (`INT-01`).
   - SMTP enviando correos reales de recuperación y alertas (`INT-02`).
   - Pruebas E2E en navegador Chrome real (desktop y `375px` móvil) + prueba de carga con catálogo realista (`>= 5,000` SKUs).
   - Revisión legal aprobada de Política de Privacidad y Términos Ley N.° 8968.
4. **Respaldo previo y rollback probado:** `mysqldump` validado y restauración verificada sobre las 28 tablas actuales.
