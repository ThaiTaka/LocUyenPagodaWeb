# TESTING — Checklist kiểm thử

Unit/RBAC: Vitest (`pnpm test`). E2E: Playwright (chỉ chạy trên máy dev, KHÔNG cài lên VPS) — viết ở P12.
Đánh dấu `[x]` khi đã kiểm và ghi ngày + phase vào `docs/PROGRESS.md`.

Tự động: `pnpm test` (auth, RBAC 5 vai trò, duyệt bài, diễn đàn, form, CSV, CSRF, XSS, seed, route) và
`pnpm build && pnpm smoke` (chạy server thật trên DB tạm). `[x]` = đã được hai lệnh này kiểm; còn lại kiểm tay.
Chưa có e2e Playwright.

## Auth (P04)

- [x] Đăng ký, đăng nhập thành công.
- [x] Đăng nhập sai 5 lần/15 phút/IP bị chặn.
- [x] Đăng xuất hủy session phía server.
- [ ] Cookie `Secure` + `httpOnly` ở production.
- [x] POST thiếu CSRF token → 403.

## RBAC (P05)

- [x] Với mỗi vai trò, gọi trực tiếp API/route bị cấm → 403 (không chỉ ẩn nút).
- [x] Editor không publish được; member không vào `/quan-tri`.
- [x] Chỉ admin đổi role/logo; audit log ghi đủ.

## Duyệt bài & diễn đàn (P06, P10)

- [x] Bài editor → pending → manager duyệt → hiện công khai; từ chối có lý do.
- [x] Topic/comment của member ẩn đến khi duyệt; tác giả thấy "đang chờ duyệt".
- [x] 3 báo cáo → tự ẩn tạm.
- [x] XSS payload trong bài/bình luận bị vô hiệu.

## Form (P09)

- [x] Đăng ký khóa tu vượt sức chứa bị chặn.
- [x] Thiếu consent bị chặn; honeypot chặn bot.
- [ ] CSV mở đúng tiếng Việt trong Excel (UTF-8 BOM).

## Quán chay (P08)

- [x] Sửa thực đơn/giờ → trang cập nhật.
- [x] "Đang mở/Đã đóng" đúng giờ Asia/Ho_Chi_Minh.

## Responsive & a11y (P02 trở đi)

- [ ] 360px, 390px, 768px, 1024px, 1440px.
- [ ] Menu mobile, điều hướng bàn phím, focus rõ, alt ảnh.
- [x] `node scripts/check-contrast.mjs` pass.

## Motion (P03)

- [ ] `prefers-reduced-motion` tắt parallax/hạt/reveal.
- [ ] Cuộn mượt ~60fps trên laptop tầm trung.
- [ ] Hạt dừng khi tab ẩn.

## Audio (P03)

- [ ] Tự phát khi trình duyệt cho phép; bị chặn thì phát ở lần chạm/bấm phím đầu tiên; đã tắt thì giữ tắt.
- [ ] Bật/tắt, đổi volume, đổi track.
- [ ] Thiếu file → synth fallback chạy.
- [ ] Điều hướng trang không gây phát lại bất ngờ.

## Ảnh (P11)

- [ ] Link chết → fallback SVG.
- [ ] Attribution hiển thị ở `/thong-tin#nguon-anh`.

## Hiệu năng & RAM trên VPS (P12)

- [ ] `pm2 monit`: idle < 180MB.
- [ ] `autocannon -c 20 -d 30` vào `/` và `/dien-dan` (chạy từ máy ngoài): không OOM, p95 < 500ms; `free -m` còn trống.
- [ ] Lighthouse mobile: Performance / Accessibility / SEO ≥ 90.

## Backup (P12)

- [ ] Chạy `backup.sh` → `pull-backup.sh` về máy → `restore.sh` ở local thành công.
- [ ] `sqlite3 backup.db "PRAGMA integrity_check"` trả về `ok`.
