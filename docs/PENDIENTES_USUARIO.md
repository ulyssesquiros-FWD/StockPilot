# Pendientes Exclusivos del Usuario (`[PENDIENTE: usuario]`) — StockPilot

> Listado consolidado de todos los datos administrativos, decisiones editoriales/gráficas, credenciales privadas y ejecuciones en entornos externos que **no pueden derivarse del código fuente** y requieren intervención directa del usuario antes de la entrega final del 9 de diciembre de 2026.

---

## 1. Datos Administrativos y Académicos

| Ítem | Ubicación en documentación | Estado |
|---|---|---|
| Nombre oficial de la **institución**, **curso** y **docente** | [`docs/ANTEPROYECTO.md`](ANTEPROYECTO.md) (Portada) | `[PENDIENTE: usuario]` |
| Lista oficial de **autores / integrantes** (nombres completos y carnés si aplica) | [`docs/ANTEPROYECTO.md`](ANTEPROYECTO.md) (Portada) | `[PENDIENTE: usuario]` |

---

## 2. Identidad Visual, Impresión y Estrategia de Marca

| Ítem | Ubicación en documentación | Estado |
|---|---|---|
| Misión, visión, valores y tono editorial formal | [`docs/design/LIBRO_DE_MARCA.md`](design/LIBRO_DE_MARCA.md) (Sección 1) | `[PENDIENTE: usuario]` |
| Equivalencias **Pantone (PMS)** para colores corporativos y de logotipo | [`docs/design/LIBRO_DE_MARCA.md`](design/LIBRO_DE_MARCA.md) (Secciones 3 y 6) | `[PENDIENTE: usuario]` |
| **Perfil ICC CMYK** de prensa (los valores CMYK actuales son conversión matemática sRGB → CMYK) | [`docs/design/LIBRO_DE_MARCA.md`](design/LIBRO_DE_MARCA.md) (Secciones 3 y 6) | `[PENDIENTE: usuario]` |
| **Área de protección / margen de seguridad** en `mm` o múltiplos de `x` | [`docs/design/LIBRO_DE_MARCA.md`](design/LIBRO_DE_MARCA.md) (Secciones 2.4 y 6) | `[PENDIENTE: usuario]` |
| **Tamaño mínimo físico de impresión (`mm`)** y **retícula constructiva** original en Figma/Illustrator | [`docs/design/LIBRO_DE_MARCA.md`](design/LIBRO_DE_MARCA.md) (Secciones 2.4 y 6) | `[PENDIENTE: usuario]` |
| Aplicaciones offline (papelería, tarjetas, empaques, uniformes) | [`docs/design/LIBRO_DE_MARCA.md`](design/LIBRO_DE_MARCA.md) (Secciones 2.4 y 6) | `[PENDIENTE: usuario]` |

---

## 3. Credenciales y Variables de Entorno Privadas (solo nombres; nunca guardar valores en Git)

Estas variables deben configurarse exclusivamente en `backend/.env` local o en el gestor de secretos del servidor de despliegue:

| Grupo | Variables requeridas por el usuario | Uso | Estado |
|---|---|---|---|
| **Seguridad base en producción** | `JWT_SECRET`, `IOT_SHARED_PEPPER`, `DB_USER`, `DB_PASSWORD`, `DB_SSL`, `CORS_ORIGINS`, `APP_URL` | Arranque seguro en `NODE_ENV=production` (`backend/src/config/env.js`) | `[PENDIENTE: usuario]` |
| **Proveedor de IA en vivo** | `AI_ENABLED`, `AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY`, `AI_BASE_URL` | Ejecución en vivo de `AG-01`..`AG-08` (`docs/agents/RUNBOOK_IA_REAL.md`) | `[PENDIENTE: usuario]` |
| **Cuenta de servicio y webhooks n8n** | `N8N_WEBHOOK_ENABLED`, `N8N_WEBHOOK_SECRET`, `N8N_SERVICE_API_KEY`, `N8N_SERVICE_USER_ID`, `N8N_SERVICE_BUSINESS_ID`, `N8N_DELETION_WEBHOOK_URL` (opt-in) y en n8n: `STOCKPILOT_API_URL`, `STOCKPILOT_SERVICE_API_KEY`, `ALERT_SENDER_EMAIL`, `ALERT_RECIPIENT_EMAIL` | Orquestación de `WF-01`, `WF-02` y `WF-03` (`docs/n8n/RUNBOOK_PRUEBA.md`) | `[PENDIENTE: usuario]` |
| **Correo SMTP real** | `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` | Envío real de recuperación de contraseña y aviso de eliminación de cuenta | `[PENDIENTE: usuario]` |
| **Adaptador BCCR legado (opcional)** | `BCCR_EMAIL`, `BCCR_TOKEN` | Solo si se elige `EXCHANGE_RATE_PROVIDER=bccr` en lugar de `paginasweb` | `[PENDIENTE: usuario]` |

