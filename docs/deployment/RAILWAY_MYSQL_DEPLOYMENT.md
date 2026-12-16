# Despliegue Oficial en Producción — Railway + MySQL 8.4 (StockPilot)

> **Decisión arquitectónica confirmada:** StockPilot utiliza **MySQL 8.4** administrado dentro del proyecto Railway mediante **Sequelize**, conservando intactos todos los modelos y las `12` migraciones MySQL verificadas. **No se utiliza Supabase ni PostgreSQL.**

---

## 1. Topología de Servicios en Railway

| Servicio Railway | Tecnología / Imagen | Puerto | Volumen Persistente | Healthcheck |
|---|---|---|---|---|
| **`stockpilot-mysql`** | `mysql:8.4` | `3306` (red privada) | `/var/lib/mysql` | Nativo MySQL |
| **`stockpilot-backend`** | Node.js 22 + Express (`infrastructure/docker/Dockerfile.backend`) | `4000` (HTTPS público + interno) | `/data/private_reports` | `/api/v1/health/ready` |
| **`stockpilot-frontend`** | React + Vite + Nginx (`infrastructure/docker/Dockerfile.frontend.railway`) | `${PORT}` (`8080` detrás de HTTPS) | N/A (estático + proxy `/api/v1/`) | `/health` |

---

## 2. Almacenamiento Persistente de Reportes y Respaldos MySQL

- **Reportes privados (`PDF` / `XLSX` / `CSV`):** [`reportStorageService.js`](../../backend/src/services/reports/reportStorageService.js) lee `PRIVATE_REPORTS_DIR=/data/private_reports`, montado sobre un Railway Volume persistente y asegurado con [`backend-entrypoint.sh`](../../infrastructure/docker/backend-entrypoint.sh) (`su-exec stockpilot`) para sobrevivir reinicios y redeploys sin depender del disco efímero del contenedor.
- **Persistencia MySQL 8.4:** El servicio `stockpilot-mysql` monta un volumen persistente en `/var/lib/mysql` e incluye [`railway-mysql-backup.sh`](../../infrastructure/scripts/railway-mysql-backup.sh) para generar respaldos `mysqldump --single-transaction`.

---

## 3. Seguridad y Variables de Producción

- **`DB_DIALECT=mysql`** conectado por red privada (`${{stockpilot-mysql.RAILWAY_PRIVATE_DOMAIN}}`) con usuario dedicado (`stockpilot_app`, nunca `root`).
- **`DB_SSL=true`** con `DB_SSL_REJECT_UNAUTHORIZED=true` y certificado CA anclado mediante `DB_SSL_CA_BASE64`.
- **`CORS_ORIGINS`** y **`APP_URL`** restringidos al dominio HTTPS del frontend.
- **`JWT_SECRET`** (64 caracteres) e **`IOT_SHARED_PEPPER`** (48 caracteres) de alta entropía.
- **`AI_ENABLED=true`** con DeepSeek (`deepseek-flash`) configurado exclusivamente en variables secretas del backend.

---

## 4. Ejecución de Migraciones y Semilla

```bash
# Desde el contenedor de backend (o railway ssh -s stockpilot-backend)
npx sequelize-cli db:migrate
npx sequelize-cli db:seed:all
```

Todas las migraciones (`202611280001` a `202612150001`) y el seeder base (`seedDemoData.js`) están verificados contra MySQL 8.4 sin pérdida de esquema ni datos.
