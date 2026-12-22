# DEPLOY — VPS CHEAP 1 (1 vCPU / 1GB RAM / 20GB NVMe, không backup/snapshot)

> Các bước trên VPS và file Nginx **chưa được chạy thử trên máy chủ thật**. Làm lần đầu thì kiểm từng bước.

Nguyên tắc: **không build trên VPS**. Build ở laptop/PC, `scripts/deploy.sh` rsync sang, VPS chỉ cài
dependency production. Không rsync `node_modules` từ Windows.

```
/srv/locuyen/
  current -> releases/<timestamp>
  releases/            3 bản mới nhất
  shared/{.env,data,uploads,backups}
```

## 1. Chuẩn bị VPS (Ubuntu 24.04, chạy bằng root, một lần)

```bash
# Swap 2GB (bắt buộc với 1GB RAM)
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
echo 'vm.swappiness=10' > /etc/sysctl.d/99-swap.conf && sysctl --system

apt update && apt upgrade -y
apt install -y nginx rsync curl ufw certbot python3-certbot-nginx age
curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt install -y nodejs   # Node >= 22.12
corepack enable && npm install -g pm2

adduser --disabled-password --gecos '' deploy
install -d -o deploy -g deploy /srv/locuyen
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
# dán khóa công khai SSH của máy dev vào /home/deploy/.ssh/authorized_keys (quyền 600, chủ deploy)

ufw allow OpenSSH && ufw allow 'Nginx Full' && ufw enable
pm2 startup systemd -u deploy --hp /home/deploy   # chạy lệnh mà pm2 in ra
```

Nên tắt đăng nhập SSH bằng mật khẩu (`PasswordAuthentication no`) sau khi khóa đã vào được.

## 2. File môi trường trên VPS

`/srv/locuyen/shared/.env` (chủ `deploy`, `chmod 600`). Đường dẫn phải là tuyệt đối:

```ini
NODE_ENV=production
HOST=127.0.0.1
PORT=4321
SITE_URL=https://ten-mien.vn
DATABASE_PATH=/srv/locuyen/shared/data/app.db
UPLOAD_DIR=/srv/locuyen/shared/uploads
SESSION_SECRET=<chuỗi ngẫu nhiên ≥ 32 ký tự>
FORUM_PREMODERATION=true
SITE_NOINDEX=true
# Chỉ điền nếu muốn gửi email đặt lại mật khẩu:
SMTP_URL=
MAIL_FROM=
```

Tạo `SESSION_SECRET`: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`.
Ứng dụng từ chối chạy ở production nếu biến này thiếu hoặc còn là giá trị mẫu.
`SITE_URL` bắt đầu bằng `https://` thì cookie mới có cờ `Secure`. Trước khi có chứng chỉ, đăng nhập qua HTTP
sẽ không giữ được phiên — làm bước 4 rồi mới thử đăng nhập.

## 3. DNS tên miền mua ở P.A Việt Nam (pavietnam.vn)

Chọn một cách:

- **A — DNS của P.A:** trang quản lý tên miền → Quản lý DNS → bản ghi `A`: `@` → IP VPS, `www` → IP VPS.
- **B — Cloudflare:** thêm domain vào Cloudflare, đổi nameserver ở P.A sang 2 nameserver Cloudflare cấp, tạo 2 bản
  ghi `A` như trên. Để "DNS only" khi xin chứng chỉ lần đầu; SSL mode `Full (strict)`.

Nếu bật proxy (đám mây cam) của Cloudflare, **bắt buộc** thêm vào khối `server` của Nginx, nếu không mọi khách sẽ
chung một IP và rate limit chặn nhầm tất cả:

```nginx
# Lấy danh sách đầy đủ, mới nhất tại https://www.cloudflare.com/ips/
set_real_ip_from 173.245.48.0/20;
# ... các dải còn lại ...
real_ip_header CF-Connecting-IP;
```

Kiểm tra: `nslookup ten-mien.vn` trả về đúng IP (hoặc IP Cloudflare).

## 4. Nginx + TLS

