# Student Dashboard Mobile Rework (OneUni Style) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tái cấu trúc toàn diện giao diện di động của Cổng sinh viên (`/dashboard`) theo phong cách OneUni: bổ sung thanh điều hướng chân trang 4 tab (`MobileBottomNav`), thay thế Hero banner cồng kềnh bằng thẻ chào mừng & tình trạng học vụ tinh gọn (`StudentWelcomeStatusCard`) có nút "Đi đến" trực tiếp, bố trí lưới phím tắt 4 cột (`StudentFeatureGrid`) và nâng danh sách hồ sơ lên vị trí dễ quan sát.

**Architecture:** 
1. **Shell Navigation:** Tạo `MobileBottomNav` cố định ở chân trang (`fixed bottom-0 inset-x-0 z-30 lg:hidden`) tích hợp trong `DashboardPageShell`, hỗ trợ vùng an toàn di động (`safe-area-inset-bottom`) và theo dõi active tab thông qua `usePathname()`.
2. **Dashboard Content:** Rework `student-dashboard-banners.tsx` thành cụm Welcome Card (lời chào + avatar + tình trạng đợt mở kèm nút "Đi đến") và Feature Grid 4 cột (Đợt tuyển, Hồ sơ của tôi, Minh chứng, Lớp của tôi).
3. **Data List & Page Layout:** Cập nhật `student-dashboard-content.tsx` và `student-dashboard-table.tsx` để tối ưu thứ tự hiển thị, bổ sung link "Xem tất cả >" chuẩn OneUni, loại bỏ các nút thừa phân mảnh và tăng padding bottom (`pb-28 lg:pb-12`) tránh bị che khuất.

**Tech Stack:** Next.js 16 (App Router), React 19, Tailwind CSS 4, Lucide React, TanStack Query.

**Spec:** `docs/superpowers/specs/2026-10-27-student-dashboard-mobile-rework-oneuni-design.md`

## Global Constraints

- Mỗi file mã nguồn không vượt quá 500 dòng code (chia nhỏ component nếu cần).
- Tuân thủ nghiêm ngặt CI/CD-first rule theo `.github/workflows/ci-cd.yaml` (`format:check`, `lint`, `typecheck`, `build`).
- Sử dụng semantic tokens có sẵn trong `globals.css` (`bg-surface`, `bg-accent`, `text-accent`, `border-line`, v.v.), không hardcode màu tùy tiện.
- Đảm bảo touch target >= 44×44px trên mọi nút và liên kết di động.

## Review Focus

- Safe Area Inset: Trên các thiết bị iOS/Android có thanh bar điều hướng hệ thống, `MobileBottomNav` không bị đè và `padding-bottom` của nội dung chính đủ thông thoáng.
- Active Path Highlighting: Tab đang chọn trên Bottom Nav đổi màu đúng theo đường dẫn hiện tại (kể cả khi ở trang con).
- Single Action Button: Thẻ tình trạng đợt tuyển chỉ có 1 nút "Đi đến" trực tiếp (không chia nhỏ xem chi tiết hay nộp).
- Empty & Fallback States: Khi sinh viên chưa có hồ sơ nào hoặc không có đợt tuyển nào mở, giao diện hiển thị fallback thân thiện không lỗi.
- Desktop Regression: Trên màn hình máy tính (`lg:` >= 1024px), Bottom Nav ẩn hoàn toàn, Sidebar và bảng dữ liệu hoạt động bình thường.

---

### Task 1: Xây dựng Mobile Bottom Navigation Bar (`MobileBottomNav`) & Tích hợp Shell

**Files:**
- Create: `frontend/src/components/layout/mobile-bottom-nav.tsx`
- Modify: `frontend/src/features/dashboard/components/page-shell.tsx`

**Interfaces:**
- Consumes: `roleCodes?: readonly RoleCode[]` từ `DashboardPageShell`
- Produces: `MobileBottomNav` component cố định chân màn hình mobile (`fixed bottom-0 inset-x-0 z-30 lg:hidden`) với 4 tab:
  1. Trang chủ (`/dashboard`): `House`
  2. Đợt tuyển (`/dashboard/cycles`): `CalendarRange`
  3. Minh chứng (`/dashboard/achievements`): `FileBadge`
  4. Cá nhân (`/dashboard/profile`): `User`

- [ ] **Step 1: Tạo component `mobile-bottom-nav.tsx`**
  - Viết component `MobileBottomNav({ roleCodes }: MobileBottomNavProps)` sử dụng client component (`'use client'`).
  - Dùng hook `usePathname()` để xác định tab active.
  - Sử dụng class: `fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-line bg-surface/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden shadow-lg`.
  - Mỗi tab render dạng `<Link>` có touch target chuẩn, icon kích thước `size-5`, nhãn text `11px`, active state nổi bật (`text-accent font-semibold`).

- [ ] **Step 2: Tích hợp `MobileBottomNav` vào `page-shell.tsx`**
  - Import `MobileBottomNav` trong `frontend/src/features/dashboard/components/page-shell.tsx`.
  - Đặt `<MobileBottomNav roleCodes={user.roleCodes} />` bên dưới `<DashboardRouteBoundary>`.

- [ ] **Step 3: Kiểm tra format và lint**
  - Run: `cd frontend; pnpm exec prettier --check src/components/layout/mobile-bottom-nav.tsx src/features/dashboard/components/page-shell.tsx`
  - Run: `cd frontend; pnpm exec eslint src/components/layout/mobile-bottom-nav.tsx src/features/dashboard/components/page-shell.tsx --quiet`
  - Expected: PASS (0 errors).

---

### Task 2: Rework `StudentDashboardBanners` thành Welcome Card & Feature Grid OneUni

**Files:**
- Modify: `frontend/src/features/dashboard/components/student-dashboard-banners.tsx`

