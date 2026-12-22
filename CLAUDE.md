# CLAUDE.md — Chùa Lộc Uyển (Đà Lạt) + Uyển Lạc Viên

Spec rút gọn cho AI. LUÔN đọc file này + `docs/PLAN.md` + `docs/PROGRESS.md` trước khi code.
UI tiếng Việt; code, comment, tên biến, commit message bằng tiếng Anh.

## 0. Trạng thái hiện tại (sau P01 — MVP chạy thử)

- Mọi trang đang `prerender`; CHƯA có DB, auth thật hay API. Đăng nhập, diễn đàn, form, `/quan-tri` là **mock**
  (`src/lib/mock/store.ts`, lưu `localStorage`) — KHÔNG phải ranh giới bảo mật; P04+ thay bằng guard server.
- Ma trận quyền thật đã ở `src/lib/rbac/permissions.ts` (P05 dùng lại). Schema nội dung: `src/lib/content/schemas.ts`.
- Thực đơn/giờ: `content/uyen-lac-vien/{brand,menu}.json`. Nội dung mẫu phải giữ `sample: true`; không bịa thông báo thật.
- Manifest ảnh test: `public/media/test-manifest.json` + `pnpm media:fetch`. Kiểm màu: `pnpm check:contrast`.
- Ảnh chùa lấy từ Internet KHÔNG có license: chỉ nằm ở `public/media/ref/` (gitignore), không commit; không dùng ảnh
  thấy rõ mặt người khi chưa được đồng ý. Phải xin phép hoặc thay ảnh của chùa trước khi bỏ `noindex`.

## 1. Quy tắc làm việc (bắt buộc)

- Mỗi phiên CHỈ làm đúng 1 phase trong `docs/PLAN.md`. Không sửa code ngoài phạm vi, trừ khi cần để build pass.
- Cuối phase chạy: `pnpm lint && pnpm typecheck && pnpm test && pnpm build`, rồi cập nhật `docs/PROGRESS.md`
  (đã làm / còn nợ / quyết định kỹ thuật), commit theo Conventional Commits, liệt kê việc người dùng cần kiểm tra tay.
- KHÔNG tự ý đổi stack. KHÔNG thêm dependency nặng (Redis, Docker, Prisma engine, Elasticsearch, queue worker).
- KHÔNG commit secrets, DB, file upload, `node_modules`, `.env*` (trừ `.env.example`).
- Quyền được kiểm ở SERVER (middleware/guard), không chỉ ẩn nút trên UI.

## 2. Dự án

- Website chính: Chùa Lộc Uyển (Đà Lạt). Phân hệ quán chay: **Uyển Lạc Viên** — route `/quan-chay` + block nổi bật trang chủ.
- Người chịu trách nhiệm nội dung: Ni Trưởng Thích Nữ Minh Liên.
- Địa chỉ: Chùa Lộc Uyển, Nguyễn Trung Trực, P. Xuân Hương, Đà Lạt. SĐT/email lưu ở `content/site.json` (Admin sửa được).
- Repo: https://github.com/ThaiTaka/LocUyenPagodaWeb.git — Domain mua tại pavietnam.vn.
- Hạ tầng test: VPS 1 vCPU / 1GB RAM / 20GB NVMe, KHÔNG backup/snapshot → backup thủ công (P12).

## 3. Stack (cố định, tối ưu 1GB RAM)

| Lớp        | Lựa chọn                                                                                  |
| ---------- | ----------------------------------------------------------------------------------------- |
| Runtime    | Node 22 LTS (`.nvmrc`), pnpm khóa bằng `packageManager`, có lockfile                       |
| Framework  | Astro 5 + `@astrojs/node` (standalone), `output: 'server'`; trang tĩnh `prerender = true` |
| UI islands | Preact — chỉ cho audio player, form, forum, admin. Mặc định 0 JS                           |
| Style      | Tailwind CSS v4 + CSS variables (design tokens)                                           |
| DB         | SQLite `better-sqlite3` + Drizzle ORM (`drizzle-kit migrate`); WAL, `busy_timeout=5000`    |
| Auth       | Tự viết session-cookie (httpOnly, Secure, SameSite=Lax), session trong SQLite; `@node-rs/argon2` |
| Validation | Zod                                                                                       |
| Ảnh        | `sharp` CHỈ chạy lúc build/seed trên máy dev, không resize trên VPS                        |
| Upload     | ≤2MB, chỉ jpg/png/webp, lưu `UPLOAD_DIR` (ngoài thư mục code), tên file random            |
| Test       | Vitest (unit/RBAC), Playwright (e2e, chỉ chạy trên máy dev)                               |
| Process    | PM2 1 instance fork, `max_memory_restart: 300M`; idle Node < 180MB                         |

