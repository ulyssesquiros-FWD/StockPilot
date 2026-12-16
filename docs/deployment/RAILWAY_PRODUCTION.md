# StockPilot — Despliegue Productivo en Railway + MySQL 8.4 (`RAILWAY_PRODUCTION`)

## 1. Arquitectura de Servicios y Dominios Públicos

Proyecto Railway: **`StockPilot`** (`id: cbb74f22-cd38-46ab-8105-d37c11d586ac`, ambiente `production`, ID `39f03090-f99f-4363-ad98-1bdef229f764`).  
Repositorio enlazado: **`ulyssesquiros-FWD/StockPilot`** (rama `main`, despliegue automático por webhook GitHub).

| Servicio Railway | ID | Origen / Imagen | Dominio / Red | Propósito |
|---|---|---|---|---|
| `stockpilot-frontend` | `ead1f648-11f6-4292-816f-30e6d31ad11b` | GitHub `main` (`Dockerfile.frontend.railway`) | `https://stockpilot-frontend-production-e2f8bff5.up.railway.app` | Nginx `1.27-alpine` sirviendo Vite `dist`, SPA fallback, headers de seguridad (`HSTS`, `nosniff`, `DENY`) y proxy `/api/v1/` |
| `stockpilot-backend` | `455c6cbd-b63f-43f2-b25c-86cf7b80567d` | GitHub `main` (`Dockerfile.backend`) | `https://stockpilot-backend-production-f1497fbb.up.railway.app` | API Express + Sequelize + DeepSeek + RAG + Bodega Simulada + Reportes privados |
| `stockpilot-mysql` | `0c42ce94-9dab-43b1-921c-03526229f1ac` | Imagen `mysql:8.4` (`8.4.13`) | Red privada Railway (`stockpilot-mysql.railway.internal:3306`) + TLS | Base de datos transaccional única (`stockpilot_db`), `53` tablas en producción |
| `stockpilot-mysql-backup` | `867b888e-efb5-4be1-814f-69d01c1ee583` | GitHub `main` (`Dockerfile.backup`) | Cron diario `0 6 * * *` UTC (`00:00 America/Costa_Rica`) | `mysqldump --no-tablespaces` + `gzip -9` + cifrado `AES-256-GCM` hacia Bucket S3 externo |

> **Nota sobre Root Directory en Railway:** Tanto backend como frontend utilizan el `rootDirectory` raíz (`/`) con `RAILWAY_DOCKERFILE_PATH` explícito porque ambos Dockerfiles emplean el `package-lock.json` de monorepo workspaces en la raíz y la carpeta `infrastructure/`.

---

## 2. Volúmenes Persistentes y Almacenamiento Externo

| Recurso | ID | Tipo / Montaje | Capacidad y Uso Verificado |
|---|---|---|---|
| `stockpilot-mysql-volume` | `3e7301c1-9e3e-4454-b841-036a32565563` | Volumen `/var/lib/mysql` (`stockpilot-mysql`) | `500 MB` asignados, **`162.68 MB` en uso** (`Ready`) |
| `stockpilot-backend-volume` | `c8e4e7aa-ed9a-4dc5-bfa7-3ad1bde23ad5` | Volumen `/data/private_reports` (`stockpilot-backend`) | `500 MB` asignados; `df -h`: `433.3M` usables, **`244.0K` usados (`0%`)**, **`423.4M` disponibles** |
| `stockpilot-mysql-backups` | `6f34eb9e-bafd-4f62-bc80-58e62d6fec47` | Railway Bucket S3 (`stockpilot-mysql-backups-fferee`, región `iad`) | Externo al servicio MySQL; retención `>= 7` días configurada (`BACKUP_RETENTION_DAYS=7`) |

---

## 3. Respaldo Externo Cifrado y Procedimiento de Recuperación

- **Script productivo:** [`infrastructure/scripts/railway-mysql-s3-backup.mjs`](../../infrastructure/scripts/railway-mysql-s3-backup.mjs) ejecutado en imagen Debian `node:22-bookworm-slim` con `default-mysql-client` (compatibilidad nativa con `caching_sha256_password`).
- **Última ejecución cron verificada (`bd01ca80-b839-43fa-9ae0-8faa271ac69b`):**
  - Objeto subido: `backups/mysql/stockpilot_db_20261216_030616.sql.gz.enc` (`74,706` bytes) + `.meta.json`
  - SHA-256 cifrado: `6a5df2e0eb4871bb6d6c99e23c24df148359422b0929d6647cd3cf04f8e1bcd0`
  - SHA-256 gzip: `859d1d8651c54e1d236cd1118ee4c5cdf3a8b86cd445ff21ed1079a5a40dc954`
- **Restauración de prueba verificada en BD aislada (`stockpilot_s3_restore_verify`):** descarga desde S3, validación de ambos SHA-256, descifrado `AES-256-GCM`, descompresión (`391,933` bytes SQL), restauración de **`53` tablas** (`knowledge_documents: 8`, `knowledge_chunks: 88`) y eliminación inmediata de la BD temporal sin afectar `stockpilot_db`.

### Procedimiento de Recuperación ante Desastres
1. Ejecutar verificación y restauración aislada desde entorno autorizado con acceso al bucket y clave (`C:\Users\dell5\.stockpilot-backup-key.txt`):
   ```bash
   node infrastructure/scripts/railway-mysql-s3-backup.mjs --restore-verify --target-db stockpilot_restore_verify
   ```
2. Para restaurar en caso de pérdida total del volumen `/var/lib/mysql`, provisionar servicio MySQL 8.4 limpio, descargar y descifrar el último `.sql.gz.enc` validando su SHA-256 y cargar el SQL sobre la nueva instancia antes de reconectar `stockpilot-backend`.

---

## 4. Cabeceras de Seguridad y Variables Clave Verificadas

- **Frontend (`nginx.railway.conf.template`):** `Strict-Transport-Security: max-age=31536000; includeSubDomains` (sin `preload`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`.
- **Backend (`app.js` / Helmet + CORS):** `Strict-Transport-Security: max-age=31536000; includeSubDomains`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `CORS_ORIGINS=https://stockpilot-frontend-production-e2f8bff5.up.railway.app`, `ALLOW_DEMO_SEED=false`, `DB_SSL=true`, `DB_SSL_REJECT_UNAUTHORIZED=true`, `PRIVATE_REPORTS_DIR=/data/private_reports`.
