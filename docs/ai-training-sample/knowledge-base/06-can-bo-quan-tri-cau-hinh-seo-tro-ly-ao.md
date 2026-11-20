# Quản trị hệ thống, Phân quyền, Cấu hình chung, SEO và Cấu hình Trợ lý ảo

## 1. Quản trị Tài khoản và Phân quyền Vai trò

### Quản lý Tài khoản người dùng

- Truy cập menu **QUẢN TRỊ HỆ THỐNG → Tài khoản**.
- Quản trị viên (và Quản trị Khoa trong phạm vi Khoa của mình) có thể:
  - Tìm kiếm, lọc danh sách người dùng theo vai trò, khoa, trạng thái hoạt động.
  - Tạo mới tài khoản giảng viên/cán bộ, chỉnh sửa thông tin, gán vai trò và **phạm vi đơn vị** (Khoa, Ngành hoặc Chương trình KSTN cụ thể).
  - Tạm khóa hoặc mở khóa tài khoản khi cần.

### Cấu hình vai trò & Ma trận quyền hạn

- Truy cập menu **QUẢN TRỊ HỆ THỐNG → Cấu hình vai trò**.
- Cho phép xem và điều chỉnh ma trận quyền truy cập chi tiết (Xem, Tạo, Cập nhật, Xóa, Duyệt...) cho từng vai trò hệ thống trên từng phân hệ nghiệp vụ.
- _Lưu ý:_ Trợ lý ảo không có chức năng cấp hay sửa quyền; mọi thay đổi phân quyền phải được Quản trị viên thực hiện trực tiếp tại màn hình này.

---

## 2. Cấu hình Thông tin hệ thống (4 Tab cấu hình)

Truy cập menu **CẤU HÌNH HỆ THỐNG → Thông tin hệ thống**, hệ thống chia thành **4 tab** rõ ràng (sau khi chỉnh sửa cần bấm **Lưu thay đổi**):

### Tab 1: Đơn vị & Nhận diện

- Thiết lập tên đầy đủ hệ thống, tên viết tắt, tên Trường, tên Khoa/Bộ phận KSTN, mô tả ngắn, dòng bản quyền.
- Tải lên **Logo hệ thống** và **Biểu tượng Favicon** (hỗ trợ PNG, SVG, WEBP, JPG, ICO).
- Cập nhật thông tin liên hệ chính thức: **Email liên hệ**, **Số điện thoại**, **Địa chỉ**, cùng các đường dẫn hỗ trợ tuyển sinh (**Nhóm Zalo tuyển sinh**, **Fanpage Facebook**, **Link cẩm nang tuyển sinh**).

### Tab 2: Quy định & Vận hành

- Cấu hình **Dung lượng tệp minh chứng tối đa (MB)** (mặc định 10 MB) và **Định dạng tệp được phép tải lên** (mặc định `pdf,png,jpg,jpeg`).
- Bật/tắt **Biểu ngữ thông báo toàn hệ thống** để hiển thị thông báo khẩn hoặc lịch tuyển sinh quan trọng trên giao diện người dùng.
- Bật/tắt **Chế độ bảo trì** khi cần bảo trì kỹ thuật hệ thống.

### Tab 3: Máy chủ Email (SMTP)

- Cấu hình thông số kết nối máy chủ gửi email tự động: **SMTP Host**, **Port** (mặc định 587 hoặc 465), **Bảo mật SSL/TLS**, **Tài khoản đăng nhập**, **Mật khẩu SMTP**, **Email người gửi** và **Tên người gửi**.
- Hỗ trợ nút **Kiểm tra kết nối / Gửi email thử nghiệm** để xác minh máy chủ gửi thư hoạt động ổn định trước khi lưu (phục vụ gửi mã OTP đăng ký, quên mật khẩu và thông báo xét duyệt).
- Vì lý do bảo mật, mật khẩu SMTP đã lưu không hiển thị lại dạng văn bản rõ; nếu để trống ô mật khẩu khi lưu các trường khác, hệ thống sẽ giữ nguyên mật khẩu cũ.

### Tab 4: Tài liệu hướng dẫn

- Soạn thảo và cập nhật nội dung cẩm nang sử dụng bằng **Markdown** tách riêng cho 2 nhóm:
  1. **Cẩm nang dành cho Sinh viên**
  2. **Cẩm nang dành cho Cán bộ & Giảng viên**
- Nội dung lưu tại tab này sẽ hiển thị ngay trong cửa sổ **Hướng dẫn (?)** trên thanh tiêu đề và đồng thời được **Trợ lý ảo** tự động đọc để trả lời người dùng đúng theo quy định mới nhất.

---

## 3. Quản lý SEO & Chia sẻ mạng xã hội

- Truy cập menu **CẤU HÌNH HỆ THỐNG → Quản lý SEO**.
- Thiết lập **Meta Title**, **Meta Description**, **Meta Keywords**, **Canonical URL** giúp tối ưu hiển thị trên công cụ tìm kiếm.
- Cấu hình thẻ **Open Graph** (Tiêu đề chia sẻ, Mô tả chia sẻ và tải lên **Ảnh đại diện mạng xã hội**) để đường link cổng tuyển sinh KSTN hiển thị đẹp khi chia sẻ lên Facebook, Zalo.
- Tùy chỉnh trạng thái lập chỉ mục tìm kiếm (**Robots Indexing**), cấu hình **Sitemap** (tần suất cập nhật, độ ưu tiên, URL bổ sung) và mã **Google Analytics**.

---

## 4. Cấu hình & Huấn luyện Trợ lý ảo

Truy cập menu **CẤU HÌNH HỆ THỐNG → Cấu hình trợ lý ảo**, gồm **2 tab**:

### Tab 1: Cấu hình chung & Chỉ đạo

- **Bật / Tắt Trợ lý ảo** trên toàn hệ thống.
- Đặt **Tên hiển thị của Trợ lý ảo** và **Lời chào mở đầu** khi người dùng mở khung chat mới.
- Nhập **Chỉ đạo hành vi & nghiệp vụ bổ sung** (ví dụ: phong cách xưng hô, quy định mới nhất của Khoa cần ưu tiên nhắc người dùng) và điều chỉnh mức độ sáng tạo câu trả lời.

### Tab 2: Kho tài liệu tri thức động

- Cho phép Quản trị viên chủ động nạp thêm tri thức mới cho Trợ lý ảo mà không cần sửa mã nguồn.
- Nhấn **Thêm tài liệu tri thức** → nhập **Tiêu đề**, **Danh mục**, chọn **Đối tượng áp dụng** (Sinh viên / Cán bộ & Giảng viên / Tất cả), soạn nội dung hỗ trợ **Markdown**, bật kích hoạt rồi nhấn **Lưu thay đổi**.
- Có thể xem trước, chỉnh sửa, tạm tắt tra cứu hoặc xóa từng tài liệu bất kỳ lúc nào; Trợ lý ảo sẽ đối chiếu các tài liệu đang bật theo thời gian thực.
