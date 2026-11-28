#!/usr/bin/env bash
# DMS Production Installation & Hardening Script (Ubuntu 22.04 / 24.04 LTS)
# PRE-PRODUCTION REFERENCE — DO NOT EXECUTE UNTIL GATE 5 AUTHORIZATION IS SIGNED
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/dms/current}"
DB_NAME="${DB_NAME:-dms_production}"
DB_USER="${DB_USER:-dms_app_runtime}"
EXPECTED_COMMIT="5cc26ffd15ec38886e3ad19ea97547918954a727"
EXPECTED_SQL_SHA256="e00ce2fff4a73ca399f9272571d2f9d319bf7fa2d4a0fd2572ace922af0754f1"
INIT_SQL="backups/dms_clean_client_initialization_pkr_rc12_1795880796516.sql"

echo "[1/7] Verifying release commit and clean SQL artifact..."
cd "$APP_DIR"
ACTUAL_COMMIT="$(git rev-parse HEAD)"
if [[ "$ACTUAL_COMMIT" != "$EXPECTED_COMMIT" ]]; then
  echo "ERROR: Expected commit $EXPECTED_COMMIT but found $ACTUAL_COMMIT" >&2
  exit 1
fi
echo "${EXPECTED_SQL_SHA256}  ${INIT_SQL}" | sha256sum -c -

echo "[2/7] Checking required runtime tools (node, npm, mysql, nginx, pm2)..."
for cmd in node npm mysql nginx pm2 openssl; do
  command -v "$cmd" >/dev/null 2>&1 || { echo "ERROR: Missing $cmd" >&2; exit 1; }
done

echo "[3/7] Ensuring environment file exists with 600 permissions..."
if [[ ! -f "${APP_DIR}/.env.production" ]]; then
  echo "ERROR: Missing ${APP_DIR}/.env.production (copy from deploy/.env.production.example)" >&2
  exit 1
fi
chmod 600 "${APP_DIR}/.env.production"

echo "[4/7] Installing dependencies and building Next.js production bundle..."
npm ci
npm run build

echo "[5/7] Creating log and backup directories..."
sudo mkdir -p /var/log/dms /var/backups/dms
sudo chown -R "$(whoami)":"$(whoami)" /var/log/dms /var/backups/dms
chmod 750 /var/backups/dms

echo "[6/7] Installing logrotate and Nginx config (manual certbot TLS step still required)..."
sudo cp deploy/logrotate-dms /etc/logrotate.d/dms
sudo cp deploy/nginx-dms.conf /etc/nginx/sites-available/dms.conf
sudo ln -sf /etc/nginx/sites-available/dms.conf /etc/nginx/sites-enabled/dms.conf
sudo nginx -t

echo "[7/7] Starting DMS under PM2..."
pm2 start deploy/ecosystem.config.js --env production
pm2 save

echo "Installation complete. Next: configure UFW (22,80,443), run certbot --nginx, and verify /setup."
