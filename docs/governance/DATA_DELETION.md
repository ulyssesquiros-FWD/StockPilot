# Proceso de Supresión y Anonimización de Cuenta — StockPilot

Conforme a la **Ley N.° 8968 de Costa Rica**, el flujo consta de 5 etapas trazables:

1. **Solicitud recibida:** El usuario confirma desde `/eliminar-cuenta` su intención y aceptación de reglas de retención.
2. **Verificación de identidad:** El backend valida la contraseña actual mediante `bcryptjs.compare`.
3. **Revisión de datos retenibles:** Si el usuario registró movimientos en Kardex (`inventory_movements`), la integridad contable/auditable exige conservar el identificador técnico del movimiento sin datos personales identificables.
4. **Supresión / anonimización:** Un administrador autorizado procesa la solicitud (`POST /api/v1/governance/deletion-requests/:id/process`), anonimizando nombre, correo, teléfono y avatar en `users`, desactivando membresías y revocando todas las sesiones activas.
5. **Notificación y cierre:** Se registra el cierre en `account_deletion_requests` y `audit_logs`.
