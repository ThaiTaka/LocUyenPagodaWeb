#!/usr/bin/env bash
# Run on a development machine (Linux, macOS or WSL; needs rsync and ssh).
# Builds locally and ships a release; the VPS never builds.
#   DEPLOY_HOST=deploy@203.0.113.10 scripts/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."

: "${DEPLOY_HOST:?Set DEPLOY_HOST, for example deploy@203.0.113.10}"
APP=${DEPLOY_PATH:-/srv/locuyen}
RELEASE="$APP/releases/$(date +%Y%m%d%H%M%S)"
command -v rsync >/dev/null || { echo "rsync is required (on Windows use WSL)." >&2; exit 1; }

corepack pnpm install --frozen-lockfile
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build

ssh "$DEPLOY_HOST" "mkdir -p '$RELEASE' '$APP/shared/data' '$APP/shared/uploads' '$APP/shared/backups'"

# pnpm-workspace.yaml MUST go with package.json: it allows better-sqlite3 to build on the VPS.
# Unlicensed reference photos stay off the server unless explicitly requested for a private test.
EXCLUDE_REF=(--exclude 'dist/client/media/ref/')
[[ "${INCLUDE_REF_MEDIA:-0}" == 1 ]] && EXCLUDE_REF=()
rsync -azR --delete "${EXCLUDE_REF[@]}" \
  package.json pnpm-lock.yaml pnpm-workspace.yaml ecosystem.config.cjs \
  dist drizzle scripts content deploy \
  "$DEPLOY_HOST:$RELEASE/"

ssh "$DEPLOY_HOST" bash -s <<REMOTE
set -euo pipefail
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0
cd '$RELEASE'
ln -s '$APP/shared/.env' .env
corepack pnpm install --prod --frozen-lockfile
# Back up before migrating: a rollback restores code, not the schema.
if [ -f '$APP/shared/data/app.db' ]; then
  node scripts/db-backup.mjs '$APP/shared/backups/pre-deploy-$(date +%Y%m%d%H%M%S).db'
fi
node scripts/db-migrate.mjs
node scripts/db-seed.mjs
ln -sfn '$RELEASE' '$APP/current'
cd '$APP/current'
APP_DIR='$APP' pm2 startOrReload ecosystem.config.cjs --update-env
pm2 save
# Keep the three newest releases.
ls -1dt '$APP'/releases/*/ | tail -n +4 | xargs -r rm -rf
curl -fsS --retry 10 --retry-connrefused --retry-delay 1 http://127.0.0.1:4321/robots.txt >/dev/null
echo "Release is live."
REMOTE
