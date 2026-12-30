#!/usr/bin/env bash
# Adds medicine.gofitwork.com to the Caddy on the droplet (run as root). The file is shared with FitWork:
# it is copied first, and put back without a reload if the new one is not valid.
set -euo pipefail
FILE="${CADDYFILE:-/etc/caddy/Caddyfile}" HOST=medicine.gofitwork.com
if grep -q "$HOST" "$FILE"; then echo "$HOST is already in $FILE"; exit 0; fi
COPY="$FILE.before-medicine-$(date +%Y%m%d-%H%M%S)"
cp -p "$FILE" "$COPY"
cat >> "$FILE" <<CADDY

$HOST {
    header X-Robots-Tag "noindex, nofollow"
    reverse_proxy 127.0.0.1:3002
}
CADDY
if ! caddy validate --config "$FILE" --adapter caddyfile; then
  cp -p "$COPY" "$FILE"
  echo "!! Not valid: the old file is back and nothing was reloaded" >&2
  exit 1
fi
systemctl reload caddy
echo "==> $HOST is on. Old file: $COPY"
