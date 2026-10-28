# Talented Engineer Management

Hệ thống quản lý chương trình Kỹ sư Tài năng gồm:

- `frontend/`: ứng dụng Next.js, mặc định chạy tại `http://localhost:4000`.
- `backend/`: API NestJS, mặc định chạy tại `http://localhost:3000`.

## Thiết lập sau khi clone

### 1. Chuẩn bị môi trường

Cài Node.js bản LTS và `pnpm`. Nếu máy chưa có `pnpm`, có thể kích hoạt qua Corepack:

```bash
corepack enable
corepack prepare pnpm@latest --activate
```

### 2. Cài dependencies

Hai ứng dụng có lockfile riêng, vì vậy cài dependencies trong từng thư mục:

```bash
cd backend
pnpm install --frozen-lockfile

cd ../frontend
pnpm install --frozen-lockfile
```

### 3. Tạo cấu hình môi trường

Tạo các file `.env` từ file mẫu:

```bash
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

Trên macOS hoặc Linux, dùng `cp backend/.env.example backend/.env` và `cp frontend/.env.example frontend/.env`.

Trong `backend/.env`, cấu hình tối thiểu:

- `MONGODB_URI` và `MONGODB_DATABASE` cho MongoDB.
- `JWT_ACCESS_SECRET` và `JWT_REFRESH_SECRET` bằng hai giá trị ngẫu nhiên, khác nhau, dài tối thiểu 32 ký tự.

MongoDB phải chạy và truy cập được theo `MONGODB_URI` trước khi khởi động backend. Không commit các file `.env` hoặc khóa bí mật.

### 4. Khởi động ứng dụng

Mở hai terminal riêng:

```bash
# Terminal 1
cd backend
pnpm start:dev
```

```bash
# Terminal 2
cd frontend
pnpm dev
```

Sau đó truy cập frontend tại `http://localhost:4000`. Frontend mặc định gọi backend tại `http://localhost:3000`; thay đổi `BACKEND_URL` trong `frontend/.env` nếu cần.

## Bản đồ dự án

Agent nên bắt đầu từ [`.agents/PROJECT_MAP.md`](.agents/PROJECT_MAP.md) để nắm mục đích, ranh giới nghiệp vụ và các điểm vào của luồng chính. Bản đồ dẫn tới mã nguồn hiện hành; hãy kiểm tra quy tắc chi tiết trong code và các `AGENTS.md` áp dụng cho thư mục đang sửa.

