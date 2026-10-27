# Mobile Responsive Stepper Flow Implementation Plan (Phase 2)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hoàn thiện trải nghiệm công thái học di động cho luồng nộp hồ sơ xét tuyển (`StudentApplicationStepper`) bao gồm thanh điều hướng chuyển bước cố định ở đáy (Mobile Sticky Footer), chỉ báo tiến trình 4 bước nhỏ gọn, popup nhận xét an toàn không tràn lề và màn hình xem trước tài liệu linh hoạt.

**Architecture:** Giữ nguyên 100% logic quản lý trạng thái, validation và lưu bản nháp hiện có; tối ưu hóa phân lớp hiển thị thông qua breakpoint chuẩn Tailwind `md` (768px): Desktop giữ nguyên bố cục dàn trải truyền thống, Mobile áp dụng sticky bottom bar (`fixed bottom-0`), thanh tiến trình dạng phần trăm (`linear progress bar`) và popover responsive (`max-w-[calc(100vw-32px)]`).

**Tech Stack:** Next.js 16 (App Router), React 19, Tailwind CSS 4, Lucide React, TanStack Query.

**Spec:** `docs/superpowers/specs/2026-10-27-mobile-responsive-stepper-flow-design.md`

## Global Constraints

- Mỗi file mã nguồn không vượt quá 500 dòng code (trừ trường hợp file cũ đã dài từ trước nhưng không làm phình to).
- Tuân thủ quy tắc CI/CD-first theo `.github/workflows/ci-cd.yaml` (`format:check`, `lint`, `typecheck`, `build`).
- Không tự ý tạo commit git (để người dùng tự kiểm tra và commit).
- Touch target trên các nút tương tác di động đạt tối thiểu 40px.
- Không gây thanh cuộn ngang (horizontal scroll) ở bất kỳ độ phân giải nào từ 360px trở lên.

## Review Focus

- Safe-area-inset: Thanh sticky footer có padding an toàn trên các thiết bị có thanh điều hướng ảo/tai thỏ (`pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]`).
- Obscured content: Container nội dung có khoảng đệm dưới (`pb-24 md:pb-0`) để nút sticky footer không che lấp trường nhập liệu cuối cùng.
- Event propagation: Các nút trong popup hoặc footer không kích hoạt sai sự kiện form submit ngoài ý muốn.
- Step navigation & disabled state: Trạng thái disabled khi đang lưu nháp (`isPending`) hoặc form không hợp lệ được phản ánh chính xác trên cả mobile và desktop.
- Responsive popover positioning: Khung nhận xét của giảng viên hiển thị an toàn trong viewport, không bị tràn ra ngoài cạnh phải màn hình.

---

### Task 1: Mobile Sticky Bottom Navigation cho Stepper Footer (`stepper-footer.tsx`)

**Files:**
- Modify: `frontend/src/features/achievements/components/student-application-stepper/ui/stepper-footer.tsx:50-151`
- Modify: `frontend/src/features/achievements/components/student-application-stepper.tsx:265-275`

**Interfaces:**
- Consumes: `onNext`, `onSave`, `onSelectStep`, `onSubmit`, `step`, `busy`, `lastSavedAt`, `readOnly`
- Produces: Thanh điều hướng ghim cố định ở đáy trên mobile (`fixed bottom-0 inset-x-0 z-30`) và thanh điều hướng tĩnh ở chân form trên desktop (`hidden md:flex`)

- [x] **Step 1: Cập nhật giao diện thanh chuyển bước `stepper-footer.tsx`**
  - Giữ nguyên cấu trúc footer cho desktop: `<div className="hidden md:flex border-line items-center border-t pt-4">...</div>`.
  - Bổ sung cấu trúc fixed bottom cho mobile: `<div className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-xs border-t border-slate-200/90 px-4 py-3 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">...</div>`.
  - Trên mobile, căn chỉnh các nút:
    - Nút Quay lại (`ArrowLeft`) nếu `step > 1` (h-10 px-3).
    - Nút Lưu nháp (`Save`) (h-10 px-3).
    - Nút Tiếp tục (`ArrowRight`) hoặc Nộp hồ sơ (`Send`) (h-10 flex-1 hoặc auto).
    - Thời gian lưu nháp hiển thị text nhỏ gọn (`text-[10px] text-slate-500 line-clamp-1`).
  - Trong `student-application-stepper.tsx`, thêm `pb-24 md:pb-0` cho container form để đảm bảo nội dung cuối không bị che khuất.

- [x] **Step 2: Chạy kiểm tra định dạng và lint trên component**
  - Run: `cd frontend; pnpm exec prettier --write src/features/achievements/components/student-application-stepper/ui/stepper-footer.tsx src/features/achievements/components/student-application-stepper.tsx`
  - Run: `cd frontend; pnpm exec eslint src/features/achievements/components/student-application-stepper/ui/stepper-footer.tsx src/features/achievements/components/student-application-stepper.tsx --quiet`
  - Expected: 0 errors.

---

### Task 2: Compact Step Progress cho Stepper Form (`stepper-form.tsx`)

**Files:**
- Modify: `frontend/src/features/achievements/components/student-application-stepper/ui/stepper-form.tsx:96-140`

**Interfaces:**
- Consumes: `step: ApplicationStep`, `STEP_LABELS`, `STEP_NUMBER_BY_ID`, `onSelectStep`
- Produces: Linear progress indicator trên mobile (`block md:hidden`) và 4 ô bước tương tác trên desktop (`hidden md:grid`)

