# Test media

- `test-manifest.json` — nguồn, tác giả, license của từng ảnh. Trang `/thong-tin#nguon-anh` đọc file này.
- `test/` — ảnh tải bằng `node scripts/fetch-media.mjs` (ảnh minh họa, KHÔNG phải ảnh chùa Lộc Uyển).
- `fallback/` — SVG tự vẽ, dùng khi ảnh thiếu hoặc lỗi.

Thay bằng ảnh thật của chùa trước khi bỏ `noindex`.
