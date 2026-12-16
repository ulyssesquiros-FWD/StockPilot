#!/bin/sh
set -e

REPORTS_DIR="${PRIVATE_REPORTS_DIR:-/app/storage/private_reports}"
mkdir -p "$REPORTS_DIR"
chown -R stockpilot:stockpilot "$REPORTS_DIR"

exec su-exec stockpilot "$@"
