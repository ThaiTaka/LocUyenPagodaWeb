# Git workflow — làm việc trên nhiều máy (Laptop + PC bàn)

Repo: https://github.com/ThaiTaka/LocUyenPagodaWeb.git

## Nhánh

- `main` — luôn build và deploy được.
- `feature/<phase>-<mo-ta>` — mỗi phase một nhánh, ví dụ `feature/p04-auth-rbac`.
- `fix/<mo-ta>` — sửa lỗi nhỏ ngoài phase.

## Bắt đầu phiên làm việc (trên bất kỳ máy nào)

```bash
git checkout main && git pull --rebase && pnpm install --frozen-lockfile && pnpm db:migrate && pnpm db:seed --sample
```

Sau đó rẽ nhánh mới, hoặc tiếp tục nhánh cũ:

```bash
git checkout -b feature/pNN-mo-ta                         # phase mới
git checkout feature/pNN-mo-ta && git pull --rebase       # tiếp tục phase đang làm
```

> Sửa `src/lib/db/schema.ts` thì chạy `pnpm db:generate` và commit cả thư mục `drizzle/`. Không sửa migration đã
> chạy trên VPS. Hai máy cùng sinh migration sẽ xung đột số thứ tự: rebase, xóa migration của mình, sinh lại.

## Kết thúc phiên làm việc

1. Commit nhỏ, thông điệp theo Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `test:`, `refactor:`).
2. Push: `git push -u origin feature/pNN-mo-ta`.
3. **Không bao giờ để việc dở chưa push khi đổi máy.** Việc dở → commit `wip: ...` lên nhánh feature rồi push.
4. Xong phase (đã chạy `pnpm lint && pnpm typecheck && pnpm test && pnpm build`, đã cập nhật `docs/PROGRESS.md`):
   merge vào `main` bằng Pull Request hoặc `git merge --no-ff feature/pNN-mo-ta`, rồi xóa nhánh
   (`git branch -d ...` và `git push origin --delete ...`).

## Những thứ KHÔNG đồng bộ qua Git

- `.env` — mỗi máy tự tạo từ mẫu: `cp .env.example .env` (Windows PowerShell: `Copy-Item .env.example .env`), rồi điền giá trị.
- Database local (`data/*.db`, `*.db-wal`, `*.db-shm`) — tạo lại bằng `pnpm db:migrate` + `pnpm db:seed --sample`.
- `uploads/`, `backups/`, `node_modules/`, `dist/`, `.astro/`.

Tất cả đã nằm trong `.gitignore`. Nếu thấy một file như vậy hiện trong `git status`, DỪNG và kiểm tra trước khi commit.

## Xuống dòng (CRLF vs LF)

`.gitattributes` ép `* text=auto eol=lf` và `*.sh text eol=lf`, nên script `.sh` chạy được trên VPS Linux dù soạn trên
Windows. Nếu Git cảnh báo "LF will be replaced by CRLF", có thể bỏ qua: file trong repo luôn là LF.
Nên đặt `git config core.autocrlf false` trên các máy Windows để tránh chuyển đổi hai lần.

## Mẫu `.env.example`

```ini
NODE_ENV=development
HOST=127.0.0.1
PORT=4321
SITE_URL=http://localhost:4321
DATABASE_PATH=./data/app.db
UPLOAD_DIR=./uploads
SESSION_SECRET=change-me-32-chars-min
ADMIN_EMAIL=
ADMIN_PASSWORD=
SEED_TEST_PASSWORD=
FORUM_PREMODERATION=true
SMTP_URL=
MAIL_FROM=
SITE_NOINDEX=true
```

`SESSION_SECRET` phải đổi thành chuỗi ngẫu nhiên ≥ 32 ký tự ở mọi môi trường thật. Không bao giờ commit giá trị thật.

## Ghi chú về Node/pnpm

- Máy dev Windows hiện chạy Node 24; VPS chạy Node 22 LTS (`.nvmrc`). Không dùng API chỉ có ở Node 24.
- `pnpm` được khóa phiên bản trong `package.json` (`packageManager`). Nếu lệnh `pnpm` không có sẵn, bật bằng
  `corepack enable` (cần quyền Administrator trên Windows) hoặc dùng `corepack pnpm <lệnh>`.
