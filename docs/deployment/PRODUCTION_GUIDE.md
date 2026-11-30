# Guía de Despliegue y Operación en Producción — StockPilot

## 1. Requisitos de Infraestructura
- **Node.js**: 20 LTS o superior.
- **Base de datos**: MySQL 8.0+ (motor `InnoDB`, charset `utf8mb4_unicode_ci`).
- **Proxy inverso / TLS**: Nginx, Caddy o Cloud Load Balancer terminando HTTPS (TLS 1.2/1.3).
- **Orquestación externa opcional**: n8n (autoalojado o contenedor Docker separado).

## 2. Variables de Entorno (`backend/.env`)
Configurar a partir de [`backend/.env.example`](../../backend/.env.example):
- `NODE_ENV=production`
- `PORT=4000`
- `DB_DIALECT=mysql`
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`
- `JWT_SECRET` (clave aleatoria criptográfica ≥ 32 bytes) y `JWT_EXPIRES_IN=8h`
- `CORS_ORIGINS=https://app.tudominio.com`
- `BCCR_EMAIL`, `BCCR_TOKEN` (opcional; fallback automático ante indisponibilidad)
- `AI_PROVIDER=deepseek`, `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` (opcional; fallback SQL determinista ante indisponibilidad)
- `N8N_WEBHOOK_SECRET` (opcional para autenticar `/api/v1/integrations/n8n-log`)

## 3. Build Frontend y Migraciones MySQL
1. Instalar dependencias:
   ```bash
   npm ci
   npm --prefix backend ci
   ```
2. Ejecutar migraciones Sequelize en MySQL:
   ```bash
   npm run db:migrate
   ```
3. (Solo ambientes demo/QA) Cargar datos semilla iniciales:
   ```bash
   npm run db:seed
   ```
4. Generar bundle estático de producción del frontend React/Vite (`dist/`):
   ```bash
   npm run build
   ```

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
