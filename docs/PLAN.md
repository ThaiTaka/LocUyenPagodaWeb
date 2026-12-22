# PLAN — Các phase của dự án

Mỗi phase = 1 phiên làm việc. Chỉ làm đúng phạm vi của phase đó. Tiến độ thực tế ghi ở `docs/PROGRESS.md`.

> **2026-12-22 — theo yêu cầu chủ dự án, P02–P12 được làm gộp trong một đợt** (`feature/p02-full-platform`).
> Phạm vi bên dưới giữ để tham chiếu; khác biệt và phần còn nợ ghi ở `docs/PROGRESS.md`. Việc còn lại:
> 1. Deploy thử lên VPS thật theo `docs/DEPLOY.md` (Node 22, Nginx, TLS, cron backup, diễn tập khôi phục).
> 2. Đo trên VPS: RAM, `autocannon`, Lighthouse; viết e2e Playwright nếu cần.
> 3. Nhà chùa cung cấp nội dung, ảnh, địa chỉ xác nhận; rồi mới bỏ `noindex`.

**Prompt mở đầu mỗi phiên** (dán nguyên văn, thay số phase):

> Đọc CLAUDE.md, docs/PLAN.md, docs/PROGRESS.md. Chỉ thực hiện PHASE `<N>` đúng phạm vi. Không sửa code ngoài phạm vi
> trừ khi cần để build pass. Cuối phase chạy lint/typecheck/test/build, cập nhật PROGRESS.md, commit, và liệt kê
> những gì tôi cần kiểm tra bằng tay.

**Cổng chất lượng chung** (mọi phase): `pnpm lint && pnpm typecheck && pnpm test && pnpm build` phải sạch;
`docs/PROGRESS.md` được cập nhật; commit theo Conventional Commits; nhánh `feature/pNN-...` đã push.

---

## P00 — Khởi tạo

**Phạm vi:** clone repo, tạo nhánh; scaffold Astro 5 + Node adapter + Preact + Tailwind v4 + TypeScript strict +
ESLint/Prettier + Vitest; `.gitignore`, `.gitattributes`, `.nvmrc`, `.editorconfig`, `.env.example`;
`CLAUDE.md`, `docs/PLAN.md`, `docs/PROGRESS.md`, `docs/GIT-WORKFLOW.md`.
**Xong khi:** cổng chất lượng chung pass; `pnpm dev` hiển thị trang giữ chỗ; `.env*` (trừ `.env.example`) không bị track.

> **Đổi phạm vi (2026-12-22):** theo yêu cầu chủ dự án, P01 đã làm **bản chạy thử (MVP)**, kéo sớm phần lớn
> P02, P03, một phần P07/P08/P11 và mock UI cho P04–P10. Xem `docs/PROGRESS.md` để biết phần còn lại.
> Component `ui/` (Modal, Toast, Tabs) và `/_styleguide` dưới đây CHƯA làm.

## P01 — Design system

**Phạm vi:** `tokens.css` 2 theme (`chua`, `ulv`), font self-host (`@fontsource`), component `ui/` (Button, Card, Badge,
Tabs, Modal, Toast), `scripts/check-contrast.mjs`, trang `/_styleguide` (chỉ dev).
**Xong khi:** `check-contrast.mjs` pass cho mọi cặp chữ/nền; styleguide hiển thị đủ component ở cả 2 theme;
cặp màu phải hiệu chỉnh được ghi trong PROGRESS.md.

## P02 — Layout & trang chủ tĩnh

**Phạm vi:** `BaseLayout`, header (menu 6 mục + menu mobile), footer, các block trang chủ dùng dữ liệu mock,
SEO cơ bản (title, OG, sitemap), `noindex` theo `SITE_NOINDEX`.
**Xong khi:** trang chủ đủ block theo thứ tự ở CLAUDE.md §4; responsive 360 → 1440px; sitemap sinh đúng; `noindex` bật/tắt theo env.

## P03 — Motion & Audio

**Phạm vi:** `Reveal`, `Parallax`, `FloatingParticles`, `AmbientPlayer` + `synthAmbient.ts` fallback, reduced-motion.
**Xong khi:** Lighthouse mobile Performance ≥ 90; audio mặc định tắt và không tự phát; reduced-motion tắt đúng;
hạt dừng khi tab ẩn.

