#!/usr/bin/env bash
# Saves the database to ./backups. Usage: backup.sh [name] (cron runs it daily, deploy.sh before each update)
set -euo pipefail
cd "$(dirname "$0")"
umask 077
NAME="${1:-daily}" KEEP=14
mkdir -p backups
FILE="backups/$NAME-$(date +%Y%m%d-%H%M%S).dump"
docker compose exec -T db pg_dump -U medicine -Fc medicine > "$FILE.part" || { rm -f "$FILE.part"; echo "!! Backup failed" >&2; exit 1; }
docker compose exec -T db pg_restore -l < "$FILE.part" > /dev/null || { rm -f "$FILE.part"; echo "!! Backup cannot be read" >&2; exit 1; }
mv "$FILE.part" "$FILE"
ls -1t backups/"$NAME"-*.dump | tail -n +$((KEEP + 1)) | while read -r old; do rm -f "$old"; done
echo "$FILE"
