#!/usr/bin/env bash
# Installs or updates the app on the droplet: /opt/medicine/deploy.sh [image-tag]
# If the new version does not start, the previous one is put back. The database is not rolled back:
# the backup made just before is in ./backups.
set -euo pipefail
cd "$(dirname "$0")"

# First run: make the database password. It must not change afterwards.
if [ ! -f .env ]; then
  (umask 077; printf 'POSTGRES_PASSWORD=%s\n# Printed at the top of every PDF\nHOSPITAL_NAME=\n' "$(openssl rand -hex 32)" > .env)
  echo "==> Created .env with a new database password"
fi
value() { { grep -E "^$1=" .env || true; } | tail -n 1 | cut -d= -f2-; }
IMAGE="$(value IMAGE)"; IMAGE="${IMAGE:-ghcr.io/bankthanachai/medicinemanage}:${1:-latest}"
LOCAL="$(value LOCAL_IMAGE)"; LOCAL="${LOCAL:-medicine-manage}"
PORT="$(value WEB_PORT)"; PORT="${PORT:-3002}"
id_of() { docker image inspect -f '{{.Id}}' "$1" 2>/dev/null || true; }

echo "==> Downloading $IMAGE"
docker pull -q "$IMAGE"
OLD="$(id_of "$LOCAL:current")"
OLDER="$(id_of "$LOCAL:previous")"

echo "==> Backing up the database"
docker compose up -d --wait db
./backup.sh pre-deploy

putback() {
  echo "!! The new version failed." >&2
  if [ -n "$OLD" ]; then
    docker tag "$OLD" "$LOCAL:current"
    docker compose up -d --no-deps web
    echo "!! The previous version is back." >&2
  fi
  exit 1
}

docker tag "$IMAGE" "$LOCAL:current"
echo "==> Updating the tables"
docker compose run --rm --no-deps -T web npx prisma migrate deploy || putback

echo "==> Starting"
docker compose up -d --no-deps web || putback
for _ in $(seq 1 30); do
  if curl -fsS -o /dev/null "http://127.0.0.1:$PORT/login" 2>/dev/null; then
    NEW="$(id_of "$LOCAL:current")"
    if [ -n "$OLD" ] && [ "$OLD" != "$NEW" ]; then
      docker tag "$OLD" "$LOCAL:previous"
      # only this app's own older version; FitWork's images are left alone
      if [ -n "$OLDER" ] && [ "$OLDER" != "$OLD" ] && [ "$OLDER" != "$NEW" ]; then docker rmi "$OLDER" > /dev/null 2>&1 || true; fi
    fi
    echo "==> Running on 127.0.0.1:$PORT"
    exit 0
  fi
  sleep 2
done
docker compose logs --tail=60 web >&2
putback
