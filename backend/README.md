# Backend API REST — StockPilot (`backend/`)

Servidor Node.js + Express + Sequelize + MySQL (3FN) para **StockPilot SaaS**.

## Estructura de Capas
- `src/config/`: Variables de entorno (`env.js`), configuración Sequelize (`database.js`, `database.cjs`).
- `src/models/`: 27 modelos Sequelize normalizados en 3FN con asociaciones multiempresa (incluyendo `ExchangeRate` / `exchange_rates`).
- `src/middlewares/`: `authenticate.js` (JWT + `jti` + `req.tenantId`), `authorize.js` (RBAC 5 roles), `validate.js` (Zod), `rateLimiter.js` (`apiRateLimiter`, `authRateLimiter`, `iotRateLimiter`, `aiRateLimiter`, `exchangeRateLimiter`), `requestContext.js`, `errorHandler.js`.
- `src/validators/`: Esquemas `Zod` para autenticación, usuarios/configuración, inventario/movimientos/escáner, proveedores/órdenes e IoT.
- `src/services/`: Lógica transaccional (`authService`, `userManagementService`, `auditService`, `inventory/*`, `operationsService`, `integrations/*`, `integrations/exchangeRates/*`, `agents/*`, `iot/*`, `governanceService`).
- `src/controllers/` & `src/routes/`: Exposición REST bajo `/api/v1/*` y `/health`.
- `migrations/` & `seeders/`: Migraciones incrementales reversibles MySQL y seeders multiempresa.

## Variables de Entorno (`backend/.env`)
Ver [`backend/.env.example`](.env.example). Variables clave:
- `DB_DIALECT`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`
- `JWT_SECRET`, `JWT_EXPIRES_IN`, `CORS_ORIGINS`
- **Tipo de cambio USD/CRC multi-proveedor:**
  - `EXCHANGE_RATE_PROVIDER` (`paginasweb` por defecto, o `bccr` para adaptador WS legado)
  - `EXCHANGE_RATE_API_URL` (`https://tipodecambio.paginasweb.cr/api`)
  - `EXCHANGE_RATE_REFERENCE_API_URL` (`https://api.frankfurter.dev/v2`)
  - `EXCHANGE_RATE_TIMEOUT_MS` (`8000`), `EXCHANGE_RATE_CACHE_TTL_MINUTES` (`60`), `EXCHANGE_RATE_ALLOW_REFERENCE_RATE` (`true`), `EXCHANGE_RATE_MAX_RETRIES` (`1`)
  - `BCCR_EMAIL`, `BCCR_TOKEN`, `BCCR_NOMBRE` (opcionales; solo usados cuando `EXCHANGE_RATE_PROVIDER=bccr`)
- `AI_ENABLED`, `AI_PROVIDER`, `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` (DeepSeek + fallback determinista `rules_engine`)
- `IOT_SHARED_PEPPER`, `N8N_WEBHOOK_SECRET`

## Comandos

```bash
# Desarrollo
npm run dev

# Migraciones y seeders MySQL
npm run db:migrate
npm run db:seed

# Pruebas automatizadas Jest + Supertest contra MySQL (o SQLite cuando DB_DIALECT=sqlite)
npm test
```
