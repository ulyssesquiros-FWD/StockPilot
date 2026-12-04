# Bitácora de Pull Requests — StockPilot

> **Estado de conexión remota:** Todas las ramas `main`, `develop`, `release/*` y `feature/*` están publicadas en el repositorio oficial `https://github.com/ulyssesquiros-FWD/StockPilot.git` (conservando las ramas `feature/*` y `release/*` para trazabilidad histórica).

| # | Rama origen | Rama destino | Título del PR | Estado local | Estado remoto GitHub |
|---|---|---|---|---|---|
| PR-00 | `feature/preserve-local-enhancements` | `develop` | `feat(movements): preserve local batch movements, import modal and AI workflow updates` | Integrada en `develop` (`--no-ff`) | Rama publicada en `origin` |
| PR-01 | `feature/project-audit` | `develop` | `docs(audit): repository audit, 44-mockup matrix, traceability matrix & GitHub templates` | Integrada en `develop` (`--no-ff`) | Rama publicada en `origin` |
| PR-02 | `feature/backend-architecture` | `develop` | `feat(backend): initialize Express layered architecture, security middlewares & CI` | Integrada en `develop` (`--no-ff`) | Rama publicada en `origin` |
| PR-03 | `feature/database-mysql` | `develop` | `feat(database): add 26-table 3FN Sequelize schema, migrations, seeds and ER docs` | Integrada en `develop` (`--no-ff`) | Rama publicada en `origin` |
| PR-04 | `feature/authentication-jwt` | `develop` | `feat(auth): implement bcrypt/JWT authentication, sessions, password reset & tests` | Integrada en `develop` (`--no-ff`) | Rama publicada en `origin` |
| PR-05 | `feature/multi-tenant-rbac` | `develop` | `feat(rbac): implement 5-role permissions, strict tenant isolation & user/settings API` | Integrada en `develop` (`--no-ff`) | Rama publicada en `origin` |
| PR-06 | `feature/inventory-management` | `develop` | `feat(inventory): implement catalog, locations, balances, transactional Kardex & scanner` | Integrada en `develop` (`--no-ff`) | Rama publicada en `origin` |
| PR-07 | `feature/suppliers-alerts-reports` | `develop` | `feat(operations): implement suppliers, replenishment approvals, alerts, dashboard & reports` | Integrada en `develop` (`--no-ff`) | Rama publicada en `origin` |
| PR-08 | `feature/external-integrations` | `develop` | `feat(integrations): implement BCCR & Open Food Facts backend services with cache & logs` | Integrada en `develop` (`--no-ff`) | Rama publicada en `origin` |
| PR-09 | `feature/ai-agents` | `develop` | `feat(ai): implement DeepSeek adapter & 8 auditable backend AI agents (AG-01..AG-08)` | Integrada en `develop` (`--no-ff`) | Rama publicada en `origin` |
| PR-10 | `feature/smart-warehouse-iot` | `develop` | `feat(iot): implement Smart Warehouse devices, calibrations, human review & ESP32 sketch` | Integrada en `develop` (`--no-ff`) | Rama publicada en `origin` |
| PR-11 | `feature/governance` | `develop` | `feat(governance): implement Ley 8968 privacy, terms, consents, verified deletion & audit` | Integrada en `develop` (`--no-ff`) | Rama publicada en `origin` |
| PR-12 | `feature/n8n-workflows` | `develop` | `feat(n8n): add WF-01, WF-02 and WF-03 academic automation workflows` | Integrada en `develop` (`--no-ff`) | Rama publicada en `origin` |
| PR-13 | `feature/stockpilot-ui-mockups` | `develop` | `feat(frontend): rebuild SaaS UI across 44 mockups connected to Express API` | Integrada en `develop` (`--no-ff`) | Rama publicada en `origin` |
| PR-14 | `feature/testing` | `develop` | `test(qa): complete T-01..T-12 suites, security docs and traceability matrices` | Integrada en `develop` (`--no-ff`) | Rama publicada en `origin` |
| PR-15 | `release/v1.0.0` | `main` | `chore(release): prepare StockPilot SaaS v1.0.0 release documentation` | Integrada en `main` (`PR #3` / `PR #5`) | **PR #3 & PR #5 `MERGED` en GitHub** (`d8be73d` / `b764161`) |
| PR-16 | `fix/restore-original-logos` | `develop` | `fix(branding): restore original StockPilot logos` | Integrada en `develop` | **PR #4 `MERGED` en GitHub** (5/5 checks PASS) |
| PR-17 | `feature/qa-production-readiness` | `develop` | `feat(qa): StockPilot v1.1 QA stabilization, MySQL 9.3.0 validation and production readiness` | Integrada en `develop` (`75468dc`) | **PR #6 `MERGED` en GitHub** (5/5 checks PASS) |
| PR-18 | `perf/vite-bundle-optimization` | `develop` | `perf(frontend): add React.lazy route splitting, dynamic xlsx import and vendor code-splitting` | Integrada en `develop` (`50b9ccc`) | Sincronizada en `origin/develop` |
| PR-19 | `release/v1.1.0` | `main` | `release(v1.1.0): StockPilot QA stabilization, performance optimization & production readiness` | Integrada en `main` (`f29d2d2`) | **PR #7 `MERGED` en GitHub** (5/5 checks PASS) |
| PR-20 | `feature/deepseek-live-integration` | `develop` | `feat(ai): integrate live DeepSeek provider across 8 agents with safety controls` | Integrada en `develop` (`789846b`) | **PR #8 `MERGED` en GitHub** (5/5 checks PASS) |
| PR-21 | `release/v1.2.0` | `main` | `release(v1.2.0): StockPilot live DeepSeek AI integration & production readiness` | Integrada en `main` (`3c33380`) | **PR #9 `MERGED` en GitHub** (5/5 checks PASS) |
| PR-22 | `feature/exchange-rate-provider-integration` | `develop` | `feat(integrations): add multi-provider USD/CRC exchange rate architecture (PaginasWeb, MySQL & Frankfurter)` | Lista para revisión hacia `develop` | **PR #10 `OPEN` hacia `develop`** (sin merge directo a `main`) |
| PR-23 | `feature/security-p0-remediation` | `develop` | `security(v1.4): master security remediation, multi-tenancy isolation, concurrency & modular refactor` | Lista para revisión hacia `develop` | **PR #12 `OPEN` hacia `develop`** ([PR #12](https://github.com/ulyssesquiros-FWD/StockPilot/pull/12), sin merge directo) |
