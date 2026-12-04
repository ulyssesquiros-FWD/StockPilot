#!/usr/bin/env bash
set -euo pipefail

echo "=== StockPilot Production Hardening Pre-Deploy Check ==="
test -f backend/.env || { echo "ERROR: Missing backend/.env"; exit 1; }

node -e "
  require('dotenv').config({ path: './backend/.env' });
  const env = require('./backend/src/config/env');
  env.assertProductionSecurity(process.env);
  console.log('OK: Production security assertions passed.');
"

echo "Checking pending migrations safely (status only)..."
npm --prefix backend exec sequelize-cli db:migrate:status

echo "Pre-deploy checks completed successfully."
