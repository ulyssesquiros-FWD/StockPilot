# Aislamiento multiempresa

| Hallazgo | Corrección |
|---|---|
| MT-01 eliminación de cuenta afectaba otras empresas | `createDeletionRequest`/`processDeletionRequest` con `scope: 'tenant' \| 'global'`; el alcance de empresa solo desactiva esa membresía y sus sesiones (`governanceService.js`) |
| MT-02 invitar a un usuario existente lo adjuntaba y sobrescribía su perfil | Se crea `UserInvitation` (72 h, hash SHA-256); el nombre/teléfono por empresa se guardan en `business_user_roles.member_display_name/member_phone` |
| MT-03 consultas sin filtro de empresa | `backend/src/repositories/tenantRepository.js` |
| MT-04 claves únicas globales | Índices únicos `(business_id, idempotency_key)` y `(business_id, event_key)` |
| MT-05 carrera al degradar al último admin | `updateBusinessUser` bloquea filas con `LOCK.UPDATE` dentro de `withTransactionRetry` |

Migraciones: `202612040001-security-multitenancy-auth-hardening.js` y `202612040002-inventory-transfers-reservations-concurrence.js`.

Pruebas: `security_p0_n8n_and_multitenant_deletion`, `security_p1_auth_sessions_multitenancy`, `security_p1_inventory_iot_concurrency` (aislamiento de `idempotencyKey` entre empresas).
