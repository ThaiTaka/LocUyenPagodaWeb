#!/usr/bin/env bash
# Runs on a laptop/PC: takes a fresh backup on the VPS and copies the newest archive here.
#   DEPLOY_HOST=deploy@203.0.113.10 scripts/pull-backup.sh [destination]
set -euo pipefail
: "${DEPLOY_HOST:?Set DEPLOY_HOST}"
APP=${DEPLOY_PATH:-/srv/locuyen}
DEST=${1:-./backups}
mkdir -p "$DEST"

ssh "$DEPLOY_HOST" "APP_DIR='$APP' bash '$APP/current/scripts/backup.sh'"
LATEST=$(ssh "$DEPLOY_HOST" "ls -1t '$APP'/shared/backups/locuyen-* | head -n 1")
scp "$DEPLOY_HOST:$LATEST" "$DEST/"
echo "Saved to $DEST/$(basename "$LATEST")"
