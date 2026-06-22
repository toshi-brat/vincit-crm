#!/usr/bin/env bash
# Backup the Postgres database to ./backups/crm-YYYYMMDD-HHMMSS.sql.gz
# Usage: ./scripts/backup.sh   (reads .env for DB creds)
set -euo pipefail

cd "$(dirname "$0")/.."
[ -f .env ] && set -a && . ./.env && set +a

: "${POSTGRES_USER:=crm}"
: "${POSTGRES_DB:=crm}"
: "${POSTGRES_HOST:=localhost}"
: "${POSTGRES_PORT:=5432}"

mkdir -p backups
STAMP=$(date +%Y%m%d-%H%M%S)
OUT="backups/crm-${STAMP}.sql.gz"

# If running via Docker, dump from the container instead:
if docker compose ps db >/dev/null 2>&1 && docker compose ps db | grep -q running; then
  docker compose exec -T db pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" | gzip > "$OUT"
else
  PGPASSWORD="${POSTGRES_PASSWORD:-}" pg_dump -h "$POSTGRES_HOST" -p "$POSTGRES_PORT" \
    -U "$POSTGRES_USER" "$POSTGRES_DB" | gzip > "$OUT"
fi

echo "Backup written: $OUT"
