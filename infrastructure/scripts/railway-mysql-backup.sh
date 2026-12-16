#!/bin/sh
# Respaldo lógico de StockPilot MySQL 8.4 en Railway
# Uso local via Railway SSH:
#   railway ssh -s stockpilot-mysql -- mysqldump -u root -p"$MYSQL_ROOT_PASSWORD" --single-transaction --routines --triggers stockpilot_db > stockpilot-backup.sql
set -eu

DATE_SLUG="$(date +%Y%m%d_%H%M%S)"
BACKUP_FILE="${1:-stockpilot_mysql84_${DATE_SLUG}.sql.gz}"

if [ -z "${MYSQL_HOST:-}" ] || [ -z "${MYSQL_DATABASE:-}" ]; then
  echo "Defina MYSQL_HOST, MYSQL_PORT, MYSQL_USER, MYSQL_PASSWORD y MYSQL_DATABASE (o ejecute via railway ssh)." >&2
  exit 1
fi

mysqldump \
  --no-tablespaces \
  --host="${MYSQL_HOST}" \
  --port="${MYSQL_PORT:-3306}" \
  --user="${MYSQL_USER}" \
  --password="${MYSQL_PASSWORD}" \
  --single-transaction \
  --routines \
  --triggers \
  --set-gtid-purged=OFF \
  "${MYSQL_DATABASE}" | gzip -9 > "${BACKUP_FILE}"

echo "Respaldo completado: ${BACKUP_FILE}"
