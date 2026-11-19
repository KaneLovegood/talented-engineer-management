# Cẩm nang nghiệp vụ KSTN dành cho Giảng viên & Cán bộ quản lý

## 1. Phân quyền và vai trò trong hệ thống

### Các vai trò quản lý & giảng dạy

- **Điều phối viên chương trình KSTN (`KSTN_PROGRAM_COORDINATOR`)**: Phụ trách theo phạm vi chương trình được giao (`programIds`). Quản lý bộ tiêu chí, thẩm định và chấm điểm hồ sơ sinh viên, đề xuất danh sách trúng tuyển, xếp lớp và công bố lớp, trao đổi tin nhắn 1–1 với sinh viên trong chương trình phụ trách.
- **Trưởng ngành (`MAJOR_HEAD`)**: Phụ trách theo ngành (`majorCodes`). Tạo/cập nhật chương trình đào tạo KSTN, thiết lập bộ tiêu chí, mở đợt xét duyệt, phân công điều phối viên.
- **Quản trị Khoa (`FACULTY_ADMINISTRATOR`) & Lãnh đạo Khoa (`FACULTY_LEADERSHIP_REPRESENTATIVE`)**: Quản lý ở phạm vi Khoa (`facultyCodes`), theo dõi tiến độ chương trình, phê duyệt cấp khoa, quản lý người dùng và điều phối viên trong khoa.
- **Đại diện Phòng Đào tạo (`ACADEMIC_AFFAIRS_REPRESENTATIVE`)**: Thẩm định danh sách đề xuất trúng tuyển từ các khoa/ngành, chuyển trình Ban Giám hiệu và trả kết quả phê duyệt.
- **Ban Giám hiệu (`SCHOOL_LEADERSHIP`)**: Xem báo cáo toàn trường, phê duyệt hoặc từ chối quyết định công nhận trúng tuyển chính thức.
- **Quản trị hệ thống (`SYSTEM_ADMINISTRATOR`)**: Toàn quyền cấu hình hệ thống, SMTP, SEO, vai trò/quyền hạn (`RBAC`), người dùng và cẩm nang hướng dẫn (các thao tác chỉnh sửa dữ liệu nhạy cảm yêu cầu nhập lý do quản trị).

---

## 2. Quản lý Chương trình đào tạo và Lớp học KSTN

### Tạo và cấu hình chương trình (`/dashboard/programs`)

- Mỗi chương trình gắn với **Khoa**, **Ngành**, **Khóa tuyển sinh** (`entryCohortCode`, ví dụ `K20`) và các **Lớp KSTN** kèm sĩ số tối đa (`capacity`).
- Sau khi có sinh viên trúng tuyển, cán bộ phụ trách vào chi tiết chương trình để xếp sinh viên vào từng lớp KSTN, chuyển lớp nếu cần và nhấn **Công bố lớp** để sinh viên nhìn thấy lớp của mình và nhận thông báo tự động.

---

## 3. Thiết lập Tiêu chí đánh giá và Thư viện mẫu

### Bộ tiêu chí & Thang điểm (`/dashboard/scoring`, `/dashboard/templates`)

- Hệ thống hỗ trợ quản lý phiên bản bộ tiêu chí (`ScoringRuleSetVersion`) để đảm bảo khi đợt đã dùng một phiên bản tiêu chí thì kết quả chấm không bị sai lệch nếu bộ tiêu chí gốc được chỉnh sửa cho khóa sau.
- Ba phương pháp chấm điểm tự động hỗ trợ:
  1. **TIERS**: Chia bậc/ngưỡng giá trị hoặc lựa chọn tùy chọn (ví dụ điểm chứng chỉ ngoại ngữ theo mức).
  2. **LINEAR**: Tính điểm tuyến tính theo ngưỡng, bước đơn vị (`unitSize`), điểm cộng mỗi đơn vị (`scorePerUnit`), mức trần (`cap`) và điểm thưởng thêm nếu đạt ngưỡng thưởng.
  3. **MATRIX**: Ma trận kết hợp hai trường dữ liệu (ví dụ Cấp giải thưởng × Hạng giải).
- Cán bộ có thể lưu các bộ tiêu chí chuẩn vào **Thư viện mẫu (`/dashboard/templates`)** để tái sử dụng nhanh cho các đợt mới.

---

## 4. Vận hành Đợt xét duyệt & Quy trình trình duyệt kết quả

### Các loại đợt (`type`)

- **ADMISSION**: Tuyển sinh đầu vào chương trình KSTN.
- **PROMOTION**: Xét chuyển tiếp / đánh giá duy trì sinh viên KSTN hiện tại.
- **COMPLETION**: Xét công nhận hoàn thành chương trình KSTN.
- **SUPPLEMENTARY_RECRUITMENT**: Đợt tuyển bổ sung.

### Trạng thái vận hành đợt (`/dashboard/admission-cycles`)

- **DRAFT**: Đang soạn thảo cấu hình, chưa mở cho sinh viên thấy.
- **IN_PROGRESS**: Đang diễn ra trong khoảng thời gian nhận hồ sơ / xét duyệt. Có thể bật **Tạm dừng nhận hồ sơ (`intakePaused`)** khi cần rà soát đột xuất mà chưa kết thúc đợt.
- **ENDED**: Đã kết thúc (thủ công hoặc tự động khi hết hạn).

### Luồng trình duyệt danh sách trúng tuyển (`Proposal Workflow`)

1. **DRAFT**: Điều phối viên chọn các hồ sơ `APPROVED` / `CLASS_ASSIGNED` để lập dự thảo danh sách đề xuất.
2. **SUBMITTED_TO_ACADEMIC_AFFAIRS**: Gửi danh sách sang Phòng Đào tạo kiểm tra.
3. **SUBMITTED_TO_RECTOR**: Phòng Đào tạo chuyển trình Ban Giám hiệu xem xét ký quyết định (số quyết định, ngày ký, người ký).
4. **APPROVED_BY_RECTOR**: Ban Giám hiệu phê duyệt; Phòng Đào tạo trả kết quả về đơn vị.
5. **Công bố (`publishedAt`)**: Kết quả chính thức được công bố tới sinh viên.

---

## 5. Thẩm định hồ sơ, chấm điểm và yêu cầu bổ sung

### Quy trình xử lý hồ sơ (`/dashboard/applications` hoặc từ chi tiết đợt)

1. Lọc danh sách theo trạng thái (`PENDING` – chờ duyệt mới, `NEEDS_SUPPLEMENT` – chờ sinh viên bổ sung, `APPROVED`, `REJECTED`) hoặc lọc theo nhãn **Nộp lại** đối với hồ sơ sinh viên vừa cập nhật.
2. Kiểm tra từng thành tích / minh chứng gắn theo tiêu chí:
   - Nếu hợp lệ: đánh dấu duyệt tiêu chí và xác nhận điểm số.
   - Nếu thiếu chữ ký, mờ ảnh hoặc sai loại minh chứng: chọn trạng thái **Yêu cầu bổ sung (`NEEDS_SUPPLEMENT`)** và ghi rõ lý do ở `reviewerComment` để sinh viên biết cần sửa mục nào.
3. Đối với sinh viên nộp hồ sơ giấy (`allowPaperSubmission = true`), cán bộ có thể ghi nhận hồ sơ giấy trực tiếp trên hệ thống.
4. Nếu cần điều chỉnh quyết định trước đó (trong phạm vi chưa khóa cuối), sử dụng chức năng hoàn tác chuyển trạng thái kèm lý do rõ ràng (được lưu vết Audit Log).
