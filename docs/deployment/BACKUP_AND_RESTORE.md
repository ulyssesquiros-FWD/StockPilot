# Guía de Respaldo y Restauración MySQL 9.3.0 — StockPilot

- **Última prueba real ejecutada:** 2026-12-01 contra **MySQL 9.3.0** (`127.0.0.1:3306`)
- **Regla de seguridad:** Nunca almacenar respaldos `.sql` dentro del repositorio Git ni pasar contraseñas por línea de comandos (`-pCONTRASEÑA`). Utilizar `--defaults-extra-file` con permisos restringidos (`0600`) o `MYSQL_PWD` en memoria.

---

## 1. Configuración Segura de Credenciales para Respaldos

Crear un archivo fuera del repositorio (ej. `/etc/stockpilot/mysql-backup.cnf` en Linux o `%USERPROFILE%\.stockpilot-mysql.cnf` en Windows) con permisos de solo lectura para el usuario de operación:

```ini
[client]
host=127.0.0.1
port=3306
user=stockpilot_backup
password=REEMPLAZAR_CON_CONTRASENA_SEGURA
```

---

## 2. Procedimiento de Respaldo Lógico Consistente (`mysqldump`)

```bash
# Linux / macOS
mysqldump --defaults-extra-file=/etc/stockpilot/mysql-backup.cnf \
  --single-transaction --routines --triggers --hex-blob \
  stockpilot_db | gzip > /var/backups/stockpilot/stockpilot_$(date +%Y%m%d_%H%M%S).sql.gz
```

```powershell
# Windows (MySQL Server 9.3)
& "C:\Program Files\MySQL\MySQL Server 9.3\bin\mysqldump.exe" `
  --defaults-extra-file="$env:USERPROFILE\.stockpilot-mysql.cnf" `
  --single-transaction --routines --triggers `
  --result-file="D:\Backups\StockPilot\stockpilot_$(Get-Date -Format 'yyyyMMdd_HHmmss').sql" `
  stockpilot_db
```

### Política de retención recomendada
- **Diarios:** conservar últimos 14 días.
- **Semanales:** conservar últimas 8 semanas.
- **Mensuales:** conservar últimos 12 meses en almacenamiento cifrado fuera del servidor principal (off-site).
- **Prueba mensual de restauración:** restaurar un respaldo reciente en una base aislada y validar conteos e integridad antes de dar el respaldo por válido.

---

## 3. Procedimiento de Restauración y Verificación

```bash
# 1. Crear base limpia de destino (prueba o recuperación)
mysql --defaults-extra-file=/etc/stockpilot/mysql-backup.cnf \
  -e "CREATE DATABASE stockpilot_restore_verify_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

# 2. Restaurar el respaldo
gunzip -c /var/backups/stockpilot/stockpilot_YYYYMMDD_HHMMSS.sql.gz | \
  mysql --defaults-extra-file=/etc/stockpilot/mysql-backup.cnf stockpilot_restore_verify_db

# 3. Verificar tablas y conteos clave
mysql --defaults-extra-file=/etc/stockpilot/mysql-backup.cnf stockpilot_restore_verify_db \
  -e "SHOW TABLES; SELECT COUNT(*) AS products FROM products; SELECT COUNT(*) AS movements FROM inventory_movements;"
```

---

## 4. Evidencia de Prueba Real Ejecutada (StockPilot v1.1)

El **2026-12-01** se ejecutó una prueba real completa de respaldo y restauración sobre **MySQL 9.3.0** (`stockpilot_db` -> `stockpilot_restore_verify_db`) usando `mysqldump.exe` y `mysql.exe` oficiales, eliminando al finalizar tanto la base temporal como el archivo `.sql` fuera del repositorio:

| Métrica / Tabla verificada | Base origen (`stockpilot_db`) | Base restaurada (`stockpilot_restore_verify_db`) | Coincidencia |
|---|---|---|---|
| Tiempo de `mysqldump` | `465 ms` | — | — |
| Tamaño del volcado SQL | `68,671 bytes` | — | — |
| Tiempo de restauración `mysql` | — | `1,764 ms` | — |
| Total de tablas (`SHOW TABLES`) | `27` | `27` | **Exacta** |
| `sequelizemeta` (migraciones) | `4` | `4` | **Exacta** |
| `businesses` | `2` | `2` | **Exacta** |
| `users` | `7` | `7` | **Exacta** |
| `roles` | `5` | `5` | **Exacta** |
| `products` | `9` | `9` | **Exacta** |
| `inventory_balances` | `9` | `9` | **Exacta** |
| `inventory_movements` | `5` | `5` | **Exacta** |
| `alerts` | `5` | `5` | **Exacta** |
| `iot_devices` | `3` | `3` | **Exacta** |
| `device_events` | `2` | `2` | **Exacta** |
| `audit_logs` | `5` | `5` | **Exacta** |

- **Resultado oficial (2026-12-01):** **`allCountsMatch: true` (Validado)**; `stockpilot_db` permaneció completamente intacta.

### 4.1 Re-verificación Post-Integración en `develop` (2026-12-03)
- Se re-ejecutó la prueba real completa `stockpilot_db` → `stockpilot_restore_verify_db` tras integrar PR #4, PR #6 y la optimización frontend:
  - `mysqldump.exe`: **`256 ms`**, **`71,946 bytes`**.
  - Restauración `mysql.exe`: **`1,675 ms`**.
  - Coincidencia verificada: **`27 / 27` tablas** (`allCountsMatch: true`: `businesses=2`, `users=7`, `roles=5`, `products=9`, `inventory_balances=9`, `inventory_movements=5`, `alerts=5`, `iot_devices=3`, `device_events=2`, `audit_logs=17`, `sequelizemeta=4`).
### 4.2 Verificación post-migración aditiva v1.4 (2026-12-04)
- Tras verificar previamente las 20 suites contra MySQL 9.3.0 (`stockpilot_test_db`), se ejecutaron de forma aditiva `202612040001-security-multitenancy-auth-hardening.js` (`0.721 s`) y `202612040002-inventory-transfers-reservations-concurrence.js` (`0.591 s`) directamente sobre `stockpilot_db`:
  - **`33` tablas activas** en `SHOW TABLES` (incorporando `n8n_webhook_events`, `user_invitations`, `business_sequences`, `inventory_transfers` y `stock_reservations`).
  - Integridad exacta **pre y post migración (`0` filas perdidas):** `businesses=2`, `users=7`, `products=9`, `inventory_movements=5`, `device_events=2`, `ai_agent_runs=6`.
