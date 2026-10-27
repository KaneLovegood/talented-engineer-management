# Mobile Responsive Foundations Implementation Plan (Phase 1)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Triển khai pattern Adaptive Hybrid (Desktop: Table, Mobile: Cards) cho các trang danh sách dữ liệu cốt lõi của sinh viên nhằm tối ưu hoàn toàn trải nghiệm di động mà không gây cuộn ngang.

**Architecture:** Tách biệt hiển thị theo breakpoint chuẩn Tailwind `md` (768px): giữ nguyên cấu trúc table trên màn hình rộng (`hidden md:block` / `hidden md:table`), bổ sung danh sách thẻ dọc độc lập trên mobile (`block md:hidden`). Mỗi thẻ bao gồm header (tiêu đề + badge), body (metadata), và footer (hành động chạm với touch target >= 40px).

**Tech Stack:** Next.js 16 (App Router), React 19, Tailwind CSS 4, Lucide React, TanStack Query.

**Spec:** `docs/superpowers/specs/2026-10-27-mobile-responsive-foundations-design.md`

## Global Constraints

- Mỗi file mã nguồn không vượt quá 500 dòng code (trừ trường hợp file cũ đã dài từ trước nhưng không làm phình to).
- Tuân thủ quy tắc CI/CD-first theo `.github/workflows/ci-cd.yaml` (`format:check`, `lint`, `typecheck`, `build`).
- Không tự ý tạo commit git (để người dùng tự kiểm tra và commit).

## Review Focus

- Empty states: Khi danh sách rỗng, giao diện mobile vẫn hiển thị khung empty state thân thiện.
- Long text truncation: Tên đợt xét tuyển hoặc thành tích quá dài được ngắt dòng hoặc truncate sạch sẽ không làm tràn thẻ.
- Touch target & event bubbling: Các nút thao tác trên thẻ có kích thước >= 40px và gọi `e.stopPropagation()` khi cần.
- Breakpoint boundary: Tại mốc 767px và 768px không bị hiển thị trùng lặp cả table lẫn cards.
- Theme tokens: Sử dụng các semantic tokens đồng bộ (`bg-surface`, `border-line`, `text-fg`, `text-accent`).

---

### Task 1: Adaptive Hybrid cho Danh sách Hồ sơ Xét tuyển (`student-applications-view.tsx`)

**Files:**
- Modify: `frontend/src/features/applications/components/student-applications-view.tsx:230-410`

**Interfaces:**
- Consumes: `applications: StudentApplication[]`, `cycles: ActiveCycle[]`
- Produces: Giao diện bảng trên desktop (`hidden md:block`) và danh sách thẻ trên mobile (`block md:hidden`)

- [x] **Step 1: Thêm giao diện Mobile Cards cho `student-applications-view.tsx`**
  - Trong container `<section>`, bọc `<table>` trong `<div className="hidden md:block overflow-x-auto">`.
  - Thêm `<div className="divide-y divide-slate-100 md:hidden">` hiển thị danh sách `article` thẻ bài khi `applications.length > 0`.
  - Thẻ mobile hiển thị:
    - Tiêu đề đợt xét tuyển (bold, link/touchable).
    - Khoa & Chương trình.
    - Hạn nộp kèm icon `Clock`.
    - Badge trạng thái (`renderStatusBadge(app)`).
    - Nút icon con mắt (`Eye`) để tiếp tục nộp hoặc xem hồ sơ với tooltip và touch target chuẩn.

- [x] **Step 2: Chạy kiểm tra định dạng và lint trên component**
  - Run: `cd frontend; pnpm exec prettier --write src/features/applications/components/student-applications-view.tsx`
  - Run: `cd frontend; pnpm exec eslint src/features/applications/components/student-applications-view.tsx --quiet`
  - Expected: 0 errors.

---

### Task 2: Adaptive Hybrid cho Bảng Hồ sơ gần đây trên Dashboard (`student-dashboard-table.tsx`)

**Files:**
- Modify: `frontend/src/features/dashboard/components/student-dashboard-table.tsx:90-184`

**Interfaces:**
- Consumes: `applications: StudentApplication[]`, `cyclesById: Map<string, ActiveCycle>`
- Produces: Desktop table (`hidden md:block`) và mobile cards (`block md:hidden`)

- [x] **Step 1: Thêm giao diện Mobile Cards cho `student-dashboard-table.tsx`**
  - Bọc `<table>` hiện tại trong `<div className="hidden md:block overflow-x-auto">`.
  - Thêm `<div className="divide-line divide-y md:hidden">` hiển thị các thẻ bài hồ sơ cho mobile:
    - Thẻ là phần tử có thể chạm (`onClick={() => router.push(targetHref)}`).
    - Hiển thị tên đợt xét tuyển, badge trạng thái, timeline ngày nộp/hạn, điểm đánh giá.
    - Hiệu ứng `active:bg-surface-2/60` phản hồi xúc giác khi chạm trên điện thoại.

- [x] **Step 2: Chạy kiểm tra định dạng và lint trên component**
  - Run: `cd frontend; pnpm exec prettier --write src/features/dashboard/components/student-dashboard-table.tsx`
  - Run: `cd frontend; pnpm exec eslint src/features/dashboard/components/student-dashboard-table.tsx --quiet`
  - Expected: 0 errors.

---

### Task 3: Đồng bộ hóa Thao tác trên Mobile Cards của Kho Thành tích (`achievements-list.tsx`)

**Files:**
- Modify: `frontend/src/features/achievements/components/achievements-list.tsx:325-365`

**Interfaces:**
- Consumes: `props.onEdit`, `setDeletingAchievement`, `canUpdateAchievement`, `canDeleteAchievement`
- Produces: 2 nút Chỉnh sửa và Xóa đưa ra ngoài trực tiếp trên thẻ mobile

- [x] **Step 1: Đưa nút Chỉnh sửa & Xóa ra ngoài thẻ mobile**
  - Thay thế `DropdownMenu` 3 chấm trên thẻ mobile (`md:hidden`) bằng 2 nút icon `Pencil` và `Trash2` (tương tự như đã làm trên `AchievementTableRow`).
  - Thêm `onClick={(e) => e.stopPropagation()}` trên cả 2 nút.
  - Đảm bảo touch area tối thiểu 40px.

- [x] **Step 2: Chạy kiểm tra định dạng và lint trên component**
  - Run: `cd frontend; pnpm exec prettier --write src/features/achievements/components/achievements-list.tsx`
  - Run: `cd frontend; pnpm exec eslint src/features/achievements/components/achievements-list.tsx --quiet`
  - Expected: 0 errors.

---

### Task 4: Xác thực Toàn diện các Gate CI/CD

- [x] **Step 1: Kiểm tra Prettier code formatting**
  - Run: `cd frontend; pnpm format:check`
  - Expected: All matched files use Prettier code style!

- [x] **Step 2: Kiểm tra ESLint**
  - Run: `cd frontend; pnpm lint` (hoặc `pnpm exec eslint src --quiet`)
  - Expected: 0 errors.

- [x] **Step 3: Kiểm tra TypeScript Types**
  - Run: `cd frontend; pnpm typecheck`
  - Expected: Exited with code 0.

- [x] **Step 4: Kiểm tra Next.js Production Build**
  - Run: `cd frontend; $env:NEXT_PUBLIC_APP_URL="https://kstn.fit.iuh.edu.vn"; pnpm build`
  - Expected: Compiled successfully & static pages generated.