## 4. Nội dung & routes

- `content/` (Markdown/JSON, Content Collections, nằm trong Git) → trang tĩnh: Giới thiệu, Kinh, Rằm lễ, Liên hệ.
- SQLite (động, qua admin) → bài viết, thực đơn & giờ mở cửa Uyển Lạc Viên, diễn đàn, đăng ký, liên hệ, audit log, site settings.
- Menu chính: Thông tin · Tin tức · Giảng pháp · Khóa tu · Từ thiện · Quán chay. Footer: Kinh, Rằm lễ, Diễn đàn, Liên hệ.
- Routes: `/` `/thong-tin` `/tin-tuc[/slug]` `/thong-bao[/slug]` `/giang-phap[/slug]` `/khoa-tu[/slug]`
  `/tu-thien[/slug]` `/kinh[/slug]` `/ram-le` `/quan-chay` `/dien-dan[/id|/tao-chu-de]` `/lien-he`
  `/dang-nhap` `/dang-ky` `/dang-xuat` `/quan-tri/*` `/tim-kiem` (FTS5).
- Trang chủ (thứ tự): Hero → Lời chào → 6 thẻ menu → Uyển Lạc Viên (palette riêng) → Rằm lễ sắp tới → Giảng pháp nổi bật
  → Mới nhất/Thông báo (2 cột desktop, tab mobile) → Liên hệ + link Google Maps (không embed iframe) → Footer.
- YouTube dạng lite: chỉ load iframe khi người dùng bấm.

## 5. RBAC

Vai trò: `admin > manager > editor > member > guest`. Ma trận quyền định nghĩa trong `src/lib/rbac/permissions.ts`.

- admin: logo/site settings, gán role, khóa tài khoản, xem audit log (+ mọi quyền bên dưới).
- manager: duyệt/ẩn bài & bài diễn đàn, xử lý báo cáo, quản lý thực đơn/giờ mở cửa, xem & xuất CSV đăng ký/liên hệ.
- editor: soạn bài, đính kèm ảnh/YouTube, gửi duyệt. KHÔNG publish trực tiếp.
- member: tạo chủ đề, bình luận, báo cáo vi phạm. guest: xem, lọc, gửi liên hệ/đăng ký.
- Bài viết: `draft → pending → published | rejected(+lý do)`; manager có thể `hidden`.
- Diễn đàn (giai đoạn test): topic/comment của member vào `pending` đến khi manager duyệt; ≥3 báo cáo → tự ẩn tạm.
- Audit log mọi thao tác ghi của admin/manager/editor (ai, làm gì, đối tượng, diff JSON, thời gian, IP).
- Admin đầu tiên: `pnpm seed:admin` đọc `ADMIN_EMAIL`/`ADMIN_PASSWORD` từ `.env` (không hardcode).

## 6. Bảo mật tối thiểu

CSRF token cho mọi POST; rate-limit in-memory (đăng nhập 5 lần/15 phút/IP, form 10 lần/giờ/IP); honeypot;
sanitize Markdown người dùng (không cho HTML thô); header bảo mật qua Nginx (CSP, HSTS, X-Frame-Options);
cookie Secure ở production. Dữ liệu cá nhân (họ tên, SĐT, email): checkbox đồng ý + trang chính sách; chỉ manager/admin xem.

## 7. Design tokens & màu