---

## 4. Validaciones Externas, Legales y Visuales en Vivo (y Plantillas de Evidencia)

| Ítem | Guía / Runbook | Evidencia | Estado |
|---|---|---|---|
| Validar en vivo `AG-01`..`AG-08` con `AI_ENABLED=true` (`deepseek-flash`) | [`docs/agents/RUNBOOK_IA_REAL.md`](agents/RUNBOOK_IA_REAL.md) | [`docs/evidencia/EVIDENCIA_IA_VIVO.md`](evidencia/EVIDENCIA_IA_VIVO.md) | **Completado (`2026-12-06`, 8/8 `provider`)** *(rotar `AI_API_KEY` antes de producción)* |
| Importar y ejecutar `WF-01`, `WF-02` y `WF-03` en una instancia real de n8n | [`docs/n8n/RUNBOOK_PRUEBA.md`](n8n/RUNBOOK_PRUEBA.md) | [`docs/evidencia/EVIDENCIA_N8N.md`](evidencia/EVIDENCIA_N8N.md) | `PENDIENTE DE EJECUCIÓN` |
| Inspección visual interactiva en navegador móvil real (`375 px` / `390 px`) | [`docs/design/MOCKUP_IMPLEMENTATION_MATRIX.md`](design/MOCKUP_IMPLEMENTATION_MATRIX.md), [`ESPECIFICACIONES_PANTALLAS.md`](design/ESPECIFICACIONES_PANTALLAS.md) | [`docs/evidencia/EVIDENCIA_MOVIL.md`](evidencia/EVIDENCIA_MOVIL.md) | `PENDIENTE DE EJECUCIÓN` *(Chrome DevTools local bloqueado `ENOENT`)* |
| Configurar SMTP real y ejecutar flujo completo de recuperación/correos | [`docs/deployment/GO_LIVE_READINESS.md`](deployment/GO_LIVE_READINESS.md) | — | `[PENDIENTE: usuario]` |
| Revisión jurídica final de los borradores v1.0 de Privacidad y Términos (Ley N.° 8968) | [`docs/governance/PRIVACY_POLICY.md`](governance/PRIVACY_POLICY.md), [`docs/governance/TERMS_AND_CONDITIONS.md`](governance/TERMS_AND_CONDITIONS.md) | — | `[PENDIENTE: usuario]` |
| Configurar protección de ramas (`main` / `develop`) en GitHub | [`docs/qa/FINAL_REPOSITORY_CLEANUP.md`](qa/FINAL_REPOSITORY_CLEANUP.md) | [`docs/qa/FINAL_REPOSITORY_CLEANUP.md`](qa/FINAL_REPOSITORY_CLEANUP.md) | **Completado (`2026-12-06`, activa en `main` y `develop`; elevar `required_approving_review_count` a `1` al sumar un segundo revisor)** |

---

## 5. Fuera de Alcance Actual

- **Integración con hardware físico IoT (ESP32, celda de carga HX711, cámara):** fuera de alcance hasta nuevo aviso; el estado oficial permanece `pending_physical_hardware`.
