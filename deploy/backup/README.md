# Sao lưu và khôi phục dữ liệu KSTN

Thư mục này chứa toàn bộ cơ chế backup cho production (`deploy/docker-compose.prod.yml`):

| File | Vai trò |
| --- | --- |
| `Dockerfile` | Image `…-backup`: `mongodump`/`mongorestore` (MongoDB Database Tools 8.0), `rclone` (S3/MinIO), `rsync` |
| `bin/kstn-backup` | CLI: `scheduler`, `run`, `list`, `verify`, `restore`, `status`, `health` |
| `lib/*.sh` | Cấu hình/khóa/manifest (`common`), từng thành phần dữ liệu (`components`), tạo backup và retention (`commands`), khôi phục (`restore`), lịch chạy (`scheduler`) |
| `restore.sh` | Script chạy trên VPS: dừng app, khôi phục, bật lại slot đang active |

## 1. Thiết kế

### Dữ liệu được bảo vệ

| Thành phần | Nguồn | Cách sao lưu | Ghi chú |
| --- | --- | --- | --- |
| MongoDB | database `MONGODB_DATABASE` qua `MONGODB_URI` | `mongodump --archive --gzip` (1 file) | Dữ liệu nghiệp vụ chính |
| MinIO | bucket `MINIO_BUCKET` (file minh chứng) | `rclone sync` vào staging, rồi snapshot bằng `rsync --link-dest` | File không đổi được hard-link, không tốn thêm dung lượng |
| Uploads | volume `kstn_uploads` (lưu trữ local cũ) | `rsync --link-dest` | Mount read-only vào container backup |
| Deploy env | `/opt/kstn/.env` | Copy, quyền `0600` | Chứa JWT/`AI_SECRET_ENCRYPTION_KEY`; thiếu nó dữ liệu mã hóa trong DB không đọc được. Không tự khôi phục |

Không sao lưu Redis: chỉ chứa cache, OTP, rate limit và hàng đợi job ngắn hạn, có thể tái tạo.

### Kiến trúc

```mermaid
flowchart LR
  subgraph VPS["VPS - docker compose (kstn-network)"]
    M[(mongodb)]
    S[(minio)]
    U[(kstn_uploads)]
    B["kstn-backup (scheduler)"]
    R["backup-restore (profile restore, chạy 1 lần)"]
    V[("kstn_backups hoặc BACKUP_VOLUME")]
  end
  CI["GitHub Actions deploy"] -- "exec: run pre-deploy" --> B
  B -- mongodump --> M
  B -- "rclone sync" --> S
  U -- "read-only" --> B
  B --> V
  V --> R
  R -- "mongorestore / rclone copy / rsync" --> M & S & U
```

### Loại backup và lịch

| Loại | Khi nào | Phạm vi | Giữ lại (mặc định) |
| --- | --- | --- | --- |
| `scheduled` | Mỗi `BACKUP_INTERVAL_DAYS` = **30 ngày**, trong giờ `BACKUP_HOUR` = 02:00 (`Asia/Ho_Chi_Minh`) | full | `BACKUP_SCHEDULED_KEEP=0` (**giữ vĩnh viễn**) |
| `pre-deploy` | Mỗi lần CI deploy, trước khi chạy code mới | MongoDB (`BACKUP_PRE_DEPLOY_SCOPE`) | 10 bản gần nhất |
| `manual` | Chạy tay | full | Vĩnh viễn |
| `pre-restore` | Tự động trước mỗi lần restore dữ liệu live | Thành phần sắp bị ghi đè | Vĩnh viễn |