- `src/styles/tokens.css`, 2 theme: `[data-theme="chua"]` (mặc định) và `[data-theme="ulv"]` (Uyển Lạc Viên).
- Nền kem `#F4EFE6`, card `#FBF9F5`, viền `#D8CEBC`, chữ `#1E352B`/`#2E471F` (đổi 2026-12-22).
- `--amber-500 #B8822A` CHỈ làm nền nhấn/viền/icon/hạt sáng — KHÔNG làm màu chữ trên nền sáng. Chữ nhấn dùng `--amber-700`.
- `scripts/check-contrast.mjs` kiểm mọi cặp chữ/nền đạt WCAG AA (4.5:1 chữ thường, 3:1 chữ lớn/UI); cặp nào rớt thì
  chỉnh độ sáng và ghi vào `docs/PROGRESS.md`.
- Heading serif có dấu tiếng Việt tốt (Noto Serif/Lora), thân "Be Vietnam Pro"; self-host `@fontsource`, subset vietnamese+latin.
- Họa tiết: SVG inline tự vẽ (sen, lá bồ đề, mây), không dùng ảnh nặng.

## 8. Motion & audio

- Chỉ CSS + IntersectionObserver, KHÔNG thư viện animation nặng. Chỉ animate `transform`/`opacity`.
- Reveal: fade + translateY 16px, 600ms, `cubic-bezier(.2,.7,.2,1)`, stagger 80ms.
- Parallax hero ≤ 40px, rAF, tắt dưới 768px. Hạt ≤ 24 (desktop) / 10 (mobile), dừng khi tab ẩn hoặc hero ngoài viewport.
- `prefers-reduced-motion: reduce` → tắt parallax, hạt, reveal.
- `AmbientPlayer.tsx` (`client:idle`): THỬ TỰ PHÁT khi mở trang (đổi 2026-12-22); bị chặn thì phát ở tương tác đầu
  tiên; nút phản ánh đúng trạng thái; người dùng đã tắt thì giữ tắt; volume mặc định 0.3; 2 track
  ("Chuông & gió", "Suối & chim"); thiếu file CC0 → fallback `synthAmbient.ts` (Web Audio); lưu lựa chọn vào
  `localStorage` bọc try/catch; có aria-label, điều khiển bàn phím, focus rõ.

## 9. Ảnh mock (bản TEST)

- Nguồn ưu tiên có license rõ (Wikimedia Commons, CC BY/CC BY-SA). Ghi `public/media/test-manifest.json` mỗi ảnh:
  `{ id, alt, source_type, sourceUrl, imageUrls, cachePath, fallback, author, license, licenseUrl, retrievedAt, usage }`.
- Không rõ license → chỉ dùng cho bản test; site test PHẢI `noindex` (robots.txt Disallow + meta robots, điều khiển bởi `SITE_NOINDEX`).
- `SafeImage.astro`: `loading="lazy"`, `decoding="async"`, có width/height, chuỗi fallback: bản tải về → URL ngoài → SVG. Attribution ở `/thong-tin#nguon-anh`.

## 10. Git (laptop + PC bàn)

- `main` luôn deploy được ← `feature/<phase>-<mo-ta>` (vd `feature/p04-auth-rbac`), `fix/<mo-ta>`. Chi tiết: `docs/GIT-WORKFLOW.md`.
- Không để việc dở chưa push khi đổi máy (commit `wip:` lên nhánh feature). `.env` và DB local không đồng bộ qua Git.

## 11. Lệnh thường dùng

```
pnpm install --frozen-lockfile   # cài đúng lockfile
pnpm dev                         # http://localhost:4321
pnpm lint && pnpm typecheck && pnpm test && pnpm build   # cổng chất lượng cuối phase
pnpm format                      # Prettier (code); docs/ và content/ không bị format
```

Ghi chú môi trường: máy dev Windows có Node 24 (VPS dùng 22) — không dùng API chỉ có ở Node 24. `pnpm` chạy qua corepack
(`corepack pnpm ...` nếu chưa bật `corepack enable`). Không build trên VPS; native deps (`better-sqlite3`, argon2) cài
`--prod` NGAY TRÊN VPS, không rsync `node_modules` từ Windows.
