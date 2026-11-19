# Cẩm nang sử dụng hệ thống KSTN dành cho Sinh viên

## 1. Đăng ký tài khoản và đăng nhập sinh viên

### Quy tắc email sinh viên IUH

- Sinh viên đăng ký tài khoản công khai tại trang đăng ký sinh viên bằng **Mã số sinh viên (MSSV)** và **Họ và tên**.
- Hệ thống tự động tạo email định dạng chuẩn của trường theo quy tắc `<MSSV>.<ten_khong_dau>@student.iuh.edu.vn` và gửi mã xác thực OTP qua email.
- Khi quên mật khẩu, sinh viên sử dụng chức năng **Quên mật khẩu** để nhận mã OTP khôi phục qua email sinh viên.

### Các chức năng chính trên Cổng sinh viên

- **Cổng sinh viên (`/dashboard`)**: Xem nhanh các đợt xét tuyển đang mở thuộc ngành/khóa của bạn, hồ sơ gần nhất và trạng thái lớp KSTN.
- **Đợt xét tuyển (`/dashboard/cycles`)**: Xem danh sách đợt đang nhận hồ sơ, thời hạn nộp, bộ tiêu chí đánh giá và nhấn bắt đầu nộp hồ sơ.
- **Hồ sơ xét tuyển (`/dashboard/applications`)**: Quản lý bản nháp, nộp hồ sơ chính thức, theo dõi trạng thái duyệt và bổ sung minh chứng khi được yêu cầu.
- **Thành tích cá nhân (`/dashboard/achievements`)**: Kho lưu trữ thành tích cá nhân để dùng khi khai báo tiêu chí xét tuyển.
- **Lớp của tôi (`/dashboard/my-class`)**: Xem thông tin lớp KSTN và danh sách thành viên cùng lớp sau khi trúng tuyển và được công bố lớp.

---

## 2. Quản lý Kho thành tích cá nhân

### Giới hạn kho thành tích

- Mỗi sinh viên được lưu trữ tối đa **20 thành tích** trong kho cá nhân (`inWarehouse = true`).
- Các thành tích trong kho có thể là chứng chỉ ngoại ngữ, giải thưởng học thuật, hoạt động nghiên cứu khoa học (NCKH) hoặc các minh chứng theo loại thành tích của hệ thống.
- Khi xóa một mục khỏi kho thành tích, các bản chụp (`snapshot`) và minh chứng đã gắn vào hồ sơ đã nộp trước đó vẫn được bảo toàn, không làm hỏng hồ sơ đã nộp.

### Quy định tệp minh chứng

- Định dạng tệp cho phép mặc định: **PDF, PNG, JPG, JPEG**.
- Dung lượng tối đa mặc định: **10 MB / tệp** (có thể thay đổi theo cấu hình của Quản trị hệ thống).
- Khi tải lên, hệ thống kiểm tra định dạng thực tế của tệp (magic bytes) để đảm bảo tệp hợp lệ, không bị đổi đuôi giả.

---

## 3. Quy trình nộp hồ sơ xét tuyển KSTN

### Bước 1: Chọn đợt xét tuyển phù hợp

- Truy cập `/dashboard/cycles`. Hệ thống chỉ hiển thị các đợt đang mở (`IN_PROGRESS`) khớp với ngành và khóa tuyển sinh của sinh viên (hoặc chương trình sinh viên đang theo học đối với đợt xét chuyển tiếp / hoàn thành).
- Lưu ý kiểm tra thời gian `applicationStartAt` – `applicationEndAt` và trạng thái **tạm dừng nhận hồ sơ** (`intakePaused`).

### Bước 2: Lưu nháp và chuẩn bị tiêu chí

- Mở biểu mẫu hồ sơ của đợt, điền thông tin cá nhân, chọn hoặc khai báo thành tích cho từng tiêu chí đánh giá.
- Bạn có thể nhấn **Lưu nháp** nhiều lần trước khi nộp. Bản nháp không làm thay đổi trạng thái hồ sơ đang duyệt nếu bạn đang sửa bản nháp sau khi đã nộp.

### Bước 3: Nộp hồ sơ chính thức

- Kiểm tra đủ các tiêu chí bắt buộc (`isMandatory`), tệp minh chứng rõ nét, không bị mờ hoặc thiếu trang.
- Nhấn **Nộp hồ sơ** để chuyển trạng thái sang **Đang chờ xét duyệt (`PENDING`)**.

---

## 4. Ý nghĩa trạng thái hồ sơ và cách xử lý khi Yêu cầu bổ sung

### Các trạng thái hồ sơ sinh viên cần biết

- **DRAFT (Bản nháp)**: Đã lưu tạm, chưa gửi lên hội đồng xét duyệt.
- **PENDING (Đang chờ xét duyệt)**: Đã nộp thành công, đang chờ giảng viên phụ trách kiểm tra minh chứng và chấm điểm.
- **NEEDS_SUPPLEMENT (Yêu cầu bổ sung minh chứng)**: Giảng viên phát hiện minh chứng hoặc thông tin khai báo ở một hoặc nhiều tiêu chí chưa đạt/chưa rõ và yêu cầu sinh viên chỉnh sửa, bổ sung.
- **APPROVED (Đạt duyệt / Trúng tuyển)**: Hồ sơ đạt yêu cầu và được phê duyệt trong đợt xét tuyển.
- **REJECTED (Không đạt / Từ chối)**: Hồ sơ không đạt điều kiện xét duyệt của đợt.

### Cách bổ sung và nộp lại hồ sơ

1. Vào `/dashboard/applications` hoặc nhấn thẳng vào thông báo yêu cầu bổ sung trên biểu tượng chuông.
2. Mở chi tiết hồ sơ, xem từng dòng tiêu chí có trạng thái `NEEDS_SUPPLEMENT` hoặc `REJECTED` cùng nhận xét (`reviewerComment`) của giảng viên.
3. Cập nhật lại tệp minh chứng mới hoặc chỉnh sửa thông tin khai báo theo đúng góp ý.
4. Nhấn **Nộp lại** trước thời hạn quy định. Hệ thống sẽ ghi nhận nhãn "Nộp lại" để giảng viên ưu tiên kiểm tra lại các tiêu chí bạn vừa cập nhật.

---

## 5. Xem lớp KSTN và liên hệ Giảng viên điều phối

### Điều kiện xem lớp KSTN

- Sinh viên chỉ xem được thông tin lớp tại `/dashboard/my-class` và danh sách bạn cùng lớp tại `/dashboard/my-class/members` sau khi đã được xếp lớp và giảng viên/điều phối viên bấm **Công bố lớp**.

### Nhắn tin 1–1 với Giảng viên phụ trách

- Sinh viên đang theo học chương trình (`ACTIVE` enrollment) có thể nhắn tin trực tiếp với **Điều phối viên KSTN (`KSTN_PROGRAM_COORDINATOR`)** được phân công phụ trách chương trình đó.
- Mở bảng **Tiện ích bên phải → Liên hệ** (hoặc biểu tượng **Tin nhắn**), chọn giảng viên phụ trách để gửi câu hỏi.
- Nếu chương trình chưa phân công điều phối viên hoặc bạn chưa có ghi danh đang hoạt động, danh sách liên hệ chat sẽ chưa hiển thị người phụ trách.
