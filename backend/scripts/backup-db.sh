#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

if [[ -f "$BACKEND_DIR/.env" ]]; then
  set -a
  source "$BACKEND_DIR/.env"
  set +a
fi

BACKUP_DIR="${BACKUP_DIR:-$BACKEND_DIR/backups}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"

mkdir -p "$BACKUP_DIR"

if [[ -n "${DATABASE_URL:-}" ]] && command -v pg_dump >/dev/null 2>&1; then
  OUT_FILE="$BACKUP_DIR/st-peters-pg-$TIMESTAMP.sql.gz"
  pg_dump --no-owner --no-acl "$DATABASE_URL" | gzip -c > "$OUT_FILE"
  echo "PostgreSQL backup written: $OUT_FILE"
else
  SQLITE_FILE="${SQLITE_PATH:-$BACKEND_DIR/data/school-portal.sqlite}"
  if [[ ! -f "$SQLITE_FILE" ]]; then
    echo "No PostgreSQL pg_dump URL or local SQLite file found at $SQLITE_FILE" >&2
    exit 1
  fi
  OUT_FILE="$BACKUP_DIR/st-peters-sqlite-$TIMESTAMP.sqlite.gz"
  gzip -c "$SQLITE_FILE" > "$OUT_FILE"
  echo "SQLite backup written: $OUT_FILE"
fi

find "$BACKUP_DIR" -type f -name "st-peters-*.gz" -mtime +"$RETENTION_DAYS" -delete
