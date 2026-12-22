#!/usr/bin/env bash
# Restores an archive made by backup.sh. STOP THE APP FIRST (pm2 stop locuyen).
#   scripts/restore.sh <archive> <data-dir>
# <data-dir> is /srv/locuyen/shared on the VPS, or an empty folder for a rehearsal.
# Encrypted archives need BACKUP_AGE_IDENTITY=<key file>.
set -euo pipefail
ARCHIVE=${1:?Usage: restore.sh <archive> <data-dir>}
TARGET=${2:?Usage: restore.sh <archive> <data-dir>}
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

case "$ARCHIVE" in
  *.age) age -d -i "${BACKUP_AGE_IDENTITY:?Set BACKUP_AGE_IDENTITY}" "$ARCHIVE" | tar -C "$WORK" -xzf - ;;
  *) tar -C "$WORK" -xzf "$ARCHIVE" ;;
esac
[ -f "$WORK/app.db" ] || { echo "No app.db in archive." >&2; exit 1; }

mkdir -p "$TARGET/data" "$TARGET/uploads"
if [ -f "$TARGET/data/app.db" ]; then
  mv "$TARGET/data/app.db" "$TARGET/data/app.db.before-restore-$(date +%s)"
fi
# A stale write-ahead log would be replayed over the restored file.
rm -f "$TARGET/data/app.db-wal" "$TARGET/data/app.db-shm"
cp "$WORK/app.db" "$TARGET/data/app.db"
cp -a "$WORK/uploads/." "$TARGET/uploads/"
[ -f "$WORK/env" ] && cp "$WORK/env" "$TARGET/.env.restored" && echo "Secrets saved to $TARGET/.env.restored"
echo "Restored into $TARGET. Start the app and check it."
