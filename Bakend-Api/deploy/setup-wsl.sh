#!/usr/bin/env bash
# Connects the ResearchBag API to Nginx, local PostgreSQL, and Redis on Ubuntu in WSL.
# Run as root: wsl -d Ubuntu -u root -- bash /mnt/d/projects/ResearchBagg/Bakend-Api/deploy/setup-wsl.sh
set -euo pipefail

API_DIR=/mnt/d/projects/ResearchBagg/Bakend-Api
ENV_FILE="$API_DIR/.env"
DB_NAME=researchbag
DB_USER=researchbag

if [ "$(id -u)" -ne 0 ]; then
  echo "Run this script as root."
  exit 1
fi

systemctl enable --now postgresql redis-server nginx

if ! sudo -u postgres psql -Atc "SELECT 1 FROM pg_roles WHERE rolname = '$DB_USER'" | grep -q 1; then
  DB_PASSWORD="$(openssl rand -hex 24)"
  sudo -u postgres psql -v ON_ERROR_STOP=1 -c "CREATE ROLE $DB_USER LOGIN PASSWORD '$DB_PASSWORD'"
  printf '%s' "$DB_PASSWORD" > /root/.researchbag-db-password
  chmod 600 /root/.researchbag-db-password
else
  DB_PASSWORD="$(cat /root/.researchbag-db-password 2>/dev/null || true)"
fi

# Migrations create the researchbag_api role used for row level security.
sudo -u postgres psql -v ON_ERROR_STOP=1 -c "ALTER ROLE $DB_USER CREATEROLE"

if ! sudo -u postgres psql -Atc "SELECT 1 FROM pg_database WHERE datname = '$DB_NAME'" | grep -q 1; then
  sudo -u postgres createdb -O "$DB_USER" "$DB_NAME"
fi

set_env() {
  local key="$1"
  local value="$2"
  if grep -qE "^${key}=" "$ENV_FILE"; then
    sed -i "s|^${key}=.*|${key}=${value}|" "$ENV_FILE"
  else
    printf '\n%s=%s\n' "$key" "$value" >> "$ENV_FILE"
  fi
}

current_db="$(grep -E '^DATABASE_URL=' "$ENV_FILE" | head -1 | cut -d= -f2- || true)"
if [[ -z "$current_db" || "$current_db" == *replace-with* ]]; then
  if [ -z "$DB_PASSWORD" ]; then
    echo "The database role exists, but its password is unknown. Set DATABASE_URL in $ENV_FILE."
    exit 1
  fi
  set_env DATABASE_URL "postgresql://${DB_USER}:${DB_PASSWORD}@127.0.0.1:5432/${DB_NAME}"
  set_env DATABASE_SSL false
  echo "DATABASE_URL now points to the local PostgreSQL database $DB_NAME."
else
  echo "DATABASE_URL is already configured and was left unchanged."
fi

set_env API_PUBLIC_URL "http://localhost"
set_env TRUST_PROXY true
set_env REDIS_URL "redis://127.0.0.1:6379"
chown davincs:davincs "$ENV_FILE"
chmod 600 "$ENV_FILE"

install -m 644 "$API_DIR/deploy/nginx/researchbag.conf" /etc/nginx/sites-available/researchbag
ln -sfn /etc/nginx/sites-available/researchbag /etc/nginx/sites-enabled/researchbag
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx

sudo -u davincs bash -lc "cd '$API_DIR' && npm run build"

install -m 644 "$API_DIR/deploy/systemd/researchbag-api.service" /etc/systemd/system/researchbag-api.service
systemctl daemon-reload
systemctl enable researchbag-api
systemctl restart researchbag-api

echo "Waiting for the API..."
for _ in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:4000/health >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

echo "API directly: $(curl -sS http://127.0.0.1:4000/health || true)"
echo "Through Nginx: $(curl -sS http://127.0.0.1/health || true)"
echo "API route through Nginx: $(curl -sS -o /dev/null -w '%{http_code}' 'http://127.0.0.1/api/v1/research?limit=1')"
echo "Redis: $(redis-cli ping)"
systemctl --no-pager --lines=15 status researchbag-api || true
