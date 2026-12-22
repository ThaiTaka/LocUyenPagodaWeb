# PROGRESS — Nhật ký tiến độ

Cập nhật cuối mỗi phase: đã làm / còn nợ / quyết định kỹ thuật. Phạm vi từng phase xem `docs/PLAN.md`.

| Phase | Trạng thái | Nhánh                    | Ngày       |
| ----- | ---------- | ------------------------ | ---------- |
| P00   | Xong (local, chưa push) | `feature/p00-bootstrap` | 2026-12-22 |
| P01   | Xong (local, chưa push) | `feature/p01-mvp-shell` | 2026-12-22 |
| P02–P12 | Code xong (local, chưa push, chưa deploy) | `feature/p02-full-platform` | 2026-12-22 |

---

## P02–P12 gộp — Hệ thống đầy đủ (2026-12-22)

### Đã làm
- SQLite (`better-sqlite3` + Drizzle, WAL), migration có phiên bản, FTS5 không dấu; seed gốc / mẫu / gỡ mẫu.
- Auth thật: argon2id, session cookie (lưu hash), đổi mật khẩu, quên mật khẩu (email qua `SMTP_URL`, hoặc admin cấp
  liên kết), khóa tài khoản, CSRF + kiểm Origin, rate limit.
- 5 nhóm quyền kiểm ở middleware và service; `/quan-tri` (duyệt bài, 8 mảng, diễn đàn, thực đơn/giờ, đăng ký + CSV,
  tài khoản, logo/cấu hình, audit log).
- Diễn đàn chờ duyệt, báo cáo ≥3 tự ẩn, sửa/xóa bài của mình. Form liên hệ, đăng ký khóa tu có sức chứa.
- Upload ảnh (≤2MB, kiểm magic bytes, nén WebP ở trình duyệt); ảnh test chuyển WebP; cờ `requires_license_review`.
- Deploy/backup/restore, Nginx, PM2, tài liệu. Thay toàn bộ island mock bằng form HTML xử lý ở server.

### Kết quả kiểm (máy dev Windows, Node 24)
- lint, typecheck (0 lỗi), test 163/163, build: pass. `pnpm smoke` 13/13 trên bản build production.
- RSS 78MB sau 300 request tuần tự (trên Windows; cần đo lại trên VPS, không phải phép đo tải).
- Diễn tập `backup.sh` → `restore.sh` cục bộ: `integrity_check` ok.

### Quyết định kỹ thuật
- Kinh, Rằm lễ, Thông tin chuyển từ file tĩnh sang DB để cùng quy trình duyệt trong CMS (khác CLAUDE.md cũ).
- Tắt `checkOrigin` của Astro (sau proxy TLS nó thấy `http://` và chặn form); middleware tự kiểm Origin + CSRF.
- Guard theo `routePattern`: kiểm theo URL thô từng để `//quan-tri` lọt tới trang (service vẫn chặn dữ liệu).
- Thêm dependency nhẹ: `drizzle-orm`, `better-sqlite3`, `@node-rs/argon2`, `markdown-it`, `nodemailer`.
- `pnpm-workspace.yaml`: `better-sqlite3: true`. `engines.node >= 22.12`.

### Giới hạn đã biết
- Nhạc nền phát lại từ đầu khi chuyển trang (MPA tải lại; chưa dùng view transitions). Trình duyệt có thể chặn tự
  phát đến khi người dùng chạm/bấm.
- Rate limit nằm trong RAM, mất khi khởi động lại.
- CSP còn `'unsafe-inline'` cho script/style.
- Upload rồi nhập sai biểu mẫu sẽ để lại file mồ côi trong `uploads/`; xóa bài không xóa ảnh.
- Ảnh tải lên truy cập được nếu biết tên ngẫu nhiên, kể cả khi bài chưa duyệt.
- Ban quản lý sửa bài đang đăng thì thay đổi hiện ngay, không qua duyệt lại.
- Hàng đợi diễn đàn hiển thị tối đa 100 mục mỗi loại; danh sách tài khoản tối đa 200.

### Chưa kiểm / còn nợ
- Chưa deploy: `deploy.sh`, `nginx.conf`, PM2, certbot, cron, Node 22, cài `better-sqlite3` trên Linux.
- Chưa gửi email thật qua SMTP. Chưa có e2e Playwright, Lighthouse, `autocannon`.
- Cần nhà chùa: ảnh chính chủ, địa chỉ pháp lý, lịch sử, thời khóa, thực đơn/giờ thật, hiệu đính kinh.

---

## P01b — Dữ liệu mẫu, ảnh tham khảo, giao diện, nhạc nền (2026-12-22)

### Đã làm
- Datasheet mẫu trong `content/`: 5 thông báo (1 ghim), 4 tin tức, 4 khóa tu (mở/chưa mở/đã kết thúc), 5 pháp thoại,
  4 đợt từ thiện, 6 bài kinh/kệ có mục lục, 9 ngày lễ, thực đơn 17 món, diễn đàn (approved/pending/reported),
  bài nháp và danh sách đăng ký mẫu.
- Ảnh: `test-manifest.json` có `source_type`; 4 ảnh chùa (mặt tiền, chánh điện, lễ đài, Quan Âm) + 2 ảnh món CC BY.
- Giao diện tông kem ấm, khung ảnh vòm, thư viện ảnh, thẻ bài có ảnh. Nhạc nền thử tự phát + mở khóa ở tương tác đầu.
- Sửa lỗi P01: mở `/dang-nhap` trước `/dien-dan` làm mất chủ đề mẫu.

