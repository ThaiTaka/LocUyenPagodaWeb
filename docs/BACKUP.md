# BACKUP — VPS không có backup/snapshot

Mất VPS = mất dữ liệu, trừ bản sao nằm **ngoài** VPS. Bản lưu trên chính VPS chỉ chống lỗi thao tác.

## Trên VPS (hằng ngày)

`crontab -e` của user `deploy`:

```cron
0 2 * * * APP_DIR=/srv/locuyen bash /srv/locuyen/current/scripts/backup.sh >> /srv/locuyen/shared/backups/backup.log 2>&1
```

`backup.sh` chép DB bằng online backup API của SQLite (an toàn khi web đang chạy), chạy `integrity_check`,
đóng gói cùng `uploads/`, giữ 7 ngày.

Tùy chọn (đặt trước lệnh trong cron):

- `BACKUP_AGE_RECIPIENT=age1...` — mã hóa bằng `age`; **chỉ khi mã hóa mới kèm `.env`**.
  Tạo khóa trên máy cá nhân: `age-keygen -o locuyen-backup.key`, giữ file khóa thật kỹ, không để trên VPS.
- `BACKUP_PUSH_TARGET=user@may-khac:/duong-dan` — tự rsync bản mới ra ngoài.

## Kéo về laptop/PC (ít nhất 1 lần/tuần, và trước mỗi lần nâng cấp lớn)

```bash
DEPLOY_HOST=deploy@<IP> scripts/pull-backup.sh ./backups
```

Thư mục `backups/` đã nằm trong `.gitignore`. File chứa dữ liệu cá nhân của người đăng ký: không gửi qua chat,
không đưa lên nơi công khai.

## Khôi phục

```bash
# Diễn tập trên máy cá nhân
scripts/restore.sh backups/locuyen-....tar.gz /tmp/thu-khoi-phuc

# Khôi phục thật trên VPS
pm2 stop locuyen
bash /srv/locuyen/current/scripts/restore.sh <file> /srv/locuyen/shared
pm2 start locuyen
```

`restore.sh` giữ lại DB cũ dưới tên `app.db.before-restore-*`. Bản mã hóa cần `BACKUP_AGE_IDENTITY=<file khóa>`.
