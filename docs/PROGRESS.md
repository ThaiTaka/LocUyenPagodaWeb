# PROGRESS — Nhật ký tiến độ

Cập nhật cuối mỗi phase: đã làm / còn nợ / quyết định kỹ thuật. Phạm vi từng phase xem `docs/PLAN.md`.

| Phase | Trạng thái | Nhánh                    | Ngày       |
| ----- | ---------- | ------------------------ | ---------- |
| P00   | Xong (local, chưa push) | `feature/p00-bootstrap` | 2026-12-22 |
| P01–P12 | Chưa bắt đầu | —                    | —          |

---

## P00 — Khởi tạo (2026-12-22)

### Kết quả cổng chất lượng (chạy thực tế, tuần tự)

| Lệnh                          | Kết quả                                                                           |
| ----------------------------- | --------------------------------------------------------------------------------- |
| `corepack pnpm lint`          | Pass (exit 0)                                                                     |
| `corepack pnpm typecheck`     | Pass — `astro check`: 0 errors, 0 warnings, 0 hints                               |
| `corepack pnpm test`          | Pass — Vitest 5.1.2: 1 file, 6/6 tests                                            |
| `corepack pnpm build`         | Pass — prerender `/index.html`; trang tĩnh không có thẻ `<script>` (0 JS mặc định) |
| `corepack pnpm install --frozen-lockfile` | Pass (exit 0) — lockfile tái lập được                                  |

Môi trường chạy: Windows 11, Node v24.18.0, pnpm 12.30.1 (qua corepack), Astro 5.18.2.

### Đã làm

- Clone `https://github.com/ThaiTaka/LocUyenPagodaWeb.git` (repo trống) vào `D:\LocUyenPagodaWeb`; tạo commit rỗng trên `main`
  rồi rẽ `feature/p00-bootstrap`.
- Scaffold Astro 5 + `@astrojs/node` (standalone, `output: 'server'`) + Preact + Tailwind CSS v4 (`@tailwindcss/vite`) + TypeScript strict.
- ESLint 10 (flat config, `typescript-eslint`, `eslint-plugin-astro`), Prettier (+ plugin astro/tailwindcss), Vitest, `@astrojs/check`.
- Cấu hình repo: `.gitignore`, `.gitattributes` (LF), `.nvmrc` (22), `.editorconfig`, `.env.example` (đúng 12 biến theo spec).
- Trang giữ chỗ `src/pages/index.astro` (prerender, `noindex`), `public/robots.txt` (Disallow all).
- Test `tests/unit/repo-hygiene.test.ts`: khóa `.env.example`, `.gitignore`, `.gitattributes`, `.nvmrc`, script cổng chất lượng.
- Tài liệu: `CLAUDE.md` (≤150 dòng), `docs/PLAN.md`, `docs/GIT-WORKFLOW.md` (đầy đủ), `docs/TESTING.md` (checklist),
  `docs/DEPLOY.md` và `docs/BACKUP.md` (bản giữ chỗ, viết ở P12).

### Quyết định kỹ thuật

- **Node 24 (máy dev) vs `.nvmrc` 22 (VPS):** máy dev đang chạy Node v24.18.0 trong khi `.nvmrc` và spec chốt Node 22 LTS.
  Giữ `.nvmrc = 22`, `engines.node = ">=22"`. Đã thêm `@types/node@22` để typecheck bắt API chỉ có ở Node 24.
  Mọi thứ build/test ở P00 chạy tốt trên Node 24; cần xác nhận lại trên Node 22 thật (xem "Còn nợ").
- **pnpm qua corepack:** `pnpm` chưa có trong PATH và chưa chạy `corepack enable` (cần quyền Administrator). Dùng `corepack pnpm <lệnh>`.
  `packageManager` ghim `pnpm@12.30.1`. Store của pnpm nằm ở `D:\.pnpm-store`.
- **TypeScript ghim 5.9.x** (không dùng 7.x trên npm) — chưa chắc `@astrojs/check`/typescript-eslint tương thích 7.x. **Preact ghim 10.x**
  vì `@astrojs/preact` yêu cầu peer `preact@^10`.
- **Build script của dependency bị chặn mặc định (pnpm 12, `ERR_PNPM_IGNORED_BUILDS`).** Đã TỪ CHỐI `esbuild` và `sharp`
  trong `pnpm-workspace.yaml` (`allowBuilds: false`): cả hai dùng binary dựng sẵn qua optional dependencies nên không cần chạy
  script của bên thứ ba; build/test xác nhận không bị ảnh hưởng.
- **`eslint/config` `defineConfig`** thay cho `tseslint.config` (đã deprecated). Override ESLint chỉ cho `src/env.d.ts`
  (tắt `triple-slash-reference`) vì file chuẩn của Astro bắt buộc dùng triple-slash.
- **`process.loadEnvFile()`** trong `astro.config.mjs` để đọc `.env` (Node ≥ 20.12) — không thêm dependency `dotenv`.
- **`security.checkOrigin: true`** bật sẵn; CSRF token đầy đủ làm ở P04.
- **Prettier bỏ qua** `docs/`, `content/`, `CLAUDE.md` (văn bản tiếng Việt viết tay, nội dung do biên tập viên quản lý).
- Chưa tạo thư mục rỗng của cây dự án (`content/`, `scripts/`, `deploy/`, `src/lib/...`) — mỗi phase tự tạo phần của mình.

### Còn nợ / cần lưu ý cho các phase sau

- **P04:** `better-sqlite3` (và có thể `@node-rs/argon2`) cần chạy install script → phải đặt `allowBuilds: better-sqlite3: true`
  trong `pnpm-workspace.yaml`, nếu không `pnpm install` sẽ lại báo `ERR_PNPM_IGNORED_BUILDS`.
- **P12 / deploy:** `deploy.sh` phải rsync cả `pnpm-workspace.yaml` (chứa `allowBuilds`) cùng `package.json` + `pnpm-lock.yaml`
  lên release, nếu không `pnpm install --prod --frozen-lockfile` trên VPS sẽ lỗi hoặc bỏ qua build native.
- **P11 / P12:** `sharp` là dependency của Astro nên vẫn bị cài khi `pnpm install --prod` trên VPS (nặng, dù không chạy).
  Cân nhắc `image.service` = passthrough hoặc loại bỏ khi tối ưu RAM/đĩa.
- **Chưa kiểm trên Node 22 thật** (chỉ chạy Node 24). Kiểm khi có Node 22 (nvm/fnm) hoặc ở bước dựng VPS.
- Astro bật telemetry ẩn danh mặc định; có thể tắt bằng `astro telemetry disable` nếu muốn.
- `pnpm` chưa nằm trong PATH — chạy `corepack enable` bằng PowerShell Administrator để dùng lệnh `pnpm` trực tiếp như trong docs.
- **Chưa push:** nhánh `feature/p00-bootstrap` và `main` (chỉ có commit rỗng) mới có ở máy local; remote GitHub vẫn trống.
  Làm theo `docs/GIT-WORKFLOW.md` khi sẵn sàng.

### Cần kiểm tra bằng tay

1. `corepack pnpm dev` → mở http://localhost:4321 thấy trang "Chùa Lộc Uyển — Đà Lạt".
2. `git status` sạch; không có `.env`, `node_modules/`, `dist/`, `.astro/` trong danh sách file được track.
3. Quyết định thời điểm push `main` + `feature/p00-bootstrap` lên GitHub và merge P00 vào `main`.
