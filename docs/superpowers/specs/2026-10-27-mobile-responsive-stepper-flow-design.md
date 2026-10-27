# Thiết kế Kỹ thuật: Chuẩn hóa Responsive Mobile (Giai đoạn 2 - Luồng Nộp Hồ Sơ & Stepper Sinh Viên)

## 1. Bối cảnh & Mục tiêu
- **Bối cảnh**: Luồng nộp hồ sơ (`StudentApplicationStepper`) là phân hệ nghiệp vụ quan trọng nhất đối với sinh viên khi đăng ký xét tuyển KSTN. Hiện tại trên thiết bị di động (< 768px):
  - Thanh chuyển bước (`StepperFooter`) nằm ở cuối form dài, buộc sinh viên phải cuộn hết trang mới thấy nút "Tiếp tục" hoặc "Lưu nháp".
  - Thanh tiến trình 4 bước (`StepperForm`) hiển thị dạng lưới 2x2 chật chội, chữ bị cắt dòng trên màn hình hẹp (360px–390px).
  - Cụm thao tác đầu trang và popup nhận xét của giảng viên (`StepperTopActions`) dễ bị tràn lề phải.
  - Màn hình xem trước tài liệu (`StepperReview`) có lề lồng nhau quá dày khiến nội dung đơn bị ép hẹp.
- **Mục tiêu**:
  - Tối ưu trải nghiệm công thái học di động: Chuyển đổi footer thành thanh cố định ở đáy màn hình (Mobile Sticky Bottom Bar) với touch target $\ge 40$px.
  - Cung cấp chỉ báo tiến trình nhỏ gọn (Compact Step Progress) trên màn hình nhỏ.
  - Loại bỏ hoàn toàn nguy cơ tràn màn hình ngang (horizontal overflow) ở popup nhận xét và bộ xem trước tài liệu.
  - Giữ nguyên 100% logic nghiệp vụ, thẩm định minh chứng và trạng thái hồ sơ đã có.

---

## 2. Phạm vi Giai đoạn 2
Tập trung vào 4 component chính thuộc phân hệ `student-application-stepper`:

1. **Thanh điều hướng chuyển bước cố định** (`frontend/src/features/achievements/components/student-application-stepper/ui/stepper-footer.tsx`):
   - Mobile (`md:hidden`): Ghim cố định ở chân màn hình (`fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-xs border-t border-slate-200 p-3 shadow-lg`).
   - Hỗ trợ safe-area-inset cho các dòng điện thoại tai thỏ / phím home ảo (`pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]`).
   - Bổ sung khoảng đệm chân trang (`pb-24`) trong container cha để nội dung cuối cùng không bị che khuất.
   - Desktop (`hidden md:flex`): Giữ nguyên thanh điều hướng ở chân form truyền thống.

2. **Chỉ số tiến trình 4 bước** (`frontend/src/features/achievements/components/student-application-stepper/ui/stepper-form.tsx`):
   - Mobile (`md:hidden`): Thanh tiến trình tinh gọn hiển thị "Bước X/4: [Tên bước]" kèm thanh phần trăm linear bar (`h-1.5 w-full bg-slate-100 rounded-full`).
   - Desktop (`hidden md:grid`): Giữ nguyên 4 ô bước tương tác đầy đủ (`sm:grid-cols-4`).

3. **Cụm thao tác đầu trang & Popup nhận xét** (`frontend/src/features/achievements/components/student-application-stepper/ui/stepper-top-actions.tsx`):
   - Flexbox co giãn linh hoạt theo chiều dọc/ngang (`flex-col sm:flex-row`).
   - Popup nhận xét bổ sung của giảng viên giới hạn độ rộng an toàn: `max-w-[calc(100vw-32px)]` với `break-words`.

4. **Bộ xem trước & Chuyển đổi tài liệu** (`frontend/src/features/achievements/components/student-application-stepper/ui/stepper-review.tsx`):
   - Nhóm nút chuyển tab "Đơn xin xét tuyển" / "Kế hoạch học tập" co giãn full-width trên mobile.
   - Nút tải PDF xếp chồng linh hoạt (`flex-col sm:flex-row`).
   - Giảm lề đệm khung giấy trên mobile từ `p-6` xuống `p-3.5 sm:p-6` để tối ưu diện tích đọc.

---

## 3. Ràng buộc Kỹ thuật & Tiêu chuẩn Mã nguồn
- **Giới hạn số dòng code**: Mỗi file mã nguồn không vượt quá 500 dòng code (trừ trường hợp file cũ đã dài từ trước nhưng không làm phình to thêm).
- **Nguyên tắc Tái sử dụng**: Tận dụng tối đa semantic tokens hiện có (`bg-surface`, `border-line`, `text-fg`, `text-accent`) và các UI primitives (`Button`, `SimpleTooltip`).
- **CI/CD-First Rule**: Tất cả các gate CI/CD (`format:check`, `lint`, `typecheck`, `build`) theo `.github/workflows/ci-cd.yaml` phải hoàn toàn xanh (0 error).
- **Không tự ý commit Git**: Để người dùng tự kiểm tra và commit.

---

## 4. Kế hoạch Kiểm thử & Xác thực
1. Kiểm tra không tràn màn hình ngang tại các kích thước 360px, 375px, 414px, 768px, 1024px.
2. Kiểm tra thao tác chuyển bước, lưu nháp, nộp hồ sơ qua thanh Sticky Footer trên mobile.
3. Chạy toàn bộ các lệnh gate CI/CD:
   - `pnpm format:check`
   - `pnpm lint` (0 errors)
   - `pnpm typecheck`
   - `pnpm build`
