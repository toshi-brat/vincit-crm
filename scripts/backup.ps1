# Backup the Postgres database to .\backups\crm-YYYYMMDD-HHMMSS.sql
# Usage: powershell -ExecutionPolicy Bypass -File .\scripts\backup.ps1
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")

# Load .env
$env_vars = @{}
if (Test-Path ".env") {
  Get-Content ".env" | ForEach-Object {
    if ($_ -match "^\s*([^#=]+)=(.*)$") { $env_vars[$matches[1].Trim()] = $matches[2].Trim() }
  }
}
$user = if ($env_vars["POSTGRES_USER"]) { $env_vars["POSTGRES_USER"] } else { "crm" }
$dbname = if ($env_vars["POSTGRES_DB"]) { $env_vars["POSTGRES_DB"] } else { "crm" }

New-Item -ItemType Directory -Force -Path "backups" | Out-Null
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$out = "backups\crm-$stamp.sql"

# Dump from the Docker container (recommended setup)
docker compose exec -T db pg_dump -U $user $dbname | Out-File -Encoding utf8 $out
Write-Host "Backup written: $out"
