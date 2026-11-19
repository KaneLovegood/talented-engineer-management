# Câu hỏi thường gặp (FAQ) — Hệ thống Quản lý Kỹ sư Tài năng (KSTN)

## Nhóm câu hỏi Sinh viên

### Hỏi: Em không thấy đợt xét tuyển nào khi vào mục Đợt xét tuyển?

**Trả lời:** Hệ thống lọc đợt xét tuyển `ADMISSION` đang `IN_PROGRESS` theo đúng **Ngành** và **Khóa tuyển sinh** trên hồ sơ sinh viên của bạn, đồng thời chỉ hiển thị trong khung thời gian mở nhận hồ sơ (`applicationStartAt` đến `applicationEndAt`). Nếu vẫn chưa thấy đợt, hãy kiểm tra thông báo từ Khoa hoặc liên hệ điều phối viên KSTN để xác nhận đợt đã mở cho ngành/khóa của bạn chưa.

### Hỏi: Kho thành tích cá nhân báo đầy 20 mục thì phải làm sao?

**Trả lời:** Kho thành tích cá nhân giới hạn tối đa **20 mục** đang lưu trong kho. Bạn có thể gỡ bớt các thành tích nháp/cũ ít dùng ra khỏi kho để lấy chỗ khai báo mới. Các hồ sơ xét tuyển đã nộp trước đó vẫn giữ nguyên bản chụp minh chứng đã đính kèm, không bị mất dữ liệu.

### Hỏi: Em tải file minh chứng lên nhưng hệ thống báo lỗi?

**Trả lời:** Hãy kiểm tra 3 điều kiện:

1. Đúng định dạng cho phép (`pdf`, `png`, `jpg`, `jpeg`).
2. Dung lượng tệp không vượt quá giới hạn hệ thống (mặc định **10 MB/tệp**).
3. Tệp không bị đổi đuôi thủ công từ định dạng khác (ví dụ đổi `.docx` thành `.pdf`), vì hệ thống kiểm tra chữ ký tệp thực tế (magic bytes).

### Hỏi: Hồ sơ của em đã được duyệt nhưng vào "Lớp của tôi" vẫn chưa thấy lớp?

**Trả lời:** Sau khi hồ sơ đạt `APPROVED`, giảng viên/điều phối viên sẽ xếp sinh viên vào lớp thuộc chương trình và thực hiện thao tác **Công bố lớp**. Chỉ sau khi lớp được công bố (hoặc kết quả đợt được công bố), sinh viên mới xem được lớp và danh sách bạn cùng lớp tại `/dashboard/my-class`.

### Hỏi: Em muốn nhắn tin hỏi giảng viên nhưng khung Tin nhắn báo chưa có người phụ trách?

**Trả lời:** Tính năng nhắn tin 1–1 chỉ kết nối sinh viên đang có ghi danh hoạt động (`ACTIVE`) với **Điều phối viên KSTN** đã được phân công vào đúng chương trình đó. Nếu bạn chưa nhập học chính thức vào chương trình hoặc chương trình chưa gán điều phối viên, bạn vẫn có thể sử dụng **Trợ lý AI** để tra cứu hoặc liên hệ qua email văn phòng Khoa hiển thị trong phần hướng dẫn (`?`).

---

## Nhóm câu hỏi Giảng viên & Cán bộ

### Hỏi: Tại sao tôi không thấy chương trình hoặc hồ sơ của Khoa/Ngành khác?

**Trả lời:** Hệ thống áp dụng phân quyền theo vai trò và phạm vi (`ALL`, `FACULTY`, `MAJOR`, `PROGRAM`). Trưởng ngành chỉ xem/thao tác chương trình thuộc `majorCodes` được cấp; Điều phối viên KSTN chỉ thấy chương trình trong `programIds` được phân công; Quản trị Khoa chỉ thấy phạm vi `facultyCodes` của khoa mình.

### Hỏi: Sinh viên sửa hồ sơ nháp sau khi đã nộp có làm mất dữ liệu đang chấm không?

**Trả lời:** Không. Hệ thống tách biệt bản nháp đang chỉnh sửa (`draftSelections`, `draftApplicationForm`) với bản đã nộp hiện hành đang được giảng viên thẩm định. Dữ liệu giảng viên đang xem chỉ cập nhật khi sinh viên nhấn **Nộp lại** chính thức, kèm số lần nộp lại (`resubmitCount`) và nhãn **Nộp lại** trên từng tiêu chí thay đổi.

### Hỏi: Khi nào có thể lập danh sách đề xuất trúng tuyển trình Phòng Đào tạo?

**Trả lời:** Khi đợt đã có ít nhất một hồ sơ đạt trạng thái `APPROVED` hoặc `CLASS_ASSIGNED` và dự thảo chưa ở trạng thái `APPROVED_BY_RECTOR` hoặc đã công bố. Điều phối viên vào chi tiết đợt xét duyệt để lập và nộp dự thảo lên Phòng Đào tạo (`SUBMITTED_TO_ACADEMIC_AFFAIRS`), sau đó chuyển trình Ban Giám hiệu (`SUBMITTED_TO_RECTOR`) phê duyệt.

### Hỏi: Làm sao để cập nhật nội dung hướng dẫn hiển thị trong nút Trợ giúp (?) và cho Trợ lý AI?

**Trả lời:** Quản trị viên hệ thống có quyền `SYSTEM_CONFIG_UPDATE` vào menu **Cấu hình hệ thống → Thông tin hệ thống → Tab Tài liệu hướng dẫn** (`/dashboard/system-config`), chỉnh sửa nội dung Markdown cho **Sinh viên** và **Cán bộ & Hội đồng KSTN** rồi nhấn Lưu.
