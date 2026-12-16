# StockPilot — Guía de Preparación para la Exposición (`DEMO_READINESS`)

- **URL Pública del Sistema (Frontend):** https://stockpilot-frontend-production-e2f8bff5.up.railway.app
- **URL Pública de la API (Backend):** https://stockpilot-backend-production-f1497fbb.up.railway.app
- **Estado de Salud y Base de Datos:** Operativo sobre **Railway + MySQL 8.4.13** (`stockpilot_db`, TLS verificado mediante red privada).
- **Motor IA activo:** DeepSeek (`deepseek-flash`), con registro real de tokens y costos en USD/CRC.

---

## 1. Ubicación Segura de Credenciales de Demostración

Las contraseñas únicas de producción **no están en Git ni en el repositorio**. Se resguardan únicamente en el equipo del propietario con permisos ACL exclusivos del usuario actual de Windows (`icacls`):

- **Archivo de credenciales de los 7 usuarios:** `C:\Users\dell5\.stockpilot-demo-credentials.txt`
- **Archivo de secretos de n8n (servicio y webhook):** `C:\Users\dell5\.stockpilot-n8n-secrets.txt`
- **Clave de cifrado de respaldos S3 (AES-256-GCM):** `C:\Users\dell5\.stockpilot-backup-key.txt`

> **Consulta segura en PowerShell antes de iniciar la presentación:**
> ```powershell
> Get-Content "$env:USERPROFILE\.stockpilot-demo-credentials.txt"
> ```

---

## 2. Tabla de Cuentas de Demostración (SIN CONTRASEÑAS)

Valores verificados directamente en `stockpilot_db` (`users`, `roles`, `businesses`):

| Cuenta | Rol (`code` / nombre) | Empresa | Estado | Cambio en 1er ingreso (`must_change_password`) |
|---|---|---|---|---|
| `admin@stockpilot.com` | `admin` / Administrador | StockPilot Demo S.A. (`id: 1`) | Activa | `0` |
| `manager@stockpilot.com` | `manager` / Encargado de inventario | StockPilot Demo S.A. (`id: 1`) | Activa | `1` |
| `operator@stockpilot.com` | `operator` / Operador de almacén | StockPilot Demo S.A. (`id: 1`) | Activa | `1` |
| `employee@stockpilot.com` | `operator` / Operador de almacén | StockPilot Demo S.A. (`id: 1`) | Activa | `1` |
| `compras@stockpilot.com` | `purchasing` / Responsable de compras | StockPilot Demo S.A. (`id: 1`) | Activa | `1` |
| `auditor@stockpilot.com` | `auditor` / Auditor | StockPilot Demo S.A. (`id: 1`) | Activa | `1` |
| `admin@elroble.cr` | `admin` / Administrador | Ferretería El Roble S.A. (`id: 2`) | Activa | `1` |

---

## 3. Matriz de Roles y Guion de Demostración por Perfil

| Rol | Qué puede hacer (verificado en permisos reales) | Qué está bloqueado (`403` verificado) | Escenario recomendado en vivo |
|---|---|---|---|
| **Administrador (`admin`)** | Control total de su empresa (`56` permisos): usuarios, ajustes, tarifas/presupuestos de IA, Bodega Inteligente, reportes, RAG y gobernanza. | No accede a datos de otra empresa (`404`/`403`). | Mostrar Dashboard + Briefing 72h, consumo/presupuestos de IA, RAG en chat y secuencia guiada de Bodega Inteligente. |
| **Encargado (`manager`)** | Catálogo, ubicaciones, todos los movimientos incluyendo `ADJUSTMENT`, alertas, reportes e IoT/Bodega Inteligente (`45` permisos). | Gestión de usuarios (`/users` -> `403`) y cambios globales de compañía/tarifas IA. | Ejecutar ajuste/traslado de inventario, resolver una alerta y supervisar eventos simulados de bodega. |
| **Operador (`operator`)** | Consulta de catálogo/saldos, escaneo QR/barras, movimientos operativos (`ENTRY`/`EXIT`/`RETURN`/traslados) y asistente IA autorizado (`19` permisos). | Ajustes de inventario, usuarios (`/users` -> `403`), tarifas IA (`403`) y administración IoT. | Escanear/registrar una entrada y comprobar que no puede alterar tarifas ni usuarios. |
| **Compras (`purchasing`)** | Directorio de proveedores, órdenes de reposición (crear y aprobar), reportes de lectura e inventario (`24` permisos). | Escritura de catálogo, usuarios (`/users` -> `403`), administración IoT y ajustes. | Consultar `AG-03`, revisar proveedores y gestionar órdenes de reposición. |
| **Auditor (`auditor`)** | Solo lectura integral (`26` permisos): `audit-logs`, Kardex, historial de agentes/consumo IA, reportes e historial IoT. | Todas las operaciones de escritura (p. ej. crear producto -> `403`). | Inspeccionar bitácora de auditoría y exportaciones sin poder modificar inventario. |

