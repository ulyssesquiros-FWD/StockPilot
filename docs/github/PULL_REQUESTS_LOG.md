# Bitácora de Pull Requests — StockPilot

> **Estado de conexión remota:** Durante la ejecución en el entorno local, `gh auth status` reportó sesión no autenticada y el sandbox no cuenta con acceso de red. Por ello, cada rama `feature/*` y `release/v1.0.0` se preparó e integró localmente hacia `develop` con merge commits `--no-ff` limpios (conservando intacta `main`), y aquí se documentan los Pull Requests listos para abrir o revisar en GitHub una vez que el usuario autentique `gh` y haga `git push`.

| # | Rama origen | Rama destino | Título del PR | Estado local | Estado remoto GitHub |
|---|---|---|---|---|---|
| PR-00 | `feature/preserve-local-enhancements` | `develop` | `feat(movements): preserve local batch movements, import modal and AI workflow updates` | Integrada en `develop` (`--no-ff`) | Pendiente de push / PR |
| PR-01 | `feature/project-audit` | `develop` | `docs(audit): repository audit, 44-mockup matrix, traceability matrix & GitHub templates` | Integrada en `develop` (`--no-ff`) | Pendiente de push / PR |
| PR-02 | `feature/backend-architecture` | `develop` | `feat(backend): initialize Express layered architecture, security middlewares & CI` | Integrada en `develop` (`--no-ff`) | Pendiente de push / PR |
| PR-03 | `feature/database-mysql` | `develop` | `feat(database): add 26-table 3FN Sequelize schema, migrations, seeds and ER docs` | Integrada en `develop` (`--no-ff`) | Pendiente de push / PR |
| PR-04 | `feature/authentication-jwt` | `develop` | `feat(auth): implement bcrypt/JWT authentication, sessions, password reset & tests` | Integrada en `develop` (`--no-ff`) | Pendiente de push / PR |
| PR-05 | `feature/multi-tenant-rbac` | `develop` | `feat(rbac): implement 5-role permissions, strict tenant isolation & user/settings API` | Integrada en `develop` (`--no-ff`) | Pendiente de push / PR |
| PR-06 | `feature/inventory-management` | `develop` | `feat(inventory): implement catalog, locations, balances, transactional Kardex & scanner` | Integrada en `develop` (`--no-ff`) | Pendiente de push / PR |
| PR-07 | `feature/suppliers-alerts-reports` | `develop` | `feat(operations): implement suppliers, replenishment approvals, alerts, dashboard & reports` | Integrada en `develop` (`--no-ff`) | Pendiente de push / PR |
| PR-08 | `feature/external-integrations` | `develop` | `feat(integrations): implement BCCR & Open Food Facts backend services with cache & logs` | Integrada en `develop` (`--no-ff`) | Pendiente de push / PR |
| PR-09 | `feature/ai-agents` | `develop` | `feat(ai): implement DeepSeek adapter & 8 auditable backend AI agents (AG-01..AG-08)` | Integrada en `develop` (`--no-ff`) | Pendiente de push / PR |
| PR-10 | `feature/smart-warehouse-iot` | `develop` | `feat(iot): implement Smart Warehouse devices, calibrations, human review & ESP32 sketch` | Integrada en `develop` (`--no-ff`) | Pendiente de push / PR |
| PR-11 | `feature/governance` | `develop` | `feat(governance): implement Ley 8968 privacy, terms, consents, verified deletion & audit` | Integrada en `develop` (`--no-ff`) | Pendiente de push / PR |

| PR-12 | `feature/n8n-workflows` | `develop` | `feat(n8n): add WF-01, WF-02 and WF-03 academic automation workflows` | Integrada en `develop` (`--no-ff`) | Pendiente de push / PR |

| PR-13 | `feature/stockpilot-ui-mockups` | `develop` | `feat(frontend): rebuild SaaS UI across 44 mockups connected to Express API` | Integrada en `develop` (`--no-ff`) | Pendiente de push / PR |

| PR-14 | `feature/testing` | `develop` | `test(qa): complete T-01..T-12 suites, security docs and traceability matrices` | Integrada en `develop` (`--no-ff`) | Pendiente de push / PR |

| PR-15 | `release/v1.0.0` | `main` | `chore(release): prepare StockPilot SaaS v1.0.0 release documentation` | Preparada localmente desde `develop` (`main` intacta en `a7d7970`) | Pendiente de push / PR final |