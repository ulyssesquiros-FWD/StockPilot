# Validación de Gobernanza, Auditoría y Ley N.° 8968 — StockPilot v1.1

- **Fecha de validación:** 2026-11-30
- **Base de datos probada:** MySQL `9.3.0` (`stockpilot_test_db`)
- **Suite automatizada:** `backend/src/tests/qa_governance_security.integration.test.js` y `backend/src/tests/iot_governance.integration.test.js`

---

## 1. Documentos Legales y Consentimientos Versionados

- `GET /api/v1/governance/privacy` y `GET /api/v1/governance/terms` accesibles públicamente y con sesión activa, devolviendo versión `1.0` y el aviso explícito: *"Documento informativo propuesto para revisión legal antes de su uso definitivo."*
- `POST /api/v1/governance/consents` persiste el consentimiento vinculado a `document_version_id`, `user_id`, `business_id` y fecha exacta, registrando `RECORD_LEGAL_CONSENT` en `audit_logs`.
- `GET /api/v1/governance/consents?scope=business` habilitado en v1.1 exclusivamente para `admin` y `auditor` dentro de su propio tenant para auditoría de cumplimiento sin exponer datos de otras empresas.

---

## 2. Flujo de Eliminación / Anonimización de Cuenta (Ley N.° 8968)

| Control probado | Resultado esperado | Evidencia en MySQL 9.3.0 |
|---|---|---|
| Solicitud con contraseña incorrecta | `401 Unauthorized` | **Validado** |
| Procesamiento por rol no autorizado (`operator`, `auditor`) | `403 Forbidden` | **Validado** |
| Procesamiento cross-tenant por admin de Empresa B | `404 Not Found` | **Validado** |
| Protección del último administrador activo | `409 Conflict` | **Validado** |
| Anonimización aprobada por `admin` autorizado | Estado `completed`, PII reemplazada (`Usuario Anonimizado #id`, `@anonymized.stockpilot.local`, teléfono `null`) | **Validado** |
| Revocación inmediata de JWT activo (`user_sessions.revoked_at`) | Token del usuario anonimizado recibe `401` inmediatamente | **Validado** |
| Integridad histórica del Kardex | Conteo de filas en `inventory_movements` del usuario permanece idéntico | **Validado** |
| Trazabilidad auditable | Registros `REQUEST_ACCOUNT_DELETION` y `EXECUTE_ACCOUNT_ANONYMIZATION` en `audit_logs` | **Validado** |

---

## 3. Aviso Legal Importante

- Los textos de Política de Privacidad y Términos y Condiciones implementados en `legal_document_versions` constituyen **borradores informativos técnicos** y deben ser revisados y aprobados por asesoría legal antes de publicarse en producción con clientes reales.
