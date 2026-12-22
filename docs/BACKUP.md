# BACKUP — thủ công (VPS không có backup/snapshot)

> Chưa viết. Quy trình đầy đủ (`backup.sh`, `pull-backup.sh`, `restore.sh`, lịch, kiểm tra toàn vẹn) được thực hiện ở
> **phase P12**.

Nguyên tắc đã chốt:

- `backup.sh` chạy trên VPS (cron 02:00 hằng ngày): `sqlite3 app.db ".backup ..."` + `tar.gz` uploads + `.env` (mã hóa bằng age/gpg nếu có); giữ 7 ngày.
- `pull-backup.sh` chạy trên laptop/PC, ít nhất 1 lần/tuần.
- Luôn kiểm tra bản backup: `sqlite3 backup.db "PRAGMA integrity_check"`.
