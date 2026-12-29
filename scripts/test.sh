#!/bin/sh
# Runs every test against a separate database, medicine_test, in the same PostgreSQL container.
set -e
cd "$(dirname "$0")/.."
. ./.env
docker compose exec -T db psql -U medicine -d medicine -tAc "SELECT 1 FROM pg_database WHERE datname='medicine_test'" | grep -q 1 ||
  docker compose exec -T db createdb -U medicine medicine_test
export DATABASE_URL="${DATABASE_URL%/*}/medicine_test"
npx prisma migrate deploy >/dev/null
exec npx tsx --test tests/*.test.ts
