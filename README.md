# StockPilot · Tu inventario, en control.

Plataforma SaaS multiempresa para gestión inteligente de inventarios diseñada con **React 19 + Vite 8**, **Node.js + Express**, **Sequelize + MySQL (3FN)**, **8 Agentes IA auditables**, **Integraciones externas proxificadas (Tipo de Cambio USD/CRC multi-proveedor / Open Food Facts / DeepSeek)**, **Bodega Inteligente IoT (ESP32 + HX711)**, **Gobernanza Ley N.° 8968** y **Workflows n8n (`WF-01`..`WF-03`)**.

---

## Arquitectura General

- **Frontend (`src/`)**: React 19 + Vite + CSS Brand System (`#0B1F3A`, `#2563EB`, `#10B981`, `#EAF2FF`, `#17263C`, `#64748B`, `#D99122`, `#D94848`), diseño responsive (`375px`, `768px`, `1280px+`), 44 pantallas implementadas según catálogo oficial.
- **Backend (`backend/`)**: API REST `/api/v1/*` por capas (rutas, validadores `Zod`, controladores, servicios transaccionales, 28 tablas MySQL 3FN, migraciones y seeders MySQL).
- **Seguridad y Gobernanza**: Autenticación JWT con revocación `jti`, contraseñas con `bcryptjs`, RBAC de 5 roles (`admin`, `manager`, `operator`, `purchasing`, `auditor`), aislamiento estricto por empresa (`req.tenantId`), protección anti-negativos y concurrencia (`LOCK.UPDATE` + `version` + `idempotencyKey`), bitácora `audit_logs` y flujo de eliminación de cuenta en 5 pasos (Ley N.° 8968 CR).
- **IA, Integraciones & IoT**: 8 agentes (`AG-01`..`AG-08`) con redacción PII y fallback SQL determinista; arquitectura multi-proveedor de tipo de cambio USD/CRC (`PaginasWeb` compra/venta + respaldo MySQL `exchange_rates` + `Frankfurter v2` solo referencial + adaptador `BCCR` preservado) y Open Food Facts v2 sin secretos en navegador; piloto ESP32 + HX711 + firmware `.ino` con revisión humana (`pending_review`).

---

## Inicio Rápido Local

### 1. Instalar dependencias
```bash
npm install
npm --prefix backend install
```

### 2. Configurar variables de entorno
- Copiar `.env.example` a `.env` en la raíz (`VITE_API_URL=/api/v1`).
- Copiar `backend/.env.example` a `backend/.env` y configurar tus credenciales de MySQL (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`).

### 3. Preparar MySQL y datos semilla
```bash
# Crear base de datos en MySQL: CREATE DATABASE stockpilot_db;
npm run db:migrate
npm run db:seed
```

### 4. Levantar Backend + Frontend
```bash
# Terminal 1: Backend Express en puerto 4000
npm run dev:backend

# Terminal 2: Frontend Vite en puerto 5173 (con proxy /api/v1 -> http://localhost:4000)
npm run dev
```

---

## Credenciales de Prueba Semilla (`db:seed`)

### Empresa 1 — `StockPilot Demo S.A.`
| Rol oficial | Correo | Contraseña |
|---|---|---|
| Administrador (`admin`) | `admin@stockpilot.com` | `Admin123!` |
| Encargado de inventario (`manager`) | `manager@stockpilot.com` | `Manager123!` |
| Operador de almacén (`operator`) | `operator@stockpilot.com` | `Operator123!` |
| Responsable de compras (`purchasing`) | `compras@stockpilot.com` | `Compras123!` |
| Auditor (`auditor`) | `auditor@stockpilot.com` | `Auditor123!` |

### Empresa 2 — `Ferretería El Roble S.A.` (Aislamiento Multiempresa)
- Administrador (`admin`): `admin@elroble.cr` / `Roble123!`

---

## Pruebas Automatizadas, Lint y Build

```bash
# Linting frontend (0 errores)
npm run lint

# Pruebas unitarias y componentes React (11 suites / 75 tests)
npm test -- --watchAll=false

# Pruebas de integración backend (16 suites / 53 tests contra MySQL 9.3.0)
npm --prefix backend test

# Suite completa (Frontend + Backend)
npm run test:all

# Build de producción Vite
npm run build
```

---

## Flujo Gitflow Aplicado

- `main`: rama estable original preservada sin commits directos.
- `develop`: rama de integración con merges `--no-ff` por cada módulo (`feature/*`).
- `release/v1.0.0`: rama de entrega y estabilización final (ver [`docs/github/PULL_REQUESTS_LOG.md`](docs/github/PULL_REQUESTS_LOG.md)).

Para navegar toda la documentación técnica del proyecto, consulta [`docs/README.md`](docs/README.md) y [`backend/README.md`](backend/README.md).