- Lịch tính theo ngày lịch: backup chạy khi đã qua ≥ 30 ngày kể từ lần `scheduled` thành công gần nhất và đồng hồ đang ở giờ `BACKUP_HOUR`. Trạng thái nằm trên volume backup (`.state/`), nên container restart hoặc VPS tắt đúng giờ chạy thì backup sẽ chạy vào `BACKUP_HOUR` kế tiếp.
- Lần đầu triển khai: bản `scheduled` đầu tiên chạy vào 02:00 kế tiếp; trước đó mỗi lần deploy đã có bản `pre-deploy`. Có thể chạy ngay `kstn-backup run manual`.
- Thất bại: thử lại 1 lần/ngày vào `BACKUP_HOUR`; container chuyển sang `unhealthy` (`docker ps`) khi lần `scheduled` gần nhất lỗi hoặc trễ quá 1 ngày.
- `pre-deploy` lỗi thì **deploy dừng lại** trước khi đụng tới slot đang chạy (`BACKUP_PRE_DEPLOY_REQUIRED=false` để chỉ cảnh báo).

### Tính toàn vẹn

- Mỗi snapshot được ghi vào `<tên>.partial`, chỉ đổi tên thành tên chính thức khi mọi bước thành công; bản dở dang được xóa ở lần chạy sau.
- `manifest.txt` ghi loại, thời điểm, database, bucket, số file, phiên bản `mongodump`, `status=complete`.
- `checksums.sha256` chứa SHA-256 của mọi file; `verify` và `restore` kiểm tra lại trước khi dùng.
- Một khóa `flock` trên volume tuần tự hóa backup/restore giữa container `backup` và `backup-restore`.
- Kiểm tra dung lượng trống tối thiểu (`BACKUP_MIN_FREE_MB`) trước khi tạo backup; các lệnh nặng chạy với `nice`.

### Cấu trúc volume

```text
/backups
├── scheduled/20261206-020000/
│   ├── manifest.txt
│   ├── checksums.sha256
│   ├── mongo.archive.gz
│   ├── minio/kstn-achievements/...
│   ├── uploads/...
│   └── deploy.env
├── pre-deploy/20261207-101500_3f9c2ab1d4e5/
├── manual/  pre-restore/
├── .staging/minio/<bucket>/   # bản mirror tăng dần, không phải snapshot
├── .state/                    # kết quả gần nhất, ngày backup thành công
└── .lock
```

> [!WARNING]
> Backup đang nằm cùng VPS với dữ liệu gốc: bảo vệ được trước lỗi thao tác, migrate hỏng, xóa nhầm, nhưng **không** bảo vệ khi mất cả VPS/ổ đĩa. Nên đặt `BACKUP_VOLUME` lên ổ riêng và bổ sung bản sao offsite (mục 5).

### Khôi phục

- Kiểm tra checksum → lấy khóa → tạo bản `pre-restore` của dữ liệu hiện tại → khôi phục.
- MongoDB: `mongorestore --drop` từng collection có trong snapshot (collection tạo sau thời điểm backup được giữ nguyên). `--target-db` khôi phục sang database khác để đối chiếu mà không đụng dữ liệu live.
- MinIO/uploads: chép đè file từ snapshot, **không xóa** file mới hơn (file thừa vô hại; xóa thì không đảo ngược được).
- `restore.sh` dừng cả hai slot backend/frontend trong lúc khôi phục live để không có ghi xen vào, xả cache Redis (`FLUSHDB`) sau khi khôi phục MongoDB, sau đó bật lại slot đang active và reload proxy.

## 2. Cấu hình

