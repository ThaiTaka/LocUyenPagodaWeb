# DEPLOY — VPS 1 vCPU / 1GB RAM

> Chưa viết. Nội dung đầy đủ (chuẩn bị Ubuntu 24.04, swap, Node 22, PM2, Nginx, DNS Cách A/B, certbot, rollback 3 release)
> được thực hiện ở **phase P12**. Spec gốc: CLAUDE.md §3 và `docs/PLAN.md` (P12).

Nguyên tắc đã chốt:

- KHÔNG build trên VPS. Build ở laptop/PC → `deploy.sh` rsync lên `/srv/locuyen/releases/<timestamp>`.
- Native deps (`better-sqlite3`, `@node-rs/argon2`) cài `pnpm install --prod --frozen-lockfile` NGAY TRÊN VPS; không rsync `node_modules` từ Windows.
- Dữ liệu bền vững nằm ngoài release: `/srv/locuyen/shared/{data,uploads,backups,.env}`.
