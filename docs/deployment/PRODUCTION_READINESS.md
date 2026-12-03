# Guía de Preparación para Producción — StockPilot v1.1

> **Distinción obligatoria de estado:**
> - **Preparado para producción:** Código, migraciones, seguridad, pruebas y guías verificadas localmente (`Sí`, para el núcleo SaaS + simulador IoT + 8 agentes deterministas).
> - **Desplegado en producción:** **`No`** (no se ha ejecutado despliegue a servidor remoto ni dominio público en esta iteración).
> - **Verificado en producción:** **`No`** (pendiente de aprovisionamiento de infraestructura, TLS, credenciales externas y hardware físico).

---

## 1. Arquitectura de Despliegue Recomendada

- **Frontend (React + Vite):** Build estático (`npm run build` -> `dist/`) servido vía Nginx / CDN con fallback SPA (`try_files $uri /index.html;`) y proxy reverso `/api/v1` hacia el backend Express.
- **Backend (Node.js 22 + Express):** Proceso gestionado (`systemd` o `PM2` o contenedor Docker) escuchando en `127.0.0.1:4000` detrás de proxy inverso TLS (HTTPS).
- **Base de datos (MySQL 8.0+ / 9.3):** Instancia dedicada con almacenamiento persistente, respaldos automáticos diarios (`docs/deployment/BACKUP_AND_RESTORE.md`) y usuario de mínimo privilegio.

---

## 2. Usuario MySQL de Mínimo Privilegio (Producción)

No utilizar `root` en producción. Crear un usuario dedicado únicamente para la aplicación y otro de solo lectura para respaldos:

```sql
CREATE DATABASE IF NOT EXISTS stockpilot_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER 'stockpilot_app'@'127.0.0.1' IDENTIFIED BY 'REEMPLAZAR_CLAVE_FUERTE';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES
  ON stockpilot_db.* TO 'stockpilot_app'@'127.0.0.1';

CREATE USER 'stockpilot_backup'@'127.0.0.1' IDENTIFIED BY 'REEMPLAZAR_CLAVE_RESPALDO';
GRANT SELECT, LOCK TABLES, SHOW VIEW, EVENT, TRIGGER
  ON stockpilot_db.* TO 'stockpilot_backup'@'127.0.0.1';

FLUSH PRIVILEGES;
```

---

## 3. Variables de Entorno Obligatorias en Producción (`backend/.env`)

```env
NODE_ENV=production
PORT=4000
DB_DIALECT=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=stockpilot_db
DB_USER=stockpilot_app
DB_PASSWORD=<clave_fuerte>

JWT_SECRET=<minimo_64_caracteres_aleatorios>
JWT_EXPIRES_IN=8h
CORS_ORIGINS=https://app.tudominio.com
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=300
IOT_SHARED_PEPPER=<secreto_aleatorio_unico>
N8N_WEBHOOK_SECRET=<secreto_compartido_n8n>

# IA Generativa (DeepSeek validado en v1.2; activar AI_ENABLED=true solo con AI_API_KEY rotada y segura)
AI_ENABLED=false
AI_PROVIDER=deepseek
AI_MODEL=deepseek-flash
AI_API_KEY=
AI_BASE_URL=https://api.deepseek.com
AI_TIMEOUT_MS=30000
AI_MAX_TOKENS=800
AI_MAX_CONCURRENT=3

# Integraciones Externas — Tipo de Cambio Multi-Proveedor (USD/CRC)
EXCHANGE_RATE_PROVIDER=paginasweb
EXCHANGE_RATE_API_URL=https://tipodecambio.paginasweb.cr/api
EXCHANGE_RATE_REFERENCE_API_URL=https://api.frankfurter.dev/v2
EXCHANGE_RATE_TIMEOUT_MS=8000
EXCHANGE_RATE_CACHE_TTL_MINUTES=60
EXCHANGE_RATE_ALLOW_REFERENCE_RATE=true
EXCHANGE_RATE_MAX_RETRIES=1

# Adaptador legado BCCR WS (solo si EXCHANGE_RATE_PROVIDER=bccr)
BCCR_EMAIL=
BCCR_TOKEN=
BCCR_NOMBRE=StockPilot
BCCR_TIMEOUT_MS=8000
OFF_BASE_URL=https://world.openfoodfacts.org/api/v2
OFF_TIMEOUT_MS=8000
```

> **Guardas automáticas activas en v1.1:**
> 1. `env.assertProductionSecurity()` detiene el arranque si `NODE_ENV=production` detecta `JWT_SECRET` débil, `IOT_SHARED_PEPPER` por defecto o `CORS_ORIGINS=*`.
> 2. `202611280001-demo-seed.js` rechaza sembrar cuentas demo en producción.
> 3. `LoginPage.jsx` oculta automáticamente el panel de cuentas demo en builds de producción (`import.meta.env.PROD`).

---

## 4. Runbook de Despliegue, Salud y Rollback

### 4.1 Despliegue
1. Respaldar `stockpilot_db` previo a cualquier cambio (`docs/deployment/BACKUP_AND_RESTORE.md`).
2. Instalar dependencias limpias (`npm ci` en raíz y `npm --prefix backend ci`).
3. Ejecutar migraciones Sequelize: `NODE_ENV=production npm --prefix backend run db:migrate`.
4. Compilar frontend: `VITE_API_URL=/api/v1 npm run build`.
5. Reiniciar proceso backend y verificar `GET /api/v1/health` -> HTTP `200` con `database.connected: true`.

### 4.2 Monitoreo y Health Checks
- Endpoint de salud: `GET /api/v1/health` (devuelve `200` si MySQL responde, `503` si falla).
- Trazabilidad de peticiones: cabecera `X-Request-Id` en cada respuesta + logs JSON estructurados y redactados en `stdout`/`stderr`.

### 4.3 Rollback
1. Si falla una migración: `NODE_ENV=production npx --prefix backend sequelize-cli db:migrate:undo` (o restaurar el dump previo si hubo alteraciones de datos).
2. Revertir release anterior de código (`git checkout <tag_anterior>`) y reiniciar servicio.
3. Re-validar `/api/v1/health` y flujo de login/lectura de inventario.
