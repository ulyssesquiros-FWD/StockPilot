# Inicia n8n local apuntando al backend productivo de StockPilot en Railway
# Lee secretos exclusivamente desde C:\Users\$env:USERNAME\.stockpilot-n8n-secrets.txt (sin secretos en Git)
$ErrorActionPreference = 'Stop'

$SecretsPath = Join-Path $env:USERPROFILE '.stockpilot-n8n-secrets.txt'
if (-not (Test-Path $SecretsPath)) {
  throw "No se encontró el archivo seguro de secretos n8n: $SecretsPath"
}

Get-Content $SecretsPath | ForEach-Object {
  $line = $_.Trim()
  if (-not $line -or $line.StartsWith('#')) { return }
  $parts = $line -split '=', 2
  if ($parts.Length -eq 2) {
    Set-Item -Path ("Env:" + $parts[0].Trim()) -Value $parts[1].Trim()
  }
}

$env:N8N_BLOCK_ENV_ACCESS_IN_NODE = 'false'
$env:STOCKPILOT_API_URL = 'https://stockpilot-backend-production-f1497fbb.up.railway.app'
$env:STOCKPILOT_SERVICE_API_KEY = $env:N8N_SERVICE_API_KEY

Write-Host "Iniciando n8n en http://127.0.0.1:5678 conectado a $($env:STOCKPILOT_API_URL)..."
n8n start
