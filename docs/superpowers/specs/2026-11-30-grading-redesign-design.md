# Thiết kế lại giao diện và luồng chấm điểm hồ sơ xét tuyển

**Ngày:** 2026-11-30  
**Phạm vi:** Cụm chi tiết hồ sơ xét tuyển (`application-detail`), điều hướng từ danh sách hồ sơ (`cycle-applications`), và cờ tùy chọn gửi email ở API chốt hồ sơ (`PUT /reviewer/applications/:id/status`).

---

## 1. Mục tiêu & Nguyên tắc thiết kế

- **Clean, ít chữ, dễ quét nhanh:** Loại bỏ các dòng chữ lặp lại (`Tạm trừ ...`, tên tiêu chí lặp trong phụ đề, mô tả dài thừa) và bỏ kiểu chia đôi 2 cột chật chội vừa danh sách vừa chi tiết.
- **Hai điểm vào mượt mà (trong cùng tab hiện tại):**
  1. **Từ hồ sơ tổng (chưa lọc tiêu chí):** Mở **Màn 1 — Danh sách tiêu chí đã nộp** (có chuyển đổi **Danh sách ↔ Thẻ**). Bấm vào tiêu chí bất kỳ để mở **Màn 2 — Biểu mẫu Google Form toàn màn hình**.
  2. **Từ danh sách đã lọc theo 1 tiêu chí:** Bấm vào hồ sơ sẽ truyền `?criterion=<mã>&from=filter` và **mở thẳng Màn 2** đúng biểu mẫu tiêu chí đang lọc để chấm ngay.
- **Đơn giản hóa thao tác chấm:** Chỉ còn 2 lựa chọn **Đạt** và **Không đạt** (gộp `Cần bổ sung` vào luồng `Không đạt` với checkbox mặc định **Yêu cầu sinh viên nộp lại**).
- **Chốt kết quả rõ ràng:** Bấm **Duyệt xong** mở xác nhận gửi kết quả cho sinh viên, kèm checkbox tùy chọn **Gửi kèm email thông báo**.

---

## 2. Kiến trúc luồng & Điều hướng

Chọn hướng dùng chung route `/dashboard/admission-cycles/[cycleId]/applications/[applicationId]` kết hợp query param (`?criterion=<code >` và `&from=filter`) thay vì tách thêm route Next.js mới hoặc chỉ giữ React state:
- Tái sử dụng trọn vẹn `useDetailQueries`, revision guard (`submissionRevision` / `reviewRevision`), và modal xem Đơn / Kế hoạch học tập.
- Cho phép F5 / quay lại bằng nút Back trình duyệt mà vẫn giữ đúng màn hình đang chấm.

### Màn 1: Tổng quan hồ sơ & Danh sách tiêu chí (Danh sách ↔ Thẻ)
- **Header gọn:** Nút quay lại danh sách hồ sơ, họ tên + MSSV + lớp/khóa + badge trạng thái hồ sơ, nút **Đơn & Kế hoạch**, nút chính **Duyệt xong**.
- **Dải chỉ số đơn giản:** Chỉ giữ 2 con số: `Điểm đạt (X / Tối đa)` và `Tiến độ (đã duyệt / tổng số tiêu chí)`.
- **Khu vực Tiêu chí đã nộp:**
  - Toolbar có `ViewModeSwitch` lưu trạng thái (`Danh sách` | `Thẻ`).
  - **Chế độ Danh sách (mặc định):** Mỗi dòng chỉ hiển thị tối đa 3 nhóm thông tin: Tên tiêu chí (+ tag `Bắt buộc` nếu có), Điểm (`đạt / tối đa`), và pill Trạng thái (`Chờ duyệt`, `Đạt`, `Cần nộp lại`, `Không đạt`) + icon `›`.
  - **Chế độ Thẻ:** Lưới card tonal (`bg-drive-card`), chỉ gồm tiêu đề, tag `Bắt buộc` (nếu có), trạng thái và điểm, chạm bất kỳ đâu trên thẻ để mở Màn 2.

### Màn 2: Biểu mẫu sinh viên đã nộp (Google Form toàn màn hình trong tab hiện tại)
- **Thanh trên cố định (Sticky top bar):**
  - Khi vào từ Màn 1: Nút `← Danh sách tiêu chí` quay về Màn 1 (`router.replace` bỏ `?criterion` hoặc `setSelectedCode(null)`).
  - Khi vào thẳng từ chế độ lọc tiêu chí (`from=filter`): Nút `← Quay lại danh sách hồ sơ` trả về tab danh sách hồ sơ (giữ bộ lọc qua `markCycleApplicationsReturn(cycleId)`), kèm link phụ nhỏ `"Xem tất cả tiêu chí"` để chuyển sang Màn 1 nếu muốn.
  - Phải: Bộ chuyển `< Trước | X/N | Sau ›` và nút **Duyệt xong**.