Sau lần deploy đầu (file nằm ở `/srv/locuyen/current/deploy/nginx.conf`), chạy bằng root:

```bash
cp /srv/locuyen/current/deploy/nginx.conf /etc/nginx/sites-available/locuyen
sed -i 's/example\.vn/ten-mien.vn/g' /etc/nginx/sites-available/locuyen
ln -s /etc/nginx/sites-available/locuyen /etc/nginx/sites-enabled/ && rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
certbot --nginx -d ten-mien.vn -d www.ten-mien.vn
```

Ứng dụng tự gửi CSP và các header bảo mật; Nginx thêm HSTS.

## 5. Deploy (từ laptop/PC, mỗi lần)

Cần `rsync` và `ssh`. Trên Windows chạy trong **WSL** (Git Bash không có rsync); trong WSL cài Node 22 và chạy
`pnpm install` riêng, không dùng chung `node_modules` với Windows (clone repo vào thư mục của WSL).

```bash
DEPLOY_HOST=deploy@<IP> scripts/deploy.sh
```

Script chạy lint/typecheck/test/build, rsync `package.json`, `pnpm-lock.yaml`, **`pnpm-workspace.yaml`**,
`ecosystem.config.cjs`, `dist/`, `drizzle/`, `scripts/`, `content/`, `deploy/`, rồi trên VPS: cài `--prod`,
sao lưu DB, migrate, seed nội dung gốc, đổi symlink `current`, reload PM2, giữ 3 release.

> `pnpm-workspace.yaml` BẮT BUỘC phải đi cùng: nó cho phép `better-sqlite3` chạy script cài đặt. Thiếu file này
> `pnpm install` báo `ERR_PNPM_IGNORED_BUILDS` hoặc ứng dụng không mở được database.

Ảnh tham khảo chưa có bản quyền (`dist/client/media/ref/`) mặc định **không** được đẩy lên. Chỉ khi cần xem thử
riêng tư: `INCLUDE_REF_MEDIA=1`.

## 6. Tạo tài khoản quản trị đầu tiên

Thêm tạm vào `shared/.env`: `ADMIN_EMAIL=...` và `ADMIN_PASSWORD=...` (≥ 12 ký tự), rồi:

```bash
cd /srv/locuyen/current && node scripts/seed-admin.mjs
```

Xong thì **xóa `ADMIN_PASSWORD` khỏi `.env`**. Quên mật khẩu admin: đặt lại hai biến và chạy
`node scripts/seed-admin.mjs --reset-password`.

Muốn có dữ liệu trình diễn: `node scripts/db-seed.mjs --sample` (không tạo tài khoản thử ở production).
Gỡ sạch: `node scripts/db-seed.mjs --remove-sample`.

## 7. Vận hành

- Log: `pm2 logs locuyen`; RAM: `pm2 monit`, `free -m`; đĩa: `df -h`.
- Giữ log gọn: `pm2 install pm2-logrotate`.
- Rollback code: `ln -sfn /srv/locuyen/releases/<cũ> /srv/locuyen/current && pm2 reload locuyen`.
  Rollback **không** hoàn tác migration; nếu cần, khôi phục bản `pre-deploy-*.db` trong `shared/backups`.
- Cài cron sao lưu theo `docs/BACKUP.md` ngay ngày đầu.

## 8. Trước khi mở công khai (`SITE_NOINDEX=false`)

- [ ] Nhà chùa xác nhận **địa chỉ pháp lý** (một số danh bạ ghi phường/số nhà khác).
- [ ] Thay ảnh chùa và món ăn mẫu bằng ảnh chính chủ (manifest có `requires_license_review: true`).
      Khi công khai, ảnh tham khảo chưa license tự thay bằng hình vẽ.
- [ ] `node scripts/db-seed.mjs --remove-sample`, nhập nội dung thật; hiệu đính kinh và ngày lễ.
- [ ] Ni Trưởng duyệt lời chào, trang Thông tin và chính sách dữ liệu cá nhân.
- [ ] Diễn tập khôi phục từ một bản backup.
- [ ] Đổi `SITE_NOINDEX=false`, `pm2 reload locuyen`.
