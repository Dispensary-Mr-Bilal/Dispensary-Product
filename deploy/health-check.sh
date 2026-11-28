#!/usr/bin/env bash
# DMS Production Health, Database, Process, Disk & SSL Expiry Monitor
set -euo pipefail

APP_URL="${APP_URL:-http://127.0.0.1:3000}"
DOMAIN="${DOMAIN:-}"
SSL_WARN_DAYS="${SSL_WARN_DAYS:-14}"
DISK_WARN_PCT="${DISK_WARN_PCT:-85}"
ALERT_WEBHOOK_URL="${ALERT_WEBHOOK_URL:-}"

alert() {
  local msg="$1"
  echo "ALERT: $msg" >&2
  if [[ -n "$ALERT_WEBHOOK_URL" ]]; then
    curl -fsS -X POST -H "Content-Type: application/json" \
      -d "{\"service\":\"dms-health\",\"status\":\"alert\",\"message\":\"$msg\"}" \
      "$ALERT_WEBHOOK_URL" >/dev/null 2>&1 || true
  fi
}

# 1. Application HTTP probe (/login)
HTTP_CODE="$(curl -s -o /dev/null -w "%{http_code}" "${APP_URL}/login" || echo "000")"
if [[ "$HTTP_CODE" != "200" ]]; then
  alert "DMS /login returned HTTP ${HTTP_CODE}"
  exit 1
fi

# 2. Application + MySQL liveness probe (/api/setup queries MySQL users table and returns 500 if DB is down)
SETUP_TMP="$(mktemp)"
trap 'rm -f "$SETUP_TMP"' EXIT
SETUP_CODE="$(curl -s -o "$SETUP_TMP" -w "%{http_code}" "${APP_URL}/api/setup" || echo "000")"
if [[ "$SETUP_CODE" != "200" ]] || ! grep -q '"success":true' "$SETUP_TMP"; then
  alert "DMS DB/API liveness check failed on /api/setup (HTTP ${SETUP_CODE})"
  exit 1
fi

# 3. Optional PM2 process check when running on host
if command -v pm2 >/dev/null 2>&1; then
  if ! pm2 jlist | grep -q '"name":"dms-erp"'; then
    alert "PM2 process dms-erp not found"
    exit 1
  fi
fi

# 4. Disk usage check
DISK_PCT="$(df -P / | awk 'NR==2 {gsub("%",""); print $5}')"
if [[ "$DISK_PCT" -ge "$DISK_WARN_PCT" ]]; then
  alert "Root disk usage at ${DISK_PCT}% (threshold ${DISK_WARN_PCT}%)"
fi

# 5. SSL certificate expiry check (if DOMAIN is configured)
if [[ -n "$DOMAIN" ]] && command -v openssl >/dev/null 2>&1; then
  EXP_DATE="$(echo | openssl s_client -servername "$DOMAIN" -connect "${DOMAIN}:443" 2>/dev/null | openssl x509 -noout -enddate | cut -d= -f2 || true)"
  if [[ -n "$EXP_DATE" ]]; then
    EXP_EPOCH="$(date -d "$EXP_DATE" +%s)"
    NOW_EPOCH="$(date +%s)"
    DAYS_LEFT="$(( (EXP_EPOCH - NOW_EPOCH) / 86400 ))"
    if [[ "$DAYS_LEFT" -le "$SSL_WARN_DAYS" ]]; then
      alert "SSL certificate for ${DOMAIN} expires in ${DAYS_LEFT} days"
    fi
  fi
fi

echo "$(date -u +%FT%TZ) OK login=${HTTP_CODE} setup_db=${SETUP_CODE} disk=${DISK_PCT}%"
