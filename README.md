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

### 2. Clone repository

Nguồn tham khảo `awesome-nestjs` đã được lưu như các file thông thường trong
`.agents/skills/nestjs-resource-advisor/references/`. Không cần khởi tạo Git
submodule khi clone repository.
### 3. Cài dependencies

Hai ứng dụng có lockfile riêng, vì vậy cài dependencies trong từng thư mục:

```bash
cd backend
pnpm install --frozen-lockfile

cd ../frontend
pnpm install --frozen-lockfile
```

### 4. Tạo cấu hình môi trường

Tạo các file `.env` từ file mẫu:

```bash
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

Trên macOS hoặc Linux, dùng `cp backend/.env.example backend/.env` và `cp frontend/.env.example frontend/.env`.

Trong `backend/.env`, cấu hình tối thiểu:

- `MONGODB_URI` và `MONGODB_DATABASE` cho MongoDB.
- `JWT_ACCESS_SECRET` và `JWT_REFRESH_SECRET` bằng hai giá trị ngẫu nhiên, khác nhau, dài tối thiểu 32 ký tự.
- Các biến Supabase phù hợp với môi trường của bạn, đặc biệt `SUPABASE_SECRET_KEY` khi cần seed dữ liệu Supabase.

MongoDB phải chạy và truy cập được theo `MONGODB_URI` trước khi khởi động backend. Không commit các file `.env` hoặc khóa bí mật.

### 5. Khởi động ứng dụng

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

## Seed dữ liệu tùy chọn

Chỉ seed khi bạn cần dữ liệu phát triển. Các lệnh này ghi dữ liệu vào database đang cấu hình:

```bash
cd backend
pnpm seed:demo-users
pnpm seed:kstn-demo
```

`seed:kstn-demo` cần MongoDB và cấu hình Supabase hợp lệ. Đọc kỹ `backend/.env.example` trước khi chạy.

## Làm việc với NestJS reference

`awesome-nestjs` được lưu tại `.agents/skills/nestjs-resource-advisor/references/awesome-nestjs.md` để agents tra cứu thư viện, integration, ví dụ và các giải pháp đã có khi làm việc với NestJS. Khi chọn một dependency hoặc integration mới, agents chỉ nên tìm phần liên quan trong reference; không sử dụng nguồn này như boilerplate hoặc thay thế kiến trúc hiện tại của hệ thống. Có thể cập nhật snapshot bằng `node .agents/skills/nestjs-resource-advisor/scripts/update-reference.mjs`, sau đó review và commit cả reference lẫn metadata.