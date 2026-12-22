#!/usr/bin/env bash
# Runs on the VPS (cron). Database via SQLite's online backup API, plus uploads and .env, in one
# archive. The VPS has no snapshots: pull these archives to another machine (pull-backup.sh).
# Optional: BACKUP_AGE_RECIPIENT=age1... encrypts the archive; .env is included only then.
#           BACKUP_PUSH_TARGET=user@host:/path copies it off the server immediately.
set -euo pipefail
umask 077

APP=${APP_DIR:-/srv/locuyen}
OUT="$APP/shared/backups"
KEEP_DAYS=${KEEP_DAYS:-7}
STAMP=$(date +%Y%m%d-%H%M%S)
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

mkdir -p "$OUT"
cd "$APP/current"
DATABASE_PATH="$APP/shared/data/app.db" node scripts/db-backup.mjs "$WORK/app.db"
if [ -d "$APP/shared/uploads" ]; then cp -a "$APP/shared/uploads" "$WORK/uploads"; else mkdir "$WORK/uploads"; fi

if [ -n "${BACKUP_AGE_RECIPIENT:-}" ]; then
  cp "$APP/shared/.env" "$WORK/env"
  ARCHIVE="$OUT/locuyen-$STAMP.tar.gz.age"
  tar -C "$WORK" -czf - . | age -r "$BACKUP_AGE_RECIPIENT" >"$ARCHIVE"
else
  ARCHIVE="$OUT/locuyen-$STAMP.tar.gz"
  tar -C "$WORK" -czf "$ARCHIVE" .
fi

find "$OUT" -name 'locuyen-*' -mtime +"$KEEP_DAYS" -delete
find "$OUT" -name 'pre-deploy-*' -mtime +"$KEEP_DAYS" -delete
if [ -n "${BACKUP_PUSH_TARGET:-}" ]; then rsync -a "$ARCHIVE" "$BACKUP_PUSH_TARGET/"; fi
echo "Backup written: $ARCHIVE"
