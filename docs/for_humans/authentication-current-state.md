# Hiện trạng xác thực

Hệ thống xác thực hiện dùng MongoDB với hai collection phục vụ riêng cho thử nghiệm đăng nhập:

- `users`: tài khoản, bcrypt password hash, vai trò và trạng thái tài khoản.
- `auth_sessions`: session ID, hash refresh token và thời điểm hết hạn. MongoDB TTL index tự dọn session hết hạn.

Khi `AUTH_SEED_DEMO_USERS=true`, backend tạo idempotent bốn tài khoản demo `admin.demo`, `faculty.demo`, `major.demo`, `student.demo`; mật khẩu chung là `Demo@123`. Giá trị này mặc định bật ngoài production và tắt ở production.

Luồng đăng nhập dùng code/email cùng password. Thành công sẽ tạo access token và refresh token trong cookie `httpOnly`. Refresh token được xoay vòng: token cũ không thể dùng lại; nếu phát hiện tái sử dụng ngoài cửa sổ ngắn dành cho các request refresh đồng thời, backend thu hồi toàn bộ session. Các tab cùng origin dùng Web Locks (và lease dự phòng) để chỉ một tab rotate token; backend vẫn có cửa sổ grace 15 giây để race không làm xóa nhầm session. Logout cũng xóa session trong MongoDB, nên access token của session đó bị vô hiệu ngay lần gọi API tiếp theo.

`AccessTokenGuard` vẫn là global guard. Frontend giữ nguyên contract `{ user }`, dùng `user.roleCodes` để ẩn/hiện navigation và action, còn `proxy.ts` đọc access-token claim để bảo vệ page route ở mức optimistic. Next.js rewrite `/api/*` sang backend; backend vẫn là nguồn quyết định 401/403. Cookie access được giữ đến hết tuổi refresh session để một JWT access đã hết hạn vẫn cho phép dashboard khởi tạo và thực hiện refresh; bản thân JWT vẫn hết hạn sau thời gian access TTL.

Các việc chưa thuộc phạm vi hiện tại: đăng ký công khai, reset mật khẩu và CSRF protection. RBAC hiện được thực thi bằng `RolesGuard` ở backend; kiểm tra ở proxy/UI chỉ phục vụ điều hướng và trải nghiệm người dùng.
