# StockPilot — Auditoría Final de Producción, Hardening y Go-Live

- **Fecha de auditoría:** 2026-12-16 (`UTC` / `2026-12-15` noche `America/Costa_Rica`)
- **Plataforma:** Railway (proyecto `StockPilot`, ID `cbb74f22-cd38-46ab-8105-d37c11d586ac`, ambiente `production`) + MySQL `8.4.13`
- **Dominio Frontend (HTTPS):** `https://stockpilot-frontend-production-e2f8bff5.up.railway.app`
- **Dominio Backend (HTTPS):** `https://stockpilot-backend-production-f1497fbb.up.railway.app`
- **Ramas verificadas:** `main` (`55668ba1b2d222027dd81d60de005b7ad3156a60`), `develop` (`a1f20892d83ba41c47f6e369124de8d333659d70`), `0` PRs abiertos en revisión previa al cierre documental.

---

## 1. Matriz de Clasificación Final

| # | Área auditada | Clasificación | Alcance de verificación | Evidencia observada |
|---|---|---|---|---|
| 1 | Cuentas demo y credenciales administrativas | **PASS** | Probado en Railway + MySQL 8.4 | `admin@stockpilot.com` y las 6 cuentas adicionales conservan su empresa, rol y estado `active`; cada una rotada vía `/api/v1/auth/change-password` a una contraseña aleatoria única (`28` caracteres admin / `24` caracteres demo), `must_change_password = 1` en las 6 cuentas demo y archivo local restringido fuera de Git (`C:\Users\dell5\.stockpilot-demo-credentials.txt`). |
| 2 | Bloqueo de `ALLOW_DEMO_SEED` | **PASS** | Código + Railway SSH | `ALLOW_DEMO_SEED=false` verificado en `stockpilot-backend`; ningún endpoint HTTP invoca `seedDemoData()`. |
| 3 | Respaldo lógico MySQL y restauración aislada | **PASS** | Railway MySQL 8.4 | Dump gzip verificado (`gzip -t`), `--no-tablespaces` validado con `stockpilot_app` (`NONROOT_DUMP_OK`) y restauración comprobada en BD aislada eliminada inmediatamente después. |
| 4 | Respaldos automáticos externos cifrados | **PASS** | Implementado + Railway Cron + Bucket S3 + Restore aislado | Bucket externo `stockpilot-mysql-backups` (`stockpilot-mysql-backups-fferee`, región `iad`), servicio cron `stockpilot-mysql-backup` (`0 6 * * *` UTC, `restartPolicyType: NEVER`), archivo `stockpilot_db_20261216_030616.sql.gz.enc` (`74,706` bytes, AES-256-GCM + SHA-256), restaurado y verificado en BD aislada `stockpilot_s3_restore_verify` (`53` tablas, `8` docs RAG, `88` chunks). |
| 5 | Seguridad HTTP, HSTS, CORS, RBAC y multiempresa | **PASS** | Local (`31` suites) + Railway HTTPS en vivo | `Strict-Transport-Security: max-age=31536000; includeSubDomains` (sin `preload`) activo en **frontend y backend**; `401` sin JWT; `403` CORS origen no permitido; `403`/`404` por rol y multiempresa con `0` fugas. |
| 6 | Dominios públicos y readiness | **PASS** | Railway HTTPS en vivo | Frontend `/`, `/health`, `/api/v1/health/ready` (`200`) y Backend `/api/v1/health/live`, `/api/v1/health/ready` (`200`, `dialect: mysql`, `database: stockpilot_db`). |
| 7 | Conexión automática GitHub ↔ Railway y SHAs | **PASS** | Railway API + deployments | `stockpilot-backend`, `stockpilot-frontend` y `stockpilot-mysql-backup` conectados a `ulyssesquiros-FWD/StockPilot` rama `main` con `commitHash` coincidente y estado `SUCCESS`. |
| 8 | Higiene de `main`, `develop`, PRs e investigación CRLF | **PASS** | Git + GitHub CLI | `backend-entrypoint.sh` verificado byte a byte (`185` bytes, `0` CRLF, `identicalWhenNormalizedLF: true`); no se subieron falsos cambios de fin de línea. |
| 9 | Almacenamiento privado de informes y volumen | **PASS** | Railway SSH + `volume list` | Volumen `stockpilot-backend-volume` (`500 MB`) montado en `/data/private_reports`, `244.0K` usados (`0%`), `423.4M` disponibles, PDFs/XLSX/CSVs privados persistidos bajo usuario `stockpilot`. |
| 10 | Sistema RAG en MySQL 8.4 | **PASS** | Local + Railway MySQL + DeepSeek live | `8` documentos reales del repositorio indexados en `knowledge_documents` y `88` fragmentos vectoriales (`local-hybrid-vec256-bm25-v1`) en `knowledge_chunks`; consulta RAG real respondida por DeepSeek con citas `ragSources` y `0` fugas en tenant 2 (`admin@elroble.cr`). |
| 11 | Integración real de automatizaciones n8n | **PENDING** | Backend Railway **PASS** / Instancia n8n local **PENDING** recarga env | Cuenta de servicio `service_n8n` (`userId=8`) y `N8N_WEBHOOK_SECRET`/`N8N_SERVICE_API_KEY` activos en Railway (`GET /alerts` `200`, `POST /n8n-log` `201`, `/integrations/status` -> `N8N: connected`). La instancia n8n local en `:5678` recibió webhook (`200`, ejecución `148`) pero requiere reiniciar con [`n8n/start-local-n8n-railway.ps1`](../../n8n/start-local-n8n-railway.ps1) (`N8N_BLOCK_ENV_ACCESS_IN_NODE=false`) para habilitar `$env.*`. |
| 12 | Bodega Inteligente en modo simulación | **PASS** | Frontend/Backend + Railway en vivo | Etiqueta `MODO SIMULACIÓN — HARDWARE FÍSICO PENDIENTE`, secuencia guiada de 7 pasos verificada en vivo, reportes PDF/XLSX/CSV generados y `realInventoryUnchanged: true`. Hardware físico ESP32 permanece **PENDING** / deshabilitado por seguridad. |
| 13 | Integraciones externas opcionales (`SMTP`, `BCCR directo`) | **PENDING** | No configuradas en Railway | `SMTP_*` y credenciales directas de `BCCR` no configuradas (`PaginasWeb` y `Frankfurter` operativos como fuentes de tipo de cambio). |

