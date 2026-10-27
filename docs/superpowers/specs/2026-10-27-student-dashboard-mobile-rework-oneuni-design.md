# Thiết kế Kỹ thuật: Rework Giao diện Mobile Dashboard Sinh viên (Phong cách OneUni)

## 1. Bối cảnh & Mục tiêu

- **Bối cảnh:**
  - Trang Tổng quan sinh viên trên giao diện di động (`/dashboard`, file [student-dashboard-content.tsx](file:///D:/HOC/NAM4/KHOA-LUAN/Talented-Engineer-Management/frontend/src/features/dashboard/components/student-dashboard-content.tsx) và [student-dashboard-banners.tsx](file:///D:/HOC/NAM4/KHOA-LUAN/Talented-Engineer-Management/frontend/src/features/dashboard/components/student-dashboard-banners.tsx)) đang gặp các vấn đề lớn về trải nghiệm người dùng trên thiết bị di động:
    1. Hero banner KSTN màu xanh đậm chiếm gần 50% chiều cao màn hình chỉ để hiển thị văn bản quảng bá chung, đẩy toàn bộ dữ liệu học vụ xuống dưới nếp gấp màn hình (below the fold).
    2. Các nút hành động bị chia cắt phân mảnh: 2 nút nhỏ ở đầu trang (`Minh chứng`, `Đợt xét tuyển`), 2 liên kết dạng dòng ở card `Điều hướng nhanh`.
    3. Thiếu thanh điều hướng cố định chân trang (Bottom Navigation Bar), buộc sinh viên phải bấm mở ngăn kéo drawer hamburger cho mọi thao tác chuyển trang.
- **Mục tiêu:**
  - Tái cấu trúc toàn diện giao diện di động của Sinh viên dựa trên triết lý **Utility-first / Academic Management** trong [OneUni UI Research & Implementation Guide](file:///D:/HOC/NAM4/KHOA-LUAN/Talented-Engineer-Management/docs/oneuni-ui-style/README.md).
  - Tối ưu tầm nhìn màn hình đầu tiên (Above-the-fold): sinh viên vào app là thấy ngay lời chào cá nhân hóa + tình trạng học vụ thực tế (đợt tuyển đang mở kèm nút "Đi đến" trực tiếp).
  - Cung cấp **Lưới phím tắt 4 cột (Feature Grid)** trực quan cho 4 chức năng cốt lõi: Đợt tuyển, Hồ sơ của tôi, Minh chứng, Lớp của tôi.
  - Xây dựng thanh điều hướng chân trang cố định trên mobile (**`MobileBottomNav`** 4 mục) cho toàn bộ shell dashboard.
  - Giữ nguyên trải nghiệm bảng dữ liệu chuyên nghiệp và sidebar trên màn hình máy tính (Desktop >= 1024px).

---

## 2. Kiến trúc & Phân rã Component

### 2.1 Mobile Bottom Navigation Bar (`MobileBottomNav`)
- **File mới:** `frontend/src/components/layout/mobile-bottom-nav.tsx`
- **Vị trí tích hợp:** `frontend/src/features/dashboard/components/page-shell.tsx` (hiển thị toàn cục trên mobile dưới `<DashboardRouteBoundary>`).
- **Đặc tả hiển thị:**
  - Vị trí: `fixed bottom-0 inset-x-0 z-30 lg:hidden`.
  - Nền kính mờ: `bg-surface/95 backdrop-blur-md border-t border-line`.
  - Vùng an toàn: hỗ trợ `pb-[env(safe-area-inset-bottom)]`, chiều cao chuẩn `h-16`.
- **Cấu hình 4 Tab sinh viên (OneUni Role-based):**
  1. 🏠 **Trang chủ** (`/dashboard`) – Icon `House`
  2. 📅 **Đợt tuyển** (`/dashboard/cycles`) – Icon `CalendarRange`
  3. 🏅 **Minh chứng** (`/dashboard/achievements`) – Icon `FileBadge`
  4. 👤 **Cá nhân** (`/dashboard/profile`) – Icon `User`
- **Trạng thái:**
  - Active: `text-accent font-semibold`, nền `bg-accent-soft/50` dạng capsule nhẹ.
  - Inactive: `text-fg-muted hover:text-fg text-[11px]`.
  - Touch target >= 48×48px.

### 2.2 Thẻ Chào mừng & Tình trạng Học vụ (`StudentWelcomeStatusCard`)
- **Vị trí:** Thay thế cho khối Hero Banner marketing hiện tại trong `student-dashboard-banners.tsx`.
- **Đặc tả hiển thị:**
  - Tone màu: Nền xanh IUH Navy (`bg-accent text-accent-on rounded-2xl p-4 sm:p-6`), họa tiết chìm nhẹ.
  - **Lời chào (Header):** Avatar + Họ tên sinh viên + Lời chào ngắn ("Xin chào, Khang Lê").
  - **Tình trạng học vụ theo thời gian thực (Real-time Status Box):** Khối nền sáng mờ tương phản cao (`bg-white/10 backdrop-blur-xs rounded-xl p-3 sm:p-4 mt-3`):
    - *Nếu có đợt xét tuyển đang mở:* Hiển thị tên đợt tuyển + hạn nộp hồ sơ kèm **1 nút "Đi đến" trực tiếp** (link tới `/dashboard/cycles` hoặc đợt mở), không chia tách rườm rà.
    - *Nếu có hồ sơ cần bổ sung:* Hiển thị cảnh báo màu vàng kèm nút đi đến hồ sơ để bổ sung ngay.
    - *Nếu đang có hồ sơ chờ duyệt:* Thông báo tiến độ hồ sơ đang được hội đồng xem xét.
    - *Nếu không có đợt tuyển nào:* Hiển thị hướng dẫn chuẩn bị minh chứng thành tích cá nhân.

### 2.3 Lưới Phím tắt Chức năng 4 cột (`StudentFeatureGrid`)
- **Vị trí:** Đặt ngay dưới Welcome Card trong khu vực Dashboard sinh viên.
- **Đặc tả hiển thị:**
  - Card nền trắng bo góc `16px` (`bg-surface rounded-2xl border border-line p-3.5 sm:p-5 shadow-xs`).
  - Lưới 4 cột đều nhau `grid grid-cols-4 gap-2 sm:gap-4`.
  - 4 phím tắt học vụ:
    1. 📅 **Đợt tuyển** (`/dashboard/cycles`): Icon ô tròn `bg-blue-50 text-blue-600`, nhãn "Đợt tuyển".
    2. 📋 **Hồ sơ của tôi** (`/dashboard/applications`): Icon ô tròn `bg-emerald-50 text-emerald-600`, nhãn "Hồ sơ của tôi".
    3. 🎖️ **Minh chứng** (`/dashboard/achievements`): Icon ô tròn `bg-amber-50 text-amber-600`, nhãn "Minh chứng".
    4. 👥 **Lớp của tôi** (`/dashboard/my-class`): Icon ô tròn `bg-indigo-50 text-indigo-600`, nhãn "Lớp của tôi".
  - Hiệu ứng chạm: `active:scale-95 transition-transform`, nhãn chữ tiếng Việt 2 dòng căn giữa `text-xs leading-tight font-medium`.

### 2.4 Cải tiến Danh sách "Hồ sơ xét tuyển của tôi" (`StudentDashboardTable`)
- **Vị trí:** Đưa lên ngay dưới Feature Grid.
- **Đặc tả hiển thị:**
  - Header section có tiêu đề rõ ràng + số lượng hồ sơ + nút liên kết "Xem tất cả >" dẫn tới `/dashboard/applications` theo chuẩn `SectionHeader` OneUni.
  - Trên mobile: Danh sách thẻ bo góc có vạch màu trạng thái OneUni (`Đạt`, `Chờ duyệt`, `Bổ sung`, `Bản nháp`), chạm cả thẻ để mở chi tiết.
  - Trên desktop (`md:block` / `lg:block`): Giữ nguyên bảng dữ liệu đa cột hiện tại.

---

## 3. Thứ tự hiển thị trên Mobile vs Desktop

```text
MOBILE (< 1024px):
┌────────────────────────────────────────────────────────┐
│ 1. DashboardHeader (Logo, Chuông, Avatar)              │
├────────────────────────────────────────────────────────┤
│ 2. StudentWelcomeStatusCard (Nền Navy, Lời chào,       │
│    Tình trạng đợt mở kèm nút "Đi đến")                 │
├────────────────────────────────────────────────────────┤
│ 3. StudentFeatureGrid (Lưới 4 ô icon tròn)             │
│    [Đợt tuyển]  [Hồ sơ tôi]  [Minh chứng]  [Lớp tôi]  │
├────────────────────────────────────────────────────────┤
│ 4. SectionHeader "Hồ sơ xét tuyển của tôi"             │
│    + Danh sách thẻ hồ sơ rút gọn                       │
├────────────────────────────────────────────────────────┤
│ 5. MobileBottomNav (Cố định đáy: 4 Tab)                │
└────────────────────────────────────────────────────────┘

DESKTOP (>= 1024px):
- Sidebar trái giữ nguyên.
- Main layout có max-width 1440px.
- WelcomeStatusCard hiển thị dạng ngang tinh tế.
- FeatureGrid hiển thị dạng thanh chức năng nhanh.
- Bảng dữ liệu hồ sơ đầy đủ các cột (Tên đợt, Khoa, Hạn nộp, Điểm, Trạng thái).
- MobileBottomNav tự động ẩn (`lg:hidden`).
```

---

## 4. Danh sách các File ảnh hưởng

1. **Tạo mới:** `frontend/src/components/layout/mobile-bottom-nav.tsx` (Thanh điều hướng chân trang 4 tab trên mobile).
2. **Cập nhật:** `frontend/src/features/dashboard/components/page-shell.tsx` (Tích hợp `MobileBottomNav`).
3. **Cập nhật:** `frontend/src/features/dashboard/components/student-dashboard-banners.tsx` (Rework thành `StudentWelcomeStatusCard` & `StudentFeatureGrid`).
4. **Cập nhật:** `frontend/src/features/dashboard/components/student-dashboard-content.tsx` (Tinh gọn PageHeader trên mobile, sắp xếp thứ tự hiển thị, padding chân trang `pb-28`).
5. **Cập nhật:** `frontend/src/features/dashboard/components/student-dashboard-table.tsx` (Bổ sung SectionHeader "Xem tất cả >" chuẩn OneUni).

---

## 5. Kế hoạch Kiểm thử & Quy chuẩn CI/CD

Trước khi hoàn tất, bắt buộc chạy và xác nhận 100% xanh các lệnh trong `.github/workflows/ci-cd.yaml` tại thư mục `frontend`:
1. `pnpm format:check` — Định dạng mã nguồn chuẩn Prettier.
2. `pnpm lint` — Không có lỗi ESLint.
3. `pnpm typecheck` — TypeScript không có lỗi kiểu.
4. `pnpm build` — Next.js build thành công.
5. Kiểm tra visual responsive trên các breakpoint: `375px`, `430px`, `768px`, `1280px`.