## P04 — DB & Auth

**Phạm vi:** Drizzle schema + migrations + seed, session auth, đăng ký/đăng nhập/đăng xuất, CSRF, rate-limit, `middleware.ts`.
**Xong khi:** đăng nhập sai 5 lần bị chặn; đăng xuất hủy session; thiếu CSRF token → 403; cookie httpOnly (+ Secure ở production).

## P05 — RBAC & Admin shell

**Phạm vi:** `permissions.ts`, guard server-side, `/quan-tri` dashboard theo vai trò, quản lý user/role (admin),
site settings + đổi logo (admin), audit log viewer.
**Xong khi:** unit test ma trận quyền đủ 5 vai trò; route/API bị cấm trả 403; chỉ admin đổi role/logo; audit log ghi đủ.

## P06 — Bài viết & quy trình duyệt

**Phạm vi:** CRUD posts cho editor, gửi duyệt, manager duyệt/từ chối/ẩn, upload ảnh, YouTube lite embed,
danh sách/chi tiết 6 loại bài có lọc + phân trang, FTS5 `/tim-kiem`, block "mới nhất" trang chủ đọc từ DB.
**Xong khi:** bài editor → pending → manager duyệt → hiện công khai; từ chối có lý do; editor không publish được; XSS payload vô hiệu.

## P07 — Nội dung tĩnh

**Phạm vi:** Kinh, Rằm lễ (âm/dương lịch, lễ sắp tới), Thông tin, Liên hệ từ `content/`.
**Xong khi:** các trang prerender đúng; lịch Rằm lễ tính đúng âm lịch; Admin sửa được `site.json` (thông tin liên hệ).

## P08 — Uyển Lạc Viên

**Phạm vi:** `QuanChayLayout` (theme `ulv`), `/quan-chay`, `MenuBoard`, `OpeningHours` ("Đang mở/Đã đóng" theo giờ
Asia/Ho_Chi_Minh), manager quản lý thực đơn & giờ mở cửa, block nổi bật trang chủ đọc DB.
**Xong khi:** sửa thực đơn/giờ → trang cập nhật; trạng thái mở/đóng đúng giờ VN; đúng bộ nhận diện màu.

## P09 — Form & đăng ký

**Phạm vi:** liên hệ, đăng ký khóa tu (kiểm sức chứa), consent, honeypot, manager xem + xuất CSV (UTF-8 BOM).
**Xong khi:** vượt sức chứa bị chặn; thiếu consent bị chặn; honeypot chặn bot; CSV mở đúng tiếng Việt trong Excel.

## P10 — Diễn đàn

**Phạm vi:** tạo chủ đề, bình luận, báo cáo, pre-moderation, hàng đợi duyệt cho manager, trạng thái "đang chờ duyệt"
hiển thị cho tác giả.
**Xong khi:** topic/comment member ẩn đến khi duyệt; ≥3 báo cáo → tự ẩn tạm; XSS payload vô hiệu.

## P11 — Ảnh mock

**Phạm vi:** `fetch-media.mjs`, `media-manifest.json`, placeholder SVG, `SafeImage.astro`, trang nguồn ảnh (`/thong-tin#nguon-anh`).
**Xong khi:** link chết → fallback SVG; attribution hiển thị; site vẫn `noindex`.

## P12 — Hiệu năng, test, deploy

**Phạm vi:** Playwright e2e (checklist `docs/TESTING.md`), đo RAM, `deploy/nginx.conf`, `ecosystem.config.cjs`,
`deploy.sh`, `backup.sh`, `restore.sh`, `pull-backup.sh`, `docs/DEPLOY.md`, `docs/BACKUP.md`.
**Xong khi:** đạt toàn bộ tiêu chí MVP bên dưới.

---

## Tiêu chí hoàn thành MVP

Build sạch; mọi test pass; deploy chạy HTTPS trên domain; 5 tài khoản test đăng nhập đúng quyền; luồng duyệt bài &
diễn đàn hoạt động; `/quan-chay` đúng bộ nhận diện; audio mặc định tắt; backup kéo về máy được; RAM trong giới hạn
(idle < 180MB, p95 < 500ms với `autocannon -c 20 -d 30`); `docs/` đủ để người khác tiếp quản.