### Quyết định kỹ thuật
- Ảnh không license không commit (`public/media/ref/`). Máy mới chạy `pnpm media:fetch`; thiếu thì trình duyệt tải
  thẳng từ URL nguồn, hỏng nữa thì SVG. Build không gọi mạng. Lưu ý: `dist/` chứa bản đã tải nếu có.
- Cuộn trang KHÔNG mở khóa được âm thanh (chính sách trình duyệt); chạm, bấm chuột, phím thì được.
- Nhạc bắt đầu lại khi chuyển trang (mỗi trang tải đầy đủ).
- Khóa lưu mock đổi thành `locuyen-mock-v2`.

### Còn nợ / cần xác minh
- **Địa chỉ:** vài danh bạ trên mạng ghi chùa ở P.4 (một trang ghi số 2 Đào Duy Từ, P.3), khác "Nguyễn Trung Trực".
  Site đang dùng địa chỉ chủ dự án cung cấp — cần chùa xác nhận.
- Xin ảnh gốc và sự đồng ý từ chùa (Facebook: facebook.com/chualocuyendalat, chưa xác minh là trang chính thức).
- Chưa có ảnh thật của quán (không gian, món ăn).
- P12: CSP `img-src` phải cho phép các host ảnh ngoài, hoặc bỏ URL ngoài khi có ảnh thật.

---

## P01 — Bản chạy thử MVP (2026-12-22)

### Đã làm
- Trang chủ đủ block, menu 6 mục + menu mobile, footer; các trang `/thong-tin`, 5 loại bài (lọc theo từ khóa),
  `/kinh`, `/ram-le`, `/quan-chay` (theme `ulv`), `/lien-he`, `/robots.txt` theo `SITE_NOINDEX`.
- Token 2 theme + `check-contrast.mjs` (34 cặp màu, 0 lỗi); font self-host Lora + Be Vietnam Pro.
- Reveal, parallax, hạt sáng/cánh sen/lá; nhạc nền mặc định tắt, synth Web Audio (chưa có file MP3).
- Âm lịch Việt Nam (thuật toán Hồ Ngọc Đức, UTC+7) cho "Rằm lễ sắp tới".
- Mock 5 vai trò: đăng nhập/đăng ký thử, diễn đàn chờ duyệt + báo cáo, `/quan-tri` (nháp, duyệt, hết món, CSV,
  đổi vai trò, khóa, nhật ký).

### Quyết định kỹ thuật
- Mock chạy hoàn toàn ở trình duyệt: không thu thập dữ liệu cá nhân, không hỏi mật khẩu, không tốn RAM server.
  Giao diện ghi rõ "không gửi đến nhà chùa".
- Không có ảnh chùa Lộc Uyển có license rõ → hero dùng SVG tự vẽ; 2 ảnh Commons (Đà Lạt, sen) gắn nhãn minh họa.
- Video ở `/giang-phap/trinh-phat-video` là phim Big Buck Bunny để thử trình phát, không gán cho nhà chùa.
- Ngày lễ tính lúc build (12 lần kế tiếp), trình duyệt ẩn ngày đã qua → cần build lại ít nhất vài tháng một lần.
- Thêm dependency nhẹ: `@fontsource/be-vietnam-pro`, `@fontsource/lora`. `allowBuilds` giữ nguyên.

### Còn nợ
- P01 gốc: component `ui/` (Modal, Toast), `/_styleguide`.
- Sitemap, ảnh OG (P02); Lighthouse chưa đo (P03).
- Route `/dien-dan/[id]`, `/tao-chu-de`, `/tim-kiem`; phân trang (P06, P10).
- Upload ảnh thật (hiện biên tập viên chỉ dán link); bài nháp và "hết món" mock không hiện ra trang công khai.
- Guard server, CSRF, rate-limit, audit thật (P04, P05).
- Cần nhà chùa cung cấp: ảnh, lịch sử, thời khóa, thực đơn/giờ thật; hiệu đính 2 bản kinh; danh sách ngày lễ.
- P04: `allowBuilds: better-sqlite3: true`. P12: `deploy.sh` rsync cả `pnpm-workspace.yaml`.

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

## 2026-12-22 — UI refresh (header, footer, auth, search, motion)

Done:
- Sticky glass header; search / sign-in / sign-up are icon and pill buttons; account dropdown; search dialog
  (without JavaScript the button still links to `/tim-kiem`).
- New sign-in, sign-up, forgot and reset password screens (`AuthShell`, `AuthInput`, show-password toggle) and
  search results page.
- Transparent footer with a self-drawn SVG landscape (`Scenery.astro`), no third-party image.
- Motion in `src/styles/decor.css`: CSS only, all disabled under `prefers-reduced-motion`.
  `--footer-*` tokens and their contrast pair were removed.

Owed: check on real phones and in Safari/Firefox (only headless Edge was used); Lighthouse not run.

## 2026-12-22 — Dharma theme and more motion

Done: daily Dhammapada verse, Deer Park emblem, Four Noble Truths, Eightfold Path, temple lanterns, Dharma
wheels, lotus lamps on the footer pond, and `/tinh-tam` (bell, breathing guide, 108-bead counter).

**Needs review by Ni Trưởng before publishing:** the verses and doctrine summaries in `src/lib/dharma.ts`
were written from the AI's memory, not checked against a printed edition.
