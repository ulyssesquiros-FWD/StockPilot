# Changelog — StockPilot

> Nota: El historial actualizado y completo por versión se mantiene en [`CHANGELOG.md`](../CHANGELOG.md), incluyendo la remediación integral de seguridad, multiempresa y arquitectura modular **`[1.4.0-security]` (2026-12-04)**. Ver también [`docs/qa/REMEDIATION_VERIFICATION_REPORT.md`](./qa/REMEDIATION_VERIFICATION_REPORT.md).

## [1.0.0] — Reconstrucción Integral SaaS Full Stack

### Agregado
- **Backend REST `/api/v1/*` (`backend/`)**: Arquitectura modular Express con Helmet, CORS, rate-limiting, `Zod`, logger redactado con `X-Request-Id` y manejo unificado de errores.
- **Base de datos MySQL 3FN (`26` tablas)**: Migraciones y seeders multiempresa (2 empresas demo, 5 roles oficiales RBAC, ubicaciones, productos con QR/barcode/peso unitario, Kardex, órdenes, alertas, IoT y gobernanza).
- **Autenticación y Multiempresa**: `bcryptjs`, JWT con `jti` y revocación en `user_sessions`, recuperación de contraseña, selector de empresa (`/auth/switch-business`), RBAC backend de 5 roles y aislamiento por `req.tenantId`.
- **Núcleo de Inventario y Operaciones**: Catálogo con baja lógica, ubicaciones y saldos, Kardex transaccional con bloqueo anti-negativos e idempotencia, escáner QR/barras (`/escanear`) con confirmación humana obligatoria, proveedores, órdenes de reposición con aprobación humana, alertas no duplicadas y reportes PDF / Excel / CSV.
- **Integraciones Externas**: Servicios backend con caché TTL y registro `external_api_logs` para BCCR (317/318) y Open Food Facts v2 sin credenciales en navegador.
- **8 Agentes IA Auditables (`AG-01`..`AG-08`)**: Adaptador desacoplado DeepSeek/compatible + fallback SQL determinista, redacción PII, control por rol y registro en `ai_agent_runs`.
- **Bodega Inteligente IoT**: Endpoints `/api/v1/iot/*` (`X-Device-Key`), calibraciones HX711, revisión humana de eventos y sketch ESP32 [`iot/esp32_hx711_pilot/esp32_stockpilot_pilot.ino`](../iot/esp32_hx711_pilot/esp32_stockpilot_pilot.ino).
- **Gobernanza Ley N.° 8968 y n8n**: Políticas/términos versionados, consentimientos, solicitud de eliminación en 5 etapas con verificación por contraseña, auditoría `audit_logs` y 3 workflows `WF-01`..`WF-03`.
- **Frontend React (`src/`)**: Sistema visual fiel al Brand Book y a los 44 mockups oficiales con diseño responsive (`375px`, `768px`, `1280px+`).
- **QA y CI/CD**: 18 suites / 91 pruebas automatizadas en verde (`npm run test:all`) y workflows GitHub Actions (`.github/workflows/{ci,tests}.yml`).
