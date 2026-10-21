# Remove Coordinator Assignment Flow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chuyển toàn bộ luồng phân công/ủy quyền Người phụ trách về trang tập trung "Quản lý Người phụ trách", đồng thời xóa hoàn toàn chức năng gắn Người phụ trách khỏi các màn hình Tạo & Chi tiết Chương trình (Program) và Bộ tiêu chí đánh giá (Scoring Criteria).

**Architecture:** 
- Trang quản lý Người phụ trách (`/dashboard/coordinators`) đảm nhiệm toàn bộ việc chỉ định giảng viên phụ trách chương trình KSTN và phân quyền bộ tiêu chí qua `AddCoordinatorDialog` và `CoordinatorAssignmentDialog`.
- Loại bỏ hoàn toàn UI, state, query và logic đồng bộ người phụ trách khỏi `ProgramCreateView`, `ProgramDetailView` (và các hook phụ trợ), cùng `RuleSetSetup`.
- Gỡ bỏ 2 dialog không còn sử dụng: `CoordinatorModal` (programs) và `SelectCoordinatorsDialog` (scoring).

**Tech Stack:** Next.js (App Router), React 19, TypeScript, TanStack Query, Tailwind CSS, Lucide icons, Vitest.

**Spec:** Yêu cầu từ người dùng:
1. "đổi luồng, user giờ đây sẽ uỷ quyền cho người phụ trách qua trang này (`Quản lý Người phụ trách`)"
2. "Ở [Ảnh 2: Tạo chương trình mới] và [Ảnh 3: Tạo bộ tiêu chí mới] hãy xoá đi chức năng gắn thêm người phụ trách"
3. Xác nhận xóa luôn ở trang Chi tiết chương trình và Chi tiết bộ tiêu chí.

## Global Constraints

- **CI/CD-first:** Kiểm tra và tuân thủ các gate từ `.github/workflows/ci-cd.yaml`:
  - `pnpm format:check`
  - `pnpm lint`
  - `pnpm typecheck`
  - `pnpm build`
  - `pnpm test` (vitest)
- **Quy tắc độ dài file code:** File code không được vượt quá 500 dòng code (trừ trường hợp file cũ đã dài sẵn nhưng mục tiêu là giảm tải tối đa và đưa về dưới 500 dòng nếu có thể).
- **Quy tắc Git:** Tuyệt đối không commit bất kỳ thay đổi nào. Để người dùng tự commit.

---

## Tasks

### Task 1: Loại bỏ gán Người phụ trách ở màn hình Tạo chương trình mới (Ảnh 2)

**Files:**
- Modify: `frontend/src/features/programs/components/program-create-view.tsx`

**Chi tiết thay đổi:**
- Bỏ import:
  - `CoordinatorModal` từ `@/features/programs/components/coordinator-modal`
  - `assignCoordinatorDelegation` từ `@/features/users/api/users.api`
  - `coordinatorsQueryOptions` từ `@/features/users/hooks/users.queries`
- Bỏ state & query:
  - `coordinatorsQuery`
  - `assignedCoordinatorIds`
  - `isCoordinatorModalOpen`
  - `availableCoordinators`
  - `selectedCoordinators`
- Bỏ logic gọi API gán coordinator delegation trong `mutation.onSuccess` / `handleSubmit`.
- Bỏ UI Card "NGƯỜI PHỤ TRÁCH" (Section 3 trong cột phải của form).
- Bỏ `<CoordinatorModal ... />` ở cuối component.

- [ ] **Step 1: Cập nhật `program-create-view.tsx` loại bỏ toàn bộ import, state, effects và UI gán người phụ trách**
- [ ] **Step 2: Kiểm tra layout của cột phải trong `program-create-view.tsx` đảm bảo cân đối, đẹp mắt**
- [ ] **Step 3: Chạy Typecheck trên frontend để đảm bảo không còn lỗi liên quan**

---

### Task 2: Loại bỏ gán Người phụ trách ở màn hình Chi tiết chương trình (Program Detail)

**Files:**
- Modify: `frontend/src/features/programs/components/program-detail/ui/program-side-sections.tsx`
- Modify: `frontend/src/features/programs/components/program-detail-view.tsx`
- Modify: `frontend/src/features/programs/components/program-detail/hooks/use-program-detail-save.ts`
- Modify: `frontend/src/features/programs/components/program-detail/hooks/use-program-detail-form.ts`
- Modify: `frontend/src/features/programs/components/program-detail/hooks/use-program-detail-data.ts`
- Delete: `frontend/src/features/programs/components/coordinator-modal.tsx`

