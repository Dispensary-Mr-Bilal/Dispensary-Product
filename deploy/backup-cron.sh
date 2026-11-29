#!/usr/bin/env bash
# DMS Automated Encrypted Backup, Checksum Verification & Off-Site Sync Script
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/dms/current}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/dms}"
LOCAL_RETENTION_DAYS="${LOCAL_RETENTION_DAYS:-14}"
OFFSITE_CONF="${OFFSITE_CONF:-/etc/dms/offsite-backup.conf}"
ALERT_WEBHOOK_URL="${ALERT_WEBHOOK_URL:-}"

notify_failure() {
  local msg="$1"
  echo "BACKUP ERROR: $msg" >&2
  if [[ -n "$ALERT_WEBHOOK_URL" ]]; then
    curl -fsS -X POST -H "Content-Type: application/json" \
      -d "{\"service\":\"dms-backup\",\"status\":\"error\",\"message\":\"$msg\"}" \
      "$ALERT_WEBHOOK_URL" >/dev/null 2>&1 || true
  fi
}

trap 'notify_failure "Backup script failed at line $LINENO"' ERR

if [[ -z "${DMS_BACKUP_KEY:-}" ]] && [[ -f "${APP_DIR}/.env.production" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "${APP_DIR}/.env.production"
  set +a
fi

if [[ -z "${DMS_BACKUP_KEY:-}" ]]; then
  notify_failure "DMS_BACKUP_KEY is not set"
  exit 1
fi

mkdir -p "$BACKUP_DIR"
STAMP="$(date -u +%Y%m%d_%H%M%S)"
OUT_FILE="${BACKUP_DIR}/dms_prod_${STAMP}.sql.enc"

cd "$APP_DIR"
node scripts/backup_encrypted.js backup --out "$OUT_FILE"
sha256sum "$OUT_FILE" > "${OUT_FILE}.sha256"
sha256sum -c "${OUT_FILE}.sha256"

# Optional off-site replication when authorized config is present
if [[ -f "$OFFSITE_CONF" ]]; then
  # shellcheck disable=SC1090
  source "$OFFSITE_CONF"
  if [[ -n "${OFFSITE_BUCKET:-}" ]] && command -v aws >/dev/null 2>&1; then
    aws s3 cp "$OUT_FILE" "s3://${OFFSITE_BUCKET}/dms/$(basename "$OUT_FILE")" --only-show-errors
    aws s3 cp "${OUT_FILE}.sha256" "s3://${OFFSITE_BUCKET}/dms/$(basename "$OUT_FILE").sha256" --only-show-errors
  fi
fi

# Retention pruning for local encrypted archives
find "$BACKUP_DIR" -type f \( -name "*.sql.enc" -o -name "*.sha256" \) -mtime "+${LOCAL_RETENTION_DAYS}" -delete

echo "Encrypted backup verified: $OUT_FILE"
