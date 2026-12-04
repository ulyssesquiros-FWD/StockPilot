# Informe de verificación de remediación — StockPilot

Rama: `feature/security-p0-remediation` (base `origin/develop` `2af626e`, auditoría base `origin/audit/pre-production-v1.2.0` `1ad1283` preservada sin cambios en `docs/audit/`).

## Resultados observados tras el último cambio de código

| Verificación | Alcance | Resultado | Tiempo |
|---|---|---|---|
| `npm run lint` (`oxlint`) | 287 archivos, 104 reglas | **0 errores**, 63 avisos preexistentes | 168 ms |
| `npm run test:frontend` (Jest + JSDOM) | 12 suites (incluye `visualQaAndLogos.test.jsx`, `spreadsheetSafe.test.js`, `pdfReport.test.js`, `auth.test.js`) | **12/12 suites, 81/81 pruebas aprobadas** | — |
| `npm run build` (Vite 8.4.1) | Bundle de producción en `frontend/dist/` | **Compilado sin errores** | 1.36 s |
| `npm run test:backend` (`DB_DIALECT=sqlite`, `AI_ENABLED=false`) | 20 suites (`security_p0`, `security_p1_*`, `security_p2_*`, suites funcionales y QA) | **20/20 suites, 71/71 pruebas aprobadas** | 78.18 s |
| `npm run test:backend` (`DB_DIALECT=mysql`, `stockpilot_test_db`, `AI_ENABLED=false`) | 20 suites con bloqueo `LOCK.UPDATE` e índices reales MySQL 9.3.0 | **20/20 suites, 71/71 pruebas aprobadas** | 138.98 s |
| `npm audit --omit=dev` (raíz/frontend) | Dependencias de producción tras reemplazar `xlsx` | **0 vulnerabilidades** | — |
| `npm --prefix backend audit --omit=dev` | Dependencias de producción backend | **0 críticas, 0 altas**, 2 `moderate` transitivas (`uuid` en `sequelize`) | — |
| `npm --prefix backend run db:migrate` en `stockpilot_db` | Migraciones `202612040001` (0.721 s) y `202612040002` (0.591 s) | **Migrado sin pérdida de datos** | 1.31 s |

## Integridad verificada en `stockpilot_db`
Conteos antes y después de migrar: `businesses=2`, `users=7`, `products=9`, `inventory_movements=5`, `device_events=2`, `ai_agent_runs=6`. Tablas nuevas confirmadas en `SHOW TABLES`: `business_sequences`, `inventory_transfers`, `n8n_webhook_events`, `stock_reservations`, `user_invitations`.

## Exclusiones declaradas
- Proveedor IA (`AI_ENABLED=false` en pruebas) y credenciales productivas BCCR/SMTP no probadas en vivo durante esta verificación.
- Hardware físico ESP32 no conectado en esta sesión; el firmware en `iot/firmware/esp32_stockpilot_pilot/` requiere compilación/flasheo en entorno Arduino/PlatformIO.
- Manifiestos Docker (`infrastructure/docker/`) no construidos ni ejecutados contra demonio Docker en esta máquina.