*Prueba rápida de aislamiento multiempresa:* iniciar sesión con `admin@elroble.cr` (`Ferretería El Roble S.A.`) y comprobar que únicamente ve su catálogo aislado y recibe `0` fragmentos RAG y `404` sobre bodegas de `StockPilot Demo S.A.`.

---

## 4. Estado del Sistema RAG para la Exposición

- **Implementación:** Persistencia nativa en MySQL 8.4 (`knowledge_documents` y `knowledge_chunks`), modelo `local-hybrid-vec256-bm25-v1` (vector denso de 256 dimensiones + BM25 + re-ranking por encabezados).
- **Documentos cargados:** **`8` documentos reales** del repositorio indexados para `StockPilot Demo S.A.` en **`88` fragmentos persistentes**.
- **Consulta de demostración sugerida en el chat de IA:**
  > *«Según los documentos cargados en StockPilot, ¿cuál es el procedimiento de recepción de mercancía y qué validaciones se deben realizar?»*
- **Resultado esperado:** El asistente cita fuentes reales indexadas en MySQL (`ragSources`, p. ej. `Historias de Usuario y Criterios de Recepción, Escaneo e Inventario` y `Bodega Inteligente...`) y responde en español natural sin inventar pasos inexistentes.

---

## 5. Estado de n8n y Cómo Ejecutarlo en Vivo

- **Workflows disponibles en la instancia local (`http://127.0.0.1:5678`):** `WF-01` (Stock crítico), `WF-02` (Tipo de cambio USD/CRC) y `WF-03` (`Pct2r4wHVk7ktb1q`, activo).
- **Backend Railway:** Cuenta de servicio `service_n8n` (`userId=8`) y secretos `N8N_WEBHOOK_SECRET`/`N8N_SERVICE_API_KEY` activos y verificados (`N8N: connected`, logs auditables en `external_api_logs`).
- **Inicio correcto de n8n local antes de la demo (si se desea disparar workflows completos desde `:5678` contra Railway):**
  1. Cerrar la instancia previa de `n8n` que no tenía las variables de Railway.
  2. Ejecutar [`n8n/start-local-n8n-railway.ps1`](../../n8n/start-local-n8n-railway.ps1), el cual carga los secretos desde `$env:USERPROFILE\.stockpilot-n8n-secrets.txt`, habilita `N8N_BLOCK_ENV_ACCESS_IN_NODE=false` y apunta `STOCKPILOT_API_URL` al backend HTTPS de Railway.

---

## 6. Secuencia Guiada de Demostración — Bodega Inteligente

En `/bodega-inteligente` se muestra siempre la etiqueta **`MODO SIMULACIÓN — HARDWARE FÍSICO PENDIENTE`** y un flujo aislado en tablas simuladas:

1. **Activar bodega en simulación** (`Activar vigilancia inteligente`).
2. **Entrada verificada de 10 unidades** (`verified_entry`, lectura de peso + cámara concordantes).
3. **Salida verificada de 3 unidades** (`verified_exit`).
4. **Discrepancia entre peso y cámara** (`weight_camera_discrepancy`, alerta de anomalía e inspecciones automáticas de `AG-07`, `AG-01` y `AG-06`).
5. **Notificación por cambios reales** (envío de resumen solo si hubo movimientos nuevos).
6. **Generar reporte de bodega** (descarga en `PDF`, `Excel XLSX` o `CSV` marcado con `INFORME GENERADO EN MODO SIMULACIÓN`).
7. **Desactivar vigilancia** (`Desactivar vigilancia inteligente`, conservando sesiones e historial).

---

## 7. Limitaciones de Hardware Físico, Respaldos e Integraciones Pendientes

- **Hardware físico ESP32 / HX711 / Cámaras:** **Pendiente / No conectado**. Todas las lecturas de bodega en producción son simulaciones controladas y nunca alteran el stock físico de producción.
- **Respaldos MySQL:** Respaldo automatizado diario (`0 6 * * *` UTC) cifrado con `AES-256-GCM` hacia el bucket S3 externo `stockpilot-mysql-backups-fferee` (retención mínima `7` días), con restauración aislada verificada.
- **Integraciones pendientes:** `SMTP` (sin credenciales configuradas; notificaciones se entregan in-app y vía SSE), adaptador directo oficial `BCCR` (se utiliza `PaginasWeb` + respaldo referencial `Frankfurter`) y despliegue manual del lanzador local de `n8n`.