**Chi tiết thay đổi:**
- `program-side-sections.tsx`: Xóa Section 3 (Coordinators) và các props tương ứng (`assignedCoordinators`, `currentEditCoordinators`, `onOpenCoordinatorModal`, `onRemoveCoordinator`).
- `program-detail-view.tsx`: Xóa `<CoordinatorModal />`, import `CoordinatorModal` và các props coordinator truyền vào `ProgramSideSections`.
- `use-program-detail-save.ts`: Xóa logic đồng bộ delegation (`assignCoordinatorDelegation`) và các argument coordinator không còn dùng.
- `use-program-detail-form.ts`: Xóa state `assignedCoordinatorIds`, `isCoordinatorModalOpen`, `availableCoordinators`, `currentEditCoordinators`.
- `use-program-detail-data.ts`: Xóa `coordinatorsQuery` và `assignedCoordinators` khỏi return object.
- Xóa file `coordinator-modal.tsx`.

- [ ] **Step 1: Xóa Section 3 và props thừa trong `program-side-sections.tsx`**
- [ ] **Step 2: Dọn dẹp `use-program-detail-save.ts`, `use-program-detail-form.ts`, `use-program-detail-data.ts`**
- [ ] **Step 3: Cập nhật `program-detail-view.tsx`**
- [ ] **Step 4: Xóa `coordinator-modal.tsx`**
- [ ] **Step 5: Chạy Typecheck xác nhận toàn bộ luồng program-detail sạch lỗi**

---

### Task 3: Loại bỏ gán Người phụ trách ở màn hình Tạo & Chi tiết Bộ tiêu chí (Ảnh 3)

**Files:**
- Modify: `frontend/src/features/scoring/components/scoring-criteria/setup/rule-set-setup.tsx`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/setup/rule-set-setup.test.tsx`
- Delete: `frontend/src/features/scoring/components/scoring-criteria/dialogs/select-coordinators-dialog.tsx`

**Chi tiết thay đổi:**
- `rule-set-setup.tsx`:
  - Bỏ import `SelectCoordinatorsDialog`, `ruleSetCoordinatorsQueryOptions`.
  - Bỏ state `assignedCoordinators`, `isSelectCoordinatorsOpen`, `initialCoordinatorsQuery`.
  - Bỏ `allowedCoordinatorIds` (hoặc không truyền `allowedCoordinatorIds` khi tạo / cập nhật).
  - Bỏ Card 2: "PHÂN QUYỀN NGƯỜI PHỤ TRÁCH" trong JSX.
  - Cột phải giữ lại Card 1: "Cấu hình loại đánh giá & phạm vi" gọn gàng, vừa vặn.
  - Bỏ `<SelectCoordinatorsDialog ... />` ở cuối component.
  - Đảm bảo độ dài file `rule-set-setup.tsx` giảm xuống dưới 500 dòng code.
- `rule-set-setup.test.tsx`:
  - Xóa mock `SelectCoordinatorsDialog` và `ruleSetCoordinatorsQueryOptions`.
- Xóa file `select-coordinators-dialog.tsx`.

- [ ] **Step 1: Cập nhật `rule-set-setup.tsx` loại bỏ UI và logic phân quyền người phụ trách**
- [ ] **Step 2: Cập nhật unit test `rule-set-setup.test.tsx` và chạy vitest test**
- [ ] **Step 3: Xóa file `select-coordinators-dialog.tsx`**
- [ ] **Step 4: Kiểm tra số dòng code của `rule-set-setup.tsx` (< 500 dòng)**

---

### Task 4: Chạy toàn bộ CI/CD Gates để xác thực và hoàn thiện

**Command Gates:**
- `cd frontend && pnpm format:check` (hoặc chạy format nếu có chênh lệch format)
- `cd frontend && pnpm lint`
- `cd frontend && pnpm typecheck`
- `cd frontend && pnpm test`
- `cd frontend && pnpm build`

- [ ] **Step 1: Chạy Format Check & Lint**
- [ ] **Step 2: Chạy Typecheck**
- [ ] **Step 3: Chạy Test**
- [ ] **Step 4: Chạy Build**
- [ ] **Step 5: Kiểm tra git status (không commit)**