**Interfaces:**
- Consumes:
  - `user?: { name?: string | null; avatarUrl?: string | null } | null`
  - `activeCycles: ActiveCycle[]`
  - `applications: StudentApplication[]`
- Produces:
  - `StudentWelcomeStatusCard`: Card xanh Navy (`bg-accent text-accent-on rounded-2xl p-4 sm:p-6`) có avatar, lời chào, và khối tình trạng học vụ thực tế kèm duy nhất 1 nút "Đi đến" dẫn tới `/dashboard/cycles` hoặc hồ sơ cần xử lý.
  - `StudentFeatureGrid`: Lưới 4 cột (`grid grid-cols-4 gap-2 sm:gap-4`) gồm 4 phím tắt: Đợt tuyển (Xanh), Hồ sơ của tôi (Xanh lá), Minh chứng (Cam), Lớp của tôi (Tím).

- [ ] **Step 1: Triển khai lại `student-dashboard-banners.tsx`**
  - Nhận props `user`, `activeCycles`, `applications`.
  - Tính toán tình trạng học vụ ưu tiên:
    1. Nếu có hồ sơ cần bổ sung (`status === 'NEEDS_SUPPLEMENT'`) -> Báo cần bổ sung minh chứng kèm nút "Đi đến hồ sơ".
    2. Nếu có đợt tuyển đang mở (`activeCycles.length > 0`) -> Báo tên đợt tuyển, hạn nộp kèm 1 nút duy nhất: `Đi đến đợt tuyển` (`href="/dashboard/cycles"`).
    3. Nếu có hồ sơ đang chờ duyệt -> Báo hồ sơ đang được hội đồng xét duyệt.
    4. Fallback -> Lời chào mừng và nhắc chuẩn bị minh chứng thành tích.
  - Bổ sung section Lưới phím tắt 4 cột (`StudentFeatureGrid`):
    - Đợt tuyển (`/dashboard/cycles`, icon `CalendarRange`, màu xanh dương).
    - Hồ sơ của tôi (`/dashboard/applications`, icon `FileText`, màu xanh lá).
    - Minh chứng (`/dashboard/achievements`, icon `Award`, màu cam hổ phách).
    - Lớp của tôi (`/dashboard/my-class`, icon `Users`, màu tím).

- [ ] **Step 2: Kiểm tra format và lint**
  - Run: `cd frontend; pnpm exec prettier --check src/features/dashboard/components/student-dashboard-banners.tsx`
  - Run: `cd frontend; pnpm exec eslint src/features/dashboard/components/student-dashboard-banners.tsx --quiet`
  - Expected: PASS (0 errors).

---

### Task 3: Tái cấu trúc `StudentDashboardContent` và Section Header của `StudentDashboardTable`

**Files:**
- Modify: `frontend/src/features/dashboard/components/student-dashboard-content.tsx`
- Modify: `frontend/src/features/dashboard/components/student-dashboard-table.tsx`

**Interfaces:**
- Consumes: `StudentDashboardBanners` (truyền `user`, `cycles`, `applications`), `StudentDashboardTable`
- Produces:
  - Thu gọn header trên mobile, bỏ 2 nút nhỏ phân mảnh (`Minh chứng`, `Đợt xét tuyển`).
  - Cập nhật padding bottom `pb-28 lg:pb-12` trong `main` để không bị Bottom Nav che.
  - Thêm link `Xem tất cả >` (`/dashboard/applications`) ở góc phải Section Header của `StudentDashboardTable`.

- [ ] **Step 1: Cập nhật Section Header trong `student-dashboard-table.tsx`**
  - Tại phần header `<div className="flex items-center gap-2.5">`, mở rộng thành flex justify-between:
    - Bên trái: Icon `FileText` + Tiêu đề "Hồ sơ xét tuyển của tôi" + phụ đề.
    - Bên phải: Link `Xem tất cả` (`href="/dashboard/applications"`) kèm icon `ArrowRight` (chuẩn `SectionHeader` OneUni).

- [ ] **Step 2: Cập nhật `student-dashboard-content.tsx`**
  - Tinh gọn `PageHeader` trên mobile: ẩn 2 nút nhỏ thừa (`hidden sm:flex`).
  - Truyền `user`, `cycles`, `applications` vào `StudentDashboardBanners`.
  - Cập nhật className của `<main>`: `className="bg-bg text-fg min-h-dvh pb-28 transition-[padding-left] duration-200 lg:pb-12 lg:pl-(--sidebar-width)"`.

- [ ] **Step 3: Kiểm tra format và lint**
  - Run: `cd frontend; pnpm exec prettier --check src/features/dashboard/components/student-dashboard-content.tsx src/features/dashboard/components/student-dashboard-table.tsx`
  - Run: `cd frontend; pnpm exec eslint src/features/dashboard/components/student-dashboard-content.tsx src/features/dashboard/components/student-dashboard-table.tsx --quiet`
  - Expected: PASS (0 errors).

---

### Task 4: Xác thực Toàn diện các Gate CI/CD của Frontend

**Files:**
- Toàn bộ các files trong `frontend`

- [ ] **Step 1: Chạy `pnpm format:check`**
  - Run: `cd frontend; pnpm format:check`
  - Expected: All matched files use Prettier code style.

- [ ] **Step 2: Chạy `pnpm lint`**
  - Run: `cd frontend; pnpm lint`
  - Expected: 0 errors.

- [ ] **Step 3: Chạy `pnpm typecheck`**
  - Run: `cd frontend; pnpm typecheck`
  - Expected: TypeScript compilation succeeds with 0 errors.

- [ ] **Step 4: Chạy `pnpm build`**
  - Run: `cd frontend; pnpm build`
  - Expected: Next.js build succeeds.
