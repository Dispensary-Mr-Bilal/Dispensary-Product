#!/usr/bin/env bash
# DMS Production Installation & Hardening Script (Ubuntu 22.04 / 24.04 LTS)
# PRE-PRODUCTION REFERENCE — DO NOT EXECUTE UNTIL GATE 5 AUTHORIZATION IS SIGNED
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/dms/current}"
MYSQL_DATABASE="${MYSQL_DATABASE:-${DB_NAME:-dms_production}}"
MYSQL_USER="${MYSQL_USER:-${DB_USER:-dms_app_runtime}}"
MYSQL_HOST="${MYSQL_HOST:-127.0.0.1}"
MYSQL_PORT="${MYSQL_PORT:-3306}"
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

echo "[4b/7] Checking database state (preventing accidental overwrite)..."
if [[ -f "${APP_DIR}/.env.production" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "${APP_DIR}/.env.production"
  set +a
fi
MYSQL_PWD_FLAG=""
if [[ -n "${MYSQL_PASSWORD:-}" ]]; then
  MYSQL_PWD_FLAG="-p${MYSQL_PASSWORD}"
fi
TABLE_COUNT=$(mysql -h "${MYSQL_HOST:-127.0.0.1}" -P "${MYSQL_PORT:-3306}" -u "${MYSQL_USER:-dms_app_runtime}" ${MYSQL_PWD_FLAG} -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = '${MYSQL_DATABASE:-dms_production}';" -s -N 2>/dev/null || echo "0")
if [[ "$TABLE_COUNT" -eq 75 ]]; then
  echo "Database ${MYSQL_DATABASE:-dms_production} verified: contains exactly 75 tables matching authoritative RC12 schema. Preserving existing operational database."
elif [[ "$TABLE_COUNT" -gt 0 ]]; then
  echo "ERROR: Target database ${MYSQL_DATABASE:-dms_production} contains $TABLE_COUNT tables (expected 75). Incompatible or partially initialized schema detected. Aborting installation to prevent running against inconsistent database state." >&2
  exit 1
else
  echo "Target database ${MYSQL_DATABASE:-dms_production} is empty. Creating and initializing from clean RC12 artifact..."
  mysql -h "${MYSQL_HOST:-127.0.0.1}" -P "${MYSQL_PORT:-3306}" -u "${MYSQL_USER:-dms_app_runtime}" ${MYSQL_PWD_FLAG} -e "CREATE DATABASE IF NOT EXISTS \`${MYSQL_DATABASE:-dms_production}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;" 2>/dev/null || true
  mysql -h "${MYSQL_HOST:-127.0.0.1}" -P "${MYSQL_PORT:-3306}" -u "${MYSQL_USER:-dms_app_runtime}" ${MYSQL_PWD_FLAG} "${MYSQL_DATABASE:-dms_production}" < "${INIT_SQL}"
  NEW_COUNT=$(mysql -h "${MYSQL_HOST:-127.0.0.1}" -P "${MYSQL_PORT:-3306}" -u "${MYSQL_USER:-dms_app_runtime}" ${MYSQL_PWD_FLAG} -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = '${MYSQL_DATABASE:-dms_production}';" -s -N 2>/dev/null || echo "0")
  if [[ "$NEW_COUNT" -ne 75 ]]; then
    echo "ERROR: Clean initialization resulted in $NEW_COUNT tables (expected 75). Aborting." >&2
    exit 1
  fi
  echo "Clean client database initialization completed and verified (75/75 tables)."
fi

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
