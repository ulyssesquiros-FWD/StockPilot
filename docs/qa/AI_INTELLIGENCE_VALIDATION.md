# Reporte de Validación — StockPilot AI Intelligence Experience (`2026-12-07`)

> **Fecha de ejecución:** 7 de diciembre de 2026 (`2026-12-07`)  
> **Rama:** `feature/ai-intelligence-experience`  
> **Transparencia:** Se distinguen explícitamente las ejecuciones **en vivo contra DeepSeek + MySQL real**, las suites automatizadas contra **SQLite en memoria / MySQL** y las pruebas unitarias con **mocks**.

---

## 1. Resumen de Resultados Automatizados

| Suite / Verificación | Entorno real | Resultado | Conteo exacto |
|---|---|---|---|
| **Backend completo (`npm --prefix backend test`)** | SQLite en memoria (`AI_ENABLED=false`) | **PASS** | **`27/27` suites, `123/123` tests** (`110.598 s`) |
| **Suite nueva AI Intelligence (`ai_intelligence_experience.integration.test.js`)** | Express + Supertest + Sequelize | **PASS** | **`15/15` tests** (`5.624 s`) |
| **Migración MySQL idempotente (`npm --prefix backend run db:migrate`)** | MySQL local (`development`) | **PASS** | `202612070001-ai-intelligence-experience` migrada (`0.509 s`); 2da corrida `"already up to date"` |
| **Frontend completo (`npm run test:frontend`)** | Jest + React Testing Library (`jsdom`) | **PASS** | **`14/14` suites, `90/90` tests** (`13.599 s`) |
| **Linter (`npm run lint`)** | `oxlint` (repo completo) | **PASS** | **`0` errores** |
| **Build de producción (`npm run build`)** | Vite `v8.4.1` | **PASS** | Build limpio (`1.53 s`) |
| **Auditoría de dependencias (`npm audit --omit=dev --audit-level=high`)** | Frontend + Backend | **PASS** | **`0` vulnerabilidades high/critical** (`0` en frontend, `2` moderate heredadas de `uuid`/`sequelize` en backend) |

---

## 2. Verificación Real en Vivo con DeepSeek + MySQL (`2026-12-07`)

Ejecutada usando la configuración real de `backend/.env` (`AI_ENABLED=true`, `AI_PROVIDER=deepseek`, `AI_MODEL=deepseek-flash`) sin exponer credenciales:

| Prueba en vivo | Origen devuelto | Modelo | Tokens (prompt / completion) | Latencia | Resultado verificado |
|---|---|---|---|---|---|
| **Chat conversacional natural + MySQL grounding** (`AG-01` + 4 herramientas) | `provider` | `deepseek-flash` | `2802` (`2544` / `258`) | `940 ms` | **PASS** — Español natural sin `##`/`**`; respondió con las 4 categorías reales, 8 productos y 125 unidades de MySQL. |
| **Generación de reporte PDF desde el chat** (`Prepara un PDF de los productos con stock crítico`) | `provider` | `deepseek-flash` | `1343` | `464 ms` | **PASS** — Creó archivo real `completed` (`5046` bytes) con los 3 productos prioritarios reales y texto natural de confirmación. |
| **Bienvenida inteligente 72h** (`getWelcomeBriefing`, `forceRefresh: true`) | `provider` | `deepseek-flash` | `1211` | `2494 ms` | **PASS** — Saludo *"Buenos días, Ulysses."* y narración real de movimientos/alertas en ventana móvil de 72 horas. |

---

## 3. Cobertura Verificada por Área

- **Conversación natural (`ai_intelligence_experience.integration.test.js`):** ausencia de `##`, `###`, `**` y bloques de código en conversación estándar; memoria multi-turno en `ai_conversations` y `ai_messages`; rechazo `404` ante acceso cruzado multiempresa; bloqueo `400/422` ante prompt injection.
- **Reportes privados (`PDF`, `XLSX`, `CSV`):**
  - Verificados bytes reales `%PDF-1.4` (PDF), firma `PK` (`0x50 0x4B`, XLSX OOXML) y UTF-8 BOM + neutralización de formula injection `'=cmd` (CSV).
  - Verificados `403` por acceso de otra empresa (IDOR/BOLA), `403` para rol sin permiso `reports:read` (`operator`), `410` por expiración, `404` por reporte inexistente y auditoría `DOWNLOAD_AI_REPORT` en `audit_logs`.
- **Bienvenida inteligente 72h:** ventana exacta de `72 * 60 * 60 * 1000` ms en `America/Costa_Rica`; distinción explícita entre empresa con actividad vs empresa con cero actividad (*"Todo está tranquilo por ahora..."*); ocultamiento RBAC de módulos no autorizados para `operator`; manejo honesto de estado `partial` ante fallo simulado de fuente; distinción `origin: 'simulation'` vs `hardware` (`iotPhysicalCount: 0`).
- **Toolkit, confirmación humana y métricas:** verificación de `authorized: false` en herramientas restringidas por rol, flujo completo de propuesta `pending_confirmation` → bloqueo de ejecución por segundo tenant (`403`) → confirmación explícita del dueño (`executed`) y conteo en `GET /api/v1/ai/metrics`.
- **Interfaz Frontend ([`aiIntelligenceExperience.test.jsx`](../../frontend/src/tests/aiIntelligenceExperience.test.jsx)):** pruebas unitarias/RTL de `NaturalMessageContent`, `ReportDownloadCard` (con mock de `aiService.downloadReport`), `BriefingSummary` y `BriefingPriorityCard`.

---

## 4. Qué fue probado con Mocks vs Real
- **Probado con DeepSeek real y MySQL real:** chat natural con categorías reales de MySQL, generación de reporte PDF vía lenguaje natural y bienvenida ejecutiva 72h (`5356` tokens acumulados en 3 llamadas).
- **Probado en suite automatizada con motor determinista (`AI_ENABLED=false`, SQLite en memoria):** los `123` tests del backend (`27` suites), más prueba mockeada de proveedor en `ai_agents_provider_mock.integration.test.js` (`18` tests) y prueba unitaria mockeada de componentes React (`90` tests frontend).
- **Pendiente exclusivo en entorno productivo del usuario:** ejecución continua en CI sobre MySQL 8.4 tras PR y configuración de credenciales reales de producción (nunca almacenadas en Git).
