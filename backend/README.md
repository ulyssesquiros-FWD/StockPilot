# Backend API REST — StockPilot (`backend/`)

Servidor Node.js + Express + Sequelize + MySQL (3FN) para **StockPilot SaaS**.

## Estructura de Capas
- `src/config/`: Variables de entorno (`env.js`), configuración Sequelize (`database.js`, `database.cjs`).
- `src/models/`: 26 modelos Sequelize normalizados en 3FN con asociaciones multiempresa.
- `src/middlewares/`: `authenticate.js` (JWT + `jti` + `req.tenantId`), `authorize.js` (RBAC 5 roles), `validate.js` (Zod), `rateLimiter.js`, `requestContext.js`, `errorHandler.js`.
- `src/validators/`: Esquemas `Zod` para autenticación, usuarios/configuración, inventario/movimientos/escáner, proveedores/órdenes e IoT.
- `src/services/`: Lógica transaccional (`authService`, `userManagementService`, `auditService`, `inventory/*`, `operationsService`, `integrations/*`, `agents/*`, `iot/*`, `governanceService`).
- `src/controllers/` & `src/routes/`: Exposición REST bajo `/api/v1/*` y `/health`.
- `migrations/` & `seeders/`: Migraciones incrementales MySQL y seeders multiempresa.

## Variables de Entorno (`backend/.env`)
Ver [`backend/.env.example`](.env.example). Variables clave:
- `DB_DIALECT`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`
- `JWT_SECRET`, `JWT_EXPIRES_IN`, `CORS_ORIGINS`
- `BCCR_EMAIL`, `BCCR_TOKEN` (opcional; fallback automático)
- `AI_PROVIDER`, `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` (opcional; fallback SQL determinista)
- `IOT_SHARED_PEPPER`, `N8N_WEBHOOK_SECRET`

## Comandos

```bash
# Desarrollo
npm run dev

# Migraciones y seeders MySQL
npm run db:migrate
npm run db:seed

# Pruebas automatizadas Jest + Supertest (usa SQLite in-memory salvo DB_DIALECT=mysql)
npm test
```