Biến trong `/opt/kstn/.env` (mẫu ở `deploy/.env.production.example`):

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `BACKUP_INTERVAL_DAYS` | `30` | Chu kỳ backup định kỳ (ngày) |
| `BACKUP_HOUR` | `2` | Giờ bắt đầu (0–23) theo `BACKUP_TZ` |
| `BACKUP_TZ` | `Asia/Ho_Chi_Minh` | Múi giờ container |
| `BACKUP_SCHEDULED_KEEP` / `BACKUP_MANUAL_KEEP` / `BACKUP_PRE_RESTORE_KEEP` | `0` | Số bản giữ lại, `0` = vĩnh viễn |
| `BACKUP_PRE_DEPLOY_KEEP` | `10` | Số bản pre-deploy giữ lại |
| `BACKUP_PRE_DEPLOY_REQUIRED` | `true` | Chặn deploy khi backup trước deploy lỗi |
| `BACKUP_PRE_DEPLOY_SCOPE` | `mongo` | `mongo` hoặc `full` |
| `BACKUP_MIN_FREE_MB` | `2048` | Dung lượng trống tối thiểu |
| `BACKUP_VOLUME` | `kstn_backups` | Named volume hoặc đường dẫn host (ví dụ `/srv/kstn-backups`) |
| `BACKUP_MONGODB_URI` | `MONGODB_URI` | URI riêng cho backup nếu cần |
| `BACKUP_MINIO_ENABLED` | `true` | Tắt sao lưu MinIO |

Image `ghcr.io/<owner>/<name>-backup:<sha>` được CI build cùng backend/frontend và dùng chung `IMAGE_TAG`.

## 3. Vận hành hằng ngày

Chạy trên VPS trong `/opt/kstn`:

```bash
docker exec kstn-backup kstn-backup status            # lịch, kết quả gần nhất, dung lượng
docker exec kstn-backup kstn-backup list              # danh sách snapshot
docker exec kstn-backup kstn-backup run manual truoc-chot-diem   # backup full ngay
docker exec kstn-backup kstn-backup verify scheduled/latest
docker compose -f docker-compose.prod.yml logs --tail 100 backup
```

Sao file backup ra ngoài (ví dụ về máy quản trị):

```bash
# named volume mặc định nằm tại /var/lib/docker/volumes/kstn_kstn_backups/_data
sudo tar -C /var/lib/docker/volumes/kstn_kstn_backups/_data -cf - scheduled/20261206-020000 \
  | ssh admin@may-quan-tri 'cat > kstn-20261206.tar'
```

## 4. Runbook khôi phục

1. Chọn snapshot: `docker exec kstn-backup kstn-backup list`.
2. (Khuyến nghị) Đối chiếu trước, không ảnh hưởng hệ thống:
   ```bash
   ./backup/restore.sh scheduled/20261206-020000 --target-db kstn_inspect
   # xem dữ liệu bằng mongosh trong container mongodb, xong thì drop kstn_inspect
   ```
3. Khôi phục live (có downtime, phải gõ lại tên snapshot để xác nhận):
   ```bash
   ./backup/restore.sh scheduled/20261206-020000            # mọi thành phần trong snapshot
   ./backup/restore.sh pre-deploy/latest --mongo             # rollback DB sau deploy lỗi
   ./backup/restore.sh manual/20261210-090000_x --minio      # chỉ file minh chứng
   ```
4. Nếu khôi phục sang VPS mới: lấy `deploy.env` trong snapshot làm `/opt/kstn/.env` (giữ nguyên `JWT_*`, `AI_SECRET_ENCRYPTION_KEY`), khởi động stack, rồi chạy bước 3.
5. Kiểm tra `/api/health` và đăng nhập. Nếu kết quả sai, khôi phục lại từ bản `pre-restore/…` vừa được tạo tự động.

Rollback DB sau deploy cần kết hợp với rollback image (deploy lại commit cũ), vì code mới có thể đã đổi schema.

## 5. Mở rộng sau này

- **Offsite**: đồng bộ thư mục `scheduled/` lên S3-compatible (Cloudflare R2, Backblaze B2) hoặc Google Drive bằng `rclone`, bổ sung bước `upload` sau `write_checksums` trong `run_backup`; nên mã hóa (rclone crypt) vì snapshot chứa `deploy.env`.
- **Point-in-time**: dump toàn instance với `--oplog` nếu cần RPO nhỏ hơn chu kỳ backup.
- **Cảnh báo**: gửi email/Telegram khi `health` trả về lỗi.
