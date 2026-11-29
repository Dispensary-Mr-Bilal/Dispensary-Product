#!/usr/bin/env bash
# DMS Production Rollback Procedure
# Usage: ./deploy/rollback.sh <target_git_ref> <encrypted_backup_file.sql.enc>
set -euo pipefail

TARGET_REF="${1:-dms-v1.0.0-rc.8}"
BACKUP_ENC="${2:-}"
APP_DIR="${APP_DIR:-/opt/dms/current}"

cd "$APP_DIR"
echo "[1/4] Stopping PM2 cluster..."
pm2 stop dms-erp || true

echo "[2/4] Checking out target release ${TARGET_REF} and rebuilding..."
git fetch --tags
git checkout "$TARGET_REF"
npm ci
npm run build

if [[ -n "$BACKUP_ENC" ]]; then
  echo "[3/4] Restoring encrypted database backup ${BACKUP_ENC}..."
  if [[ -z "${DMS_BACKUP_KEY:-}" ]] && [[ -f "${APP_DIR}/.env.production" ]]; then
    set -a
    # shellcheck disable=SC1091
    source "${APP_DIR}/.env.production"
    set +a
  fi
  if [[ -z "${DMS_BACKUP_KEY:-}" ]]; then
    echo "ERROR: DMS_BACKUP_KEY must be set to restore encrypted backup" >&2
    exit 1
  fi
  node scripts/backup_encrypted.js restore --in "$BACKUP_ENC"
else
  echo "[3/4] No database backup specified; skipping DB restore."
fi

echo "[4/4] Restarting PM2 and verifying health..."
pm2 start deploy/ecosystem.config.js --env production
sleep 3
./deploy/health-check.sh
echo "Rollback complete to ${TARGET_REF}."
