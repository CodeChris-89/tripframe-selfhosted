#!/bin/sh
set -eu

PUID="${PUID:-99}"
PGID="${PGID:-100}"
UMASK="${UMASK:-002}"
DATA_DIR="${DATA_DIR:-/data}"
FOOTAGE_DIR="${FOOTAGE_DIR:-/footage}"

umask "$UMASK"

mkdir -p "$DATA_DIR"

if [ ! -d "$FOOTAGE_DIR" ]; then
  echo "[entrypoint] Warning: FOOTAGE_DIR ($FOOTAGE_DIR) is not mounted yet. Waiting for it to appear..."
fi

# When started as root (standard on Unraid), match container permissions to PUID:PGID
# for /data (never touching /footage, which may be mounted read-only).
if [ "$(id -u)" -eq 0 ]; then
  chown -R "${PUID}:${PGID}" "$DATA_DIR" 2>/dev/null || true
  exec su-exec "${PUID}:${PGID}" "$@"
fi

exec "$@"
