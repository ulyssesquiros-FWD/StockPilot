# Changelog — StockPilot

Todos los cambios relevantes de StockPilot se documentan en este archivo siguiendo [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y [Versionado Semántico](https://semver.org/lang/es/).

---

## [1.2.0-rc] - 2026-12-03 (Integración DeepSeek Real)

### Agregado
- **Integración real de DeepSeek (`deepseek-flash`) en `backend/src/services/agents/aiProviderAdapter.js`:**
  - Compatibilidad con `POST https://api.deepseek.com/chat/completions`, autenticación `Bearer` solo en backend y `thinking: { type: "disabled" }` para modelos no-reasoner.
  - Controles de costo y resiliencia: `aiRateLimiter` (`30 req / 15 min`), semáforo `AI_MAX_CONCURRENT`, deduplicación de solicitudes idénticas en vuelo, clasificación de errores `401/403`, `402`, `429`, `5xx`, timeout y red con reintentos estrictamente acotados (0 en auth/cuota, máx. 1 en transitorios) y fallback seguro a `rules_engine`.
  - Endpoint público no sensible `GET /api/v1/agents/status` y utilidad `testProviderConnection()`.
- **Suite de integración `backend/src/tests/qa_deepseek_provider.integration.test.js`** (validada contra MySQL 9.3.0 real).
- **Centro de IA en frontend (`AIAgentsCenterPage.jsx`, `AIAgentDetailPage.jsx`, `aiService.js`):** muestra proveedor activo, modelo, origen (`provider` vs `rules_engine`), consumo de tokens, latencia y avisos de fallback sin alterar el diseño.
- **Documentación v1.2:** `docs/qa/DEEPSEEK_INTEGRATION_REPORT.md` y `docs/qa/AI_AGENTS_LIVE_VALIDATION.md` con evidencia real de los 8 agentes (`AG-01`..`AG-08`).

### Corregido
- **Redacción PII en `aiProviderAdapter.js`:** corregido falso positivo que redactaba fechas ISO (`YYYY-MM-DD`) como `[PHONE_REDACTED]`, manteniendo redacción estricta de teléfonos, correos, tokens `Bearer` y claves `sk-*`.
- **Manejo de `finish_reason: "length"`:** registrado en `external_api_logs` y diagnóstico explícito cuando se activa `fallback_empty`.

---

## [1.1.0] - 2026-12-03 (QA, Optimización y Estabilización)

### Agregado / Corregido
- Integrados **PR #4** (restauración de logos originales) y **PR #6** (estabilización QA, MySQL 9.3.0, guardas de producción, simulador IoT `origin: "simulation"`, gobernanza y backups verificados) en `develop`.
- Optimización de bundle Vite (`React.lazy`, `Suspense`, `import('xlsx')` dinámico y code-splitting de vendors): reducción de `-65.1 %` en carga JS inicial de `/login` y `0` advertencias > 500 kB.
- Candidata `release/v1.1.0` publicada en **PR #7** hacia `main` (5/5 checks PASS).

---

## [1.0.0] - 2026-11-30

### Agregado
- Reconstrucción Full Stack SaaS multiempresa (React + Vite, Express `/api/v1`, Sequelize + MySQL 9.3.0, 26 tablas 3FN, 5 roles RBAC, 44 pantallas, 8 agentes IA, BCCR, Open Food Facts, piloto Bodega Inteligente, gobernanza Ley N.° 8968 y 3 workflows n8n) integrada en `main` (PR #3 y PR #5).
