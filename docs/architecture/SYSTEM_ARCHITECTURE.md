# Arquitectura del Sistema — StockPilot SaaS Full Stack

## 1. Visión General

StockPilot separa estrictamente la capa de presentación (React + Vite), la capa de API y reglas de negocio (Node.js + Express), la persistencia relacional (MySQL + Sequelize), los servicios externos (BCCR, Open Food Facts, DeepSeek), el piloto IoT (ESP32 + HX711 + cámara) y la automatización demostrativa (n8n).

```mermaid
flowchart LR
  U["Usuarios (5 roles)"] -->|HTTPS| FE["Frontend React + Vite"]
  FE -->|REST /api/v1 + JWT| BE["Backend Node.js + Express"]
  BE -->|Sequelize ORM + Transacciones| DB["MySQL 8+ (3FN)"]
  BE -->|Adapter Backend| AI["Proveedor IA (DeepSeek)"]
  BE -->|REST/XML Caché| BCCR["BCCR Tipo de Cambio"]
  BE -->|REST v2| OFF["Open Food Facts"]
  IOT["ESP32 + HX711 + Cámara"] -->|HTTPS X-Device-Key| BE
  BE -.->|Webhooks opcionales| N8N["n8n (3 Workflows)"]
```

## 2. Reglas Arquitectónicas Inviolables

1. **El frontend nunca accede a MySQL ni almacena credenciales de APIs externas.**
2. **Aislamiento multiempresa (Multi-tenant):** Toda operación protegida deduce `req.tenantId` a partir del JWT autenticado y verifica la membresía en `business_user_roles`.
3. **RBAC en servidor:** El frontend adapta la navegación al rol, pero el backend autoriza cada ruta y acción mediante `authenticate` y `authorize`.
4. **Transaccionalidad e idempotencia:** Las mutaciones de existencias actualizan `inventory_balances` y crean `inventory_movements` dentro de una transacción SQL atómica, bloqueando saldos negativos y duplicados por `idempotency_key`.
5. **Confirmación humana:** Ni los agentes de IA ni los eventos ambiguos del piloto IoT alteran existencias o ejecutan compras sin validación y aprobación humana explícita.

## 3. Estructura del Backend (`backend/`)

```text
backend/
  src/
    config/         # Variables de entorno y conexión Sequelize (MySQL / test SQLite)
    models/         # Modelos relacionales 3FN y asociaciones
    migrations/     # Migraciones ordenadas Sequelize CLI
    seeders/        # Datos semilla multiempresa, roles y demo
    middlewares/    # JWT auth, RBAC + tenant, Zod validate, rate limit, errores
    validators/     # Esquemas Zod por dominio
    services/
      inventory/    # Movimientos transaccionales, saldos, ubicaciones, alertas
      agents/       # 8 agentes IA, política conversacional, toolkit (13 herramientas), orquestador y briefing 72h
      reports/      # Generación privada PDF/XLSX/CSV desde chat y API autenticada
      integrations/ # BCCR, PaginasWeb, Frankfurter y Open Food Facts
      iot/          # Dispositivos, calibración y revisión de eventos
    controllers/    # Adaptadores HTTP REST (/api/v1/* y /api/v1/ai/*)
    routes/         # Enrutamiento versionado /api/v1
    utils/          # AppError, logger con redacción, helpers
    tests/          # Pruebas unitarias y de integración (Jest + Supertest)
```

## 4. Subsistema AI Intelligence Experience (`/api/v1/ai/*`)

- **Conversación Natural y Memoria Multi-Turno:** [`conversationalPolicy.js`](../../backend/src/services/agents/conversationalPolicy.js) + `ai_conversations` / `ai_messages`.
- **Toolkit Seguro y Orquestador:** [`agentToolkit.js`](../../backend/src/services/agents/agentToolkit.js) (`13` herramientas verificadas con RBAC) + [`agentOrchestrator.js`](../../backend/src/services/agents/agentOrchestrator.js) con confirmación humana explícita.
- **Reportes Descargables Privados:** [`reportOrchestrator.js`](../../backend/src/services/reports/reportOrchestrator.js) con almacenamiento fuera de rutas estáticas y descarga autenticada.
- **Bienvenida Ejecutiva 72 Horas:** [`welcomeBriefingService.js`](../../backend/src/services/agents/welcomeBriefingService.js) conectado a `WelcomeBriefing.jsx` en Dashboard.
- **AI Usage & Token Cost Intelligence (`/api/v1/ai/usage/*`, `/api/v1/ai/pricing*`):** Instrumentación contable en [`aiProviderAdapter.js`](../../backend/src/services/agents/aiProviderAdapter.js), catálogo versionado [`aiPricingService.js`](../../backend/src/services/agents/aiPricingService.js), streaming SSE [`aiUsageEvents.js`](../../backend/src/services/agents/aiUsageEvents.js) e interfaz en 3 niveles (Dashboard, Chat y Centro de IA [`AIUsageCostPage.jsx`](../../frontend/src/pages/ai/AIUsageCostPage.jsx)).
- **AI Usage Budgets, Limits & Smart Alerts (`/api/v1/ai/budgets*`, `/alerts*`, `/budget-requests*`):** Motor preventivo en [`aiBudgetService.js`](../../backend/src/services/agents/aiBudgetService.js) (precedencia empresa/rol/usuario, reservas atómicas `LOCK.UPDATE`, 4 políticas y flujo de ampliaciones temporales) + alertas deduplicadas en [`aiAlertService.js`](../../backend/src/services/agents/aiAlertService.js).
- **Smart Warehouse Simulation & Intelligent Monitoring (`/api/v1/iot/warehouses/*`):** Arquitectura desacoplada de adaptadores (`SimulationHardwareAdapter` / `ESP32HardwareAdapter`), vigilancia por bodega, pesaje con guarda anti-redondeo ambiguo, cámaras simuladas, supervisión de agentes (`AG-07`, `AG-01`, `AG-06`, `ORCH`), inventario simulado aislado, notificaciones solo con cambios y reportes PDF/XLSX/CSV en modo simulación.
- Documentación detallada en [`docs/ai/`](../ai/AI_CONVERSATIONAL_EXPERIENCE.md), [`AI_USAGE_COST_INTELLIGENCE.md`](../ai/AI_USAGE_COST_INTELLIGENCE.md), [`AI_USAGE_BUDGETS_ALERTS.md`](../ai/AI_USAGE_BUDGETS_ALERTS.md) y [`SMART_WAREHOUSE_SIMULATION.md`](../iot/SMART_WAREHOUSE_SIMULATION.md).