- **Nội dung biểu mẫu chuẩn Google Forms:**
  - Nền dịu toàn khung (`#EEF3FB` / dark surface tương ứng), cột nội dung căn giữa `max-w-2xl`.
  - **Title Card:** Dải nhấn xanh Google (`bg-accent`) phía trên, tiêu đề tiêu chí, badge `Bắt buộc` (nếu có), trạng thái, và điểm hệ thống (`130.00 / 145đ`). Nút nhỏ thu gọn `"Sửa điểm"` chỉ mở ô nhập điểm tự chấm khi cần (mặc định ẩn để giữ giao diện sạch).
  - **Question Cards:** Tái sử dụng cấu trúc `normalizeFormLayout` + card Google Form (`GoogleFormCard`), hiển thị từng câu hỏi và câu trả lời sinh viên đã điền ở dạng chỉ đọc (gạch chân cho text/số, radio/checkbox chọn sẵn, tệp minh chứng dạng chip bấm `Xem` / `Tải`).
- **Khối chấm điểm 2 trạng thái (`Đạt` / `Không đạt`):**
  - **Đạt (`APPROVED`):** Ô `Ghi chú (không bắt buộc)` thu gọn + nút `Lưu` / `Lưu & Tiêu chí tiếp theo`.
  - **Không đạt:**
    - Checkbox **`Yêu cầu sinh viên nộp lại minh chứng`** (**mặc định checked = `true`**, tương ứng backend `NEEDS_SUPPLEMENT`).
    - Khi **bỏ check (`false`)** → chuyển thành `REJECTED` và hiển thị ngay banner cảnh báo: *"Cảnh báo: Sinh viên sẽ không thể nộp lại minh chứng cho tiêu chí này"* (kèm lưu ý nếu là tiêu chí bắt buộc thì cả hồ sơ sẽ Không đạt).
    - Ô **`Lý do gửi sinh viên *`** bắt buộc nhập trước khi lưu.

### Màn 3: Xác nhận Duyệt xong & Tùy chọn gửi Email
- Khi bấm **Duyệt xong**, luôn mở modal xác nhận sạch gọn gồm:
  - Tóm tắt điểm đạt và kết luận tự động (`Đạt` / `Yêu cầu nộp lại X tiêu chí` / `Không đạt`).
  - Checkbox tùy chọn: **`Gửi kèm email thông báo cho sinh viên`** (mặc định `checked`, có thể bỏ tick nếu chỉ muốn lưu kết quả và thông báo in-app).
  - Nút `Hủy` và `Duyệt xong & Gửi kết quả`.

---

## 3. Thay đổi dữ liệu & Backend/API

- **Frontend (`frontend/src/features/admission-cycles/` & `achievements/api/`):**
  - `CycleApplicationRow` & `CycleApplicationCard`: khi `isCriterionMode && selectedCriterion?.code`, `detailHref` thêm `?criterion=${encodeURIComponent(selectedCriterion.code)}&from=filter`.
  - `ApplicationDetailView` & subcomponents (`detail-header`, `detail-hero`, `criteria-list`, `criterion-detail`, `criterion-submitted-answers`, `decision-panel`, `detail-modals`, `use-review-actions`): chuyển sang kiến trúc 2 màn (`OVERVIEW` list/grid vs `FORM` fullscreen), thêm `sendEmail?: boolean` khi gọi `finishReviewMutation`.
  - `updateReviewerApplicationStatus` truyền thêm `sendEmail?: boolean` trong body `PUT /reviewer/applications/:id/status`.
- **Backend (`backend/src/achievements/` & `backend/src/notifications/`):**
  - `UpdateApplicationDecisionDto`: thêm `@IsOptional() @IsBoolean() sendEmail?: boolean`.
  - `ReviewDecisionService.updateApplicationStatus`: truyền `sendEmail` vào `notifyApplicationApproved`, `notifyApplicationNeedsSupplement`, và `notifyApplicationRejected`.
  - `NotificationsService`: chọn `channel: sendEmail ? 'BOTH' : 'IN_APP'` (mặc định giữ `'IN_APP'` nếu caller cũ không truyền `sendEmail` để không làm gãy các unit test hiện tại).

---

## 4. Rủi ro & Kế hoạch kiểm thử

- **Rủi ro tương thích ngược:** Các bài test hiện có trong `application-detail/ui/decision-panel.test.ts` hoặc `review-decision.service` / `notifications.service.spec.ts` kỳ vọng cấu trúc cũ hoặc `channel: 'IN_APP'` mặc định; giữ mặc định `sendEmail = false` ở tầng backend service khi tham số không được truyền sẽ bảo toàn các spec cũ, chỉ gửi email khi UI mới truyền `sendEmail: true`.
- **Kiểm thử sau triển khai (khi được yêu cầu):**
  - Mở từ danh sách chưa lọc -> chuyển Danh sách/Thẻ -> mở Google Form -> chấm Đạt / Không đạt (tick & bỏ tick nộp lại) -> Duyệt xong (có/không email).
  - Mở từ danh sách đã lọc theo tiêu chí -> vào thẳng Google Form đúng tiêu chí đó -> nút quay lại về đúng danh sách đang lọc.