---

## 2. Clasificación por Capa de Validación

- **Implementado y probado localmente:** `31/31` suites backend (`147/147` tests), `17/17` suites frontend, `npm run lint` (`0` errores), `npm run build` (`vite build`).
- **Probado en Railway (producción HTTPS + MySQL 8.4):** Login/RBAC de 7 usuarios (5 roles, 2 empresas), `HSTS` en frontend y backend, RAG (`8` docs, `88` chunks + aislamiento tenant 2), respaldo S3 AES-256-GCM + restauración aislada (`53` tablas), Bodega Inteligente simulada (`PDF`/`XLSX`/`CSV` sin tocar stock real) y reportes privados en volumen `/data/private_reports`.
- **Integración externa probada en vivo:** `DeepSeek` (`deepseek-flash`), `PaginasWeb` USD/CRC (`438.78`/`445.11`), `Open Food Facts` (`200`), `Railway Bucket S3` (`t3.storageapi.dev`), y callback `n8n` hacia Railway (`alerts: 200`, `n8n-log: 201`).
- **Funcionalidad simulada:** Telemetría de peso HX711, detección de cámara QR/barras, conciliación `AG-07`/`AG-01`/`AG-06`, discrepancias y reportes de bodega (`source = 'simulation'`).
- **Pendiente de entorno externo o hardware:** Ejecución completa E2E desde la instancia local de n8n tras cargarla con `n8n/start-local-n8n-railway.ps1`, credenciales `SMTP` para correo saliente, token directo BCCR y hardware físico ESP32/cámaras.
