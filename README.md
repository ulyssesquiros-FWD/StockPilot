# StockPilot · Tu inventario, en control.

Plataforma SaaS multiempresa para gestión inteligente de inventarios diseñada con **React 19 + Vite 8**, **Node.js + Express**, **Sequelize + MySQL (3FN)**, **8 Agentes IA auditables**, **Integraciones externas proxificadas (Tipo de Cambio USD/CRC multi-proveedor / Open Food Facts / DeepSeek)**, **Bodega Inteligente IoT (ESP32 + HX711)**, **Gobernanza Ley N.° 8968** y **Workflows n8n (`WF-01`..`WF-03`)**.

---

## Arquitectura General

- **Frontend (`frontend/src/`)**: React 19 + Vite 8 + CSS Brand System (`#0B1F3A`, `#2563EB`, `#10B981`, `#EAF2FF`, `#17263C`, `#64748B`, `#D99122`, `#D94848`), diseño responsive (`375px`, `768px`, `1280px+`), 44 pantallas implementadas + `/restablecer-contrasena` y `/aceptar-invitacion`, logos originales preservados (`frontend/src/assets/brand/`).
- **Backend (`backend/`)**: API REST `/api/v1/*` modular (`controllers`, `services`, `repositories`, `policies`, `events`, `jobs`, `validators`, `middlewares`, `models`), 37 tablas MySQL (`stockpilot_db`) con Sequelize, orquestador conversacional `/api/v1/ai/*`, reportes privados descargables (`PDF`, `XLSX`, `CSV`) y bienvenida ejecutiva móvil de 72 horas.
- **Seguridad y Gobernanza**: Cookies `HttpOnly` (`sp_access_token`, `sp_refresh_token` rotado con detección de reuso, `sp_csrf_token`), sin JWT en `localStorage`, bloqueo tras 5 fallos (`429 ACCOUNT_LOCKED`), recuperación vía SMTP (`nodemailer`), invitaciones multiempresa con aceptación explícita, RBAC por rol y permisos granulares, eliminación con alcance (`tenant` vs `global`), Helmet (`DENY` + CSP), CORS estricto `403`, validación de URLs (`SEC-10`), `read-excel-file` + `write-excel-file` (sin `xlsx`), escape HTML + iframe `sandbox="allow-modals"` en PDF y neutralización de fórmulas CSV (`SEC-08`).
- **Inventario, IA, Integraciones & IoT**: Traslados atómicos (`POST /movements/transfer`), reservas (`stock_reservations`), secuencias por empresa (`business_sequences`), claves únicas compuestas por `business_id`, 8 agentes IA con `aiSecurityGuard.js` (anti-inyección y cuota diaria por empresa), webhook `n8n` fail-closed (`N8nWebhookEvent`), tipo de cambio multi-proveedor USD/CRC y firmware ESP32 con TLS (`WiFiClientSecure`) y `boot_cnt` NVS (`iot/firmware/esp32_stockpilot_pilot/`).

---

## Inicio Rápido Local

### 1. Instalar dependencias
```bash
npm install
npm --prefix backend install
```

### 2. Configurar variables de entorno
- Copiar `frontend/.env.example` a `frontend/.env` (`VITE_API_URL=/api/v1`).
- Copiar `backend/.env.example` a `backend/.env` y configurar tus credenciales de MySQL (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`, `IOT_SHARED_PEPPER`, SMTP y proveedores externos).

### 3. Preparar MySQL y datos
```bash
# Crear base de datos en MySQL: CREATE DATABASE stockpilot_db;
npm run db:migrate

# Producción (solo catálogo base + bootstrap interactivo/env de primer administrador):
node backend/src/seeders/seedCoreCatalog.js
node backend/scripts/bootstrap-admin.js

# Desarrollo/QA local (opcional, datos de demostración):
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
# Linting frontend (oxlint: 0 errores)
npm run lint

# Pruebas unitarias y componentes React (17 suites / 100 pruebas)
npm run test:frontend

# Pruebas de integración backend (30 suites / 142 pruebas en SQLite y MySQL)
npm run test:backend

# Suite completa (Frontend + Backend)
npm run test:all

# Build de producción Vite (frontend/dist/)
npm run build
```

---

## Flujo Gitflow Aplicado

- `main`: rama estable original preservada sin commits directos.
- `develop`: rama de integración con merges `--no-ff` por cada módulo (`feature/*`).
- `release/v1.0.0`: rama de entrega y estabilización final (ver [`docs/github/PULL_REQUESTS_LOG.md`](docs/github/PULL_REQUESTS_LOG.md)).

Para navegar toda la documentación técnica del proyecto, consulta [`docs/README.md`](docs/README.md) y [`backend/README.md`](backend/README.md).
