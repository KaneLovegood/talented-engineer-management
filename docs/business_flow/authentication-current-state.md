# Hiện trạng xác thực

Hệ thống xác thực hiện dùng MongoDB với hai collection phục vụ riêng cho thử nghiệm đăng nhập:

- `users`: tài khoản, bcrypt password hash, vai trò và trạng thái tài khoản.
- `auth_sessions`: session ID, hash refresh token và thời điểm hết hạn. MongoDB TTL index tự dọn session hết hạn.

Khi `AUTH_SEED_DEMO_USERS=true`, backend tạo idempotent bốn tài khoản demo `admin.demo`, `faculty.demo`, `major.demo`, `student.demo`; mật khẩu chung là `Demo@123`. Giá trị này mặc định bật ngoài production và tắt ở production.

Luồng đăng nhập dùng code/email cùng password. Thành công sẽ tạo access token và refresh token trong cookie `httpOnly`. Refresh token được xoay vòng: token cũ không thể dùng lại; nếu phát hiện tái sử dụng, backend thu hồi toàn bộ session. Logout cũng xóa session trong MongoDB, nên access token của session đó bị vô hiệu ngay lần gọi API tiếp theo.

`AccessTokenGuard` vẫn là global guard. Frontend giữ nguyên contract `{ user }` và Next.js rewrite `/api/*` sang backend.

Các việc chưa thuộc phạm vi hiện tại: RBAC thực thi ở backend, đăng ký công khai, reset mật khẩu và CSRF protection.