- [x] **Step 1: Tối ưu thanh tiến trình 4 bước**
  - Bọc khối lưới 4 ô hiện tại trong `<ol className="hidden md:grid grid-cols-2 gap-2 sm:grid-cols-4">...`.
  - Thêm khối tiến trình thu gọn cho mobile `<div className="md:hidden space-y-2">`:
    - Dòng thông tin: `Bước ${currentStep}/4: ${currentLabel}` (`text-xs font-bold text-slate-900`) và % hoàn thành (`text-xs font-semibold text-accent`).
    - Thanh progress bar: `<div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">` với `<div className="h-full bg-accent rounded-full transition-all duration-300" style={{ width: '${currentStep * 25}%' }} />`.
    - Danh sách nút chuyển bước nhanh dạng pill tabs nhỏ gọn (`h-7 px-2.5 text-[11px]`).

- [x] **Step 2: Chạy kiểm tra định dạng và lint trên component**
  - Run: `cd frontend; pnpm exec prettier --write src/features/achievements/components/student-application-stepper/ui/stepper-form.tsx`
  - Run: `cd frontend; pnpm exec eslint src/features/achievements/components/student-application-stepper/ui/stepper-form.tsx --quiet`
  - Expected: 0 errors.

---

### Task 3: Tối ưu Top Actions & Reviewer Comment Popover (`stepper-top-actions.tsx`)

**Files:**
- Modify: `frontend/src/features/achievements/components/student-application-stepper/ui/stepper-top-actions.tsx:73-213`

**Interfaces:**
- Consumes: `application`, `reviewerComment`, `statusPresentation`, `canReapply`, `onReapply`
- Produces: Layout đầu trang co giãn tự nhiên và popup nhận xét giới hạn `max-w-[calc(100vw-32px)]`

- [x] **Step 1: Cập nhật bố cục top actions và popup nhận xét**
  - Điều chỉnh container: `flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3`.
  - Trong popup nhận xét của giảng viên (`showReviewerComment`):
    - Đặt class `max-w-[calc(100vw-32px)] sm:max-w-md w-80 sm:w-96 right-0 sm:right-auto left-0 sm:left-auto`.
    - Thêm `break-words` cho phần nhận xét để nội dung dài không làm vỡ hộp thoại.
  - Đảm bảo các nút tương tác đạt chiều cao tối thiểu 36-40px.

- [x] **Step 2: Chạy kiểm tra định dạng và lint trên component**
  - Run: `cd frontend; pnpm exec prettier --write src/features/achievements/components/student-application-stepper/ui/stepper-top-actions.tsx`
  - Run: `cd frontend; pnpm exec eslint src/features/achievements/components/student-application-stepper/ui/stepper-top-actions.tsx --quiet`
  - Expected: 0 errors.

---

### Task 4: Tối ưu Bộ xem trước tài liệu trong Stepper Review (`stepper-review.tsx`)

**Files:**
- Modify: `frontend/src/features/achievements/components/student-application-stepper/ui/stepper-review.tsx:180-265`

**Interfaces:**
- Consumes: `previewDoc`, `onPreviewDocChange`, `onExportPdf`, `isExportingPdf`
- Produces: Thanh chuyển đổi tài liệu full-width trên mobile và đệm khung giấy A4 linh hoạt

- [x] **Step 1: Cập nhật responsive cho màn hình kiểm tra & nộp hồ sơ**
  - Thanh chuyển đổi tài liệu ("Đơn xin xét tuyển" / "Kế hoạch học tập"):
    - Trên mobile (`< 640px`): `w-full grid grid-cols-2`.
    - Trên tablet/desktop (`sm:inline-flex`): giữ nguyên bố cục hàng ngang.
  - Nhóm nút tải PDF: `w-full sm:w-auto` trên mobile để người dùng thao tác dễ dàng.
  - Khung bao bọc giấy A4: Điều chỉnh padding từ `p-6 sm:p-10` thành `p-3.5 sm:p-6 md:p-10` để văn bản đơn không bị chèn ép trên màn hình điện thoại 360px–390px.

- [x] **Step 2: Chạy kiểm tra định dạng và lint trên component**
  - Run: `cd frontend; pnpm exec prettier --write src/features/achievements/components/student-application-stepper/ui/stepper-review.tsx`
  - Run: `cd frontend; pnpm exec eslint src/features/achievements/components/student-application-stepper/ui/stepper-review.tsx --quiet`
  - Expected: 0 errors.

---

### Task 5: Xác thực Toàn diện các Gate CI/CD

- [x] **Step 1: Kiểm tra Prettier code formatting**
  - Run: `cd frontend; pnpm format:check`
  - Expected: All matched files use Prettier code style!

- [x] **Step 2: Kiểm tra ESLint**
  - Run: `cd frontend; pnpm lint`
  - Expected: 0 errors.

- [x] **Step 3: Kiểm tra TypeScript Types**
  - Run: `cd frontend; pnpm typecheck`
  - Expected: Exited with code 0.

- [x] **Step 4: Kiểm tra Next.js Production Build**
  - Run: `cd frontend; $env:NEXT_PUBLIC_APP_URL="https://kstn.fit.iuh.edu.vn"; pnpm build`
  - Expected: Compiled successfully & static pages generated.
