# Guía de Despliegue y Operación en Producción — StockPilot

## 1. Requisitos de Infraestructura
- **Node.js**: 20 LTS o superior.
- **Base de datos**: MySQL 8.0+ (motor `InnoDB`, charset `utf8mb4_unicode_ci`).
- **Proxy inverso / TLS**: Nginx, Caddy o Cloud Load Balancer terminando HTTPS (TLS 1.2/1.3).
- **Orquestación externa opcional**: n8n (autoalojado o contenedor Docker separado).

## 2. Variables de Entorno (`backend/.env`)
Configurar a partir de [`backend/.env.example`](../../backend/.env.example):
- `NODE_ENV=production` y `APP_URL=https://app.tudominio.com`
- `PORT=4000`
- `DB_DIALECT=mysql`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` (usuario dedicado, **nunca `root`**), `DB_PASSWORD` (≥ 12 caracteres), `DB_SSL=true`, `DB_SSL_REJECT_UNAUTHORIZED=true`
- `JWT_SECRET` (clave aleatoria ≥ 32 caracteres), `JWT_EXPIRES_IN=8h`, `JWT_REFRESH_EXPIRES_IN=7d`
- `IOT_SHARED_PEPPER` (≥ 24 caracteres únicos)
- `CORS_ORIGINS=https://app.tudominio.com` (HTTPS obligatorio, sin `*`)
- `SMTP_HOST`, `SMTP_PORT`, `EMAIL_FROM` (requeridos para recuperación de contraseña e invitaciones)
- `N8N_WEBHOOK_ENABLED=false` (o `true` con `N8N_WEBHOOK_SECRET` ≥ 24 caracteres)
- `AI_PROVIDER=deepseek`, `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`, `AI_DAILY_TENANT_QUOTA=100`
- Verificar arranque con [`infrastructure/deployment/deploy-checklist.sh`](../../infrastructure/deployment/deploy-checklist.sh) y lista [`PRODUCTION_HARDENING_CHECKLIST.md`](./PRODUCTION_HARDENING_CHECKLIST.md).

## 3. Build Frontend, Migraciones MySQL y Bootstrap Inicial
1. Instalar dependencias:
   ```bash
   npm ci
   npm --prefix backend ci
   ```
2. Ejecutar migraciones Sequelize en MySQL:
   ```bash
   npm run db:migrate
   ```
3. Inicializar catálogo base y primer administrador de producción (**no usar `db:seed` demo en producción**):
   ```bash
   node backend/src/seeders/seedCoreCatalog.js
   node backend/scripts/bootstrap-admin.js
   ```
4. Generar bundle estático de producción del frontend React/Vite (`frontend/dist/`):
   ```bash
   npm run build
   ```
5. Sondeo de salud en despliegue (`GET /api/v1/health/live` y `GET /api/v1/health/ready`): [`infrastructure/monitoring/healthcheck-probe.sh`](../../infrastructure/monitoring/healthcheck-probe.sh).

## 4. Respaldos, Restauración y Rollback MySQL
- **Respaldo diario automatizado (`mysqldump`)**:
  ```bash
  mysqldump --single-transaction --routines --triggers -h $DB_HOST -u $DB_USER -p $DB_NAME > backup_stockpilot_$(date +%F).sql
  ```
- **Restauración ante incidentes**:
  ```bash
  mysql -h $DB_HOST -u $DB_USER -p $DB_NAME < backup_stockpilot_YYYY-MM-DD.sql
  ```
- **Rollback de esquema**:
  ```bash
  npx --prefix backend sequelize-cli db:migrate:undo --config backend/src/config/database.cjs --migrations-path backend/migrations
  ```

## 5. Lista de Verificación Pre-Despliegue
- [ ] `NODE_ENV=production` y `CORS_ORIGINS` restringido al dominio oficial.
- [ ] HTTPS habilitado y HSTS configurado en el proxy inverso.
- [ ] Revisión legal completada sobre los borradores `v1.0` de Privacidad y Términos antes de apertura pública.
- [ ] `npm run lint`, `npm test -- --watchAll=false`, `npm --prefix backend test` y `npm run build` en verde.
