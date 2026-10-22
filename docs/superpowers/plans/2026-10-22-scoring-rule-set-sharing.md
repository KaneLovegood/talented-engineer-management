# Scoring Rule Set Sharing & Access Control Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chuyển đổi toàn bộ cơ chế phân quyền tương tác của Bộ tiêu chí đánh giá (`ScoringRuleSet`) sang mô hình chia sẻ linh hoạt theo phong cách Google Drive (lưu `editorCodes`, `commenterCodes` theo mã định danh `institutionalCode`, 2 cờ `canAnyoneEdit`, `canAnyoneComment`, sao chép link, gửi yêu cầu quyền truy cập qua thông báo & email, và chặn tuyệt đối sinh viên).

**Architecture:**
- **Dữ liệu & Quyền:** `ScoringRuleSetEntity` mở rộng thêm `editorCodes: string[]`, `commenterCodes: string[]`, `canAnyoneEdit: boolean`, `canAnyoneComment: boolean`. Gán quyền bằng `institutionalCode` (bất biến).
- **Phạm vi hiển thị (`publicationScope`):** Cấp Ngành, Khoa, Toàn trường chỉ dùng làm bộ lọc hiển thị (visible) trong thư viện, không tự động trao quyền sửa/bình luận.
- **Bảo mật & Guard:** Chặn hoàn toàn sinh viên (`STUDENT`) ở cả Backend (`assertRuleSetViewer` ném `403 Forbidden`) và Frontend (`AccessDeniedView`).
- **Workflow yêu cầu quyền:** Người xem (cán bộ/giảng viên) có nút gửi yêu cầu; hệ thống tạo `ScoringRuleSetAccessRequestEntity`, bắn thông báo In-app và gửi Email qua `MailerService` đến tác giả; tác giả duyệt sẽ tự động thêm `institutionalCode` vào danh sách.
- **UI:** Hộp thoại chia sẻ phong cách Google Drive tái hiện đầy đủ: tìm kiếm người dùng (email, tên, mã định danh), danh sách người có quyền, cấu hình quyền chung, duyệt yêu cầu chờ, và sao chép đường liên kết.

**Tech Stack:** NestJS, Mongoose, TypeScript, Nodemailer, Next.js (App Router), React 19, TanStack Query, Tailwind CSS, Lucide icons, Vitest.

**Spec:** [spec.md](file:///C:/Users/nhocn/.gemini/antigravity-cli/brain/b3e1fabc-91b3-463d-b73b-c1c63398f3ff/spec.md)

## Global Constraints

- **CI/CD-first:** Tuân thủ quy định `.github/workflows/ci-cd.yaml`:
  - `pnpm format:check`
  - `pnpm lint`
  - `pnpm typecheck`
  - `pnpm test` (vitest)
- **Quy tắc độ dài file code:** File code tối đa 500 dòng code. Các file dài phải được phân tách thành service/component nhỏ gọn.
- **Quy tắc Git:** Tuyệt đối không commit bất kỳ thay đổi nào. Để người dùng tự commit.
- **Bảo mật vai trò:** Sinh viên (`STUDENT`) không được phép xem, gửi yêu cầu, hay tương tác vào bộ tiêu chí.

## Review Focus

1. Người dùng đổi email trong tương lai không làm mất quyền (đã đảm bảo nhờ lưu `institutionalCode`).
2. Sinh viên đăng nhập cố tình mở link trực tiếp `/dashboard/scoring-criteria/[id]` hoặc gọi API backend phải bị chặn `403` ngay lập tức.
3. Cờ `canAnyoneEdit === true` hoặc `canAnyoneComment === true` cho phép mọi cán bộ/giảng viên thao tác mà không cần duyệt từng người, nhưng sinh viên vẫn bị chặn.
4. Tác giả duyệt yêu cầu truy cập thì `institutionalCode` của người yêu cầu được thêm vào mảng tương ứng, đồng thời trạng thái chuyển thành `APPROVED`.
5. Khi sao chép đường link và gửi cho đồng nghiệp, đồng nghiệp mở lên có thể xem hoặc thấy nút gửi yêu cầu quyền sửa/bình luận tương ứng.

---

## Tasks

### Task 1: Backend - Schema & Entity Updates cho ScoringRuleSet & AccessRequest

**Files:**
- Modify: `backend/src/scoring/schemas/scoring-set.schema.ts`
- Create: `backend/src/scoring/schemas/scoring-set-access-request.schema.ts`
- Modify: `backend/src/scoring/scoring.module.ts`
- Create: `backend/src/scoring/dto/sharing-rule-set.dto.ts`
- Create: `backend/src/scoring/dto/rule-set-access-request.dto.ts`

- [x] **Step 1: Cập nhật `scoring-set.schema.ts` thêm 4 trường phân quyền**
- [x] **Step 2: Tạo `scoring-set-access-request.schema.ts` với đầy đủ indexes**
- [x] **Step 3: Tạo các DTO chia sẻ và yêu cầu truy cập trong `backend/src/scoring/dto/`**
- [x] **Step 4: Đăng ký schema mới trong `scoring.module.ts`**

---

### Task 2: Backend - Logic Phân Quyền & Strict Student Guard

**Files:**
- Modify: `backend/src/scoring/services/scoring-access.ts`
- Create: `backend/src/scoring/services/scoring-access.spec.ts`

- [x] **Step 1: Viết unit test trong `scoring-access.spec.ts` kiểm thử mọi kịch bản (sinh viên, owner, editorCode, commenterCode, canAnyone flags)**
- [x] **Step 2: Cập nhật `scoring-access.ts` để pass tất cả unit tests**
- [x] **Step 3: Chạy test và xác nhận kết quả pass**

---

### Task 3: Backend - Dịch Vụ Chia Sẻ & Yêu Cầu Quyền Truy Cập

**Files:**
- Create: `backend/src/scoring/services/scoring-sharing.service.ts`
- Create: `backend/src/scoring/services/scoring-sharing.service.spec.ts`
- Modify: `backend/src/scoring/scoring.controller.ts`
- Modify: `backend/src/scoring/scoring.module.ts`

- [x] **Step 1: Tạo `scoring-sharing.service.ts` và triển khai các phương thức nghiệp vụ**
- [x] **Step 2: Viết unit tests cho `scoring-sharing.service.spec.ts`**
- [x] **Step 3: Khai báo routes tương ứng trong `scoring.controller.ts`**
- [x] **Step 4: Chạy tests kiểm tra luồng API**

---

### Task 4: Backend - Tìm Kiếm Người Dùng Chia Sẻ & Email/Thông Báo Kép

**Files:**
- Modify: `backend/src/users/users.controller.ts`
- Modify: `backend/src/users/users.service.ts`
- Modify: `backend/src/notifications/lib/notification-templates.ts`
- Modify: `backend/src/notifications/notification.schema.ts`
- Modify: `backend/src/scoring/services/scoring-sharing.service.ts`

- [x] **Step 1: Triển khai endpoint `GET /users/search-share` có bộ lọc loại trừ sinh viên**
- [x] **Step 2: Thêm notification & email templates trong `notification-templates.ts`**
- [x] **Step 3: Tích hợp gửi thông báo kép trong `scoring-sharing.service.ts`**

---

### Task 5: Frontend - API Client, Types & Queries

**Files:**
- Create: `frontend/src/features/scoring/types/scoring-sharing.types.ts`
- Create: `frontend/src/features/scoring/api/scoring-sharing.api.ts`
- Create: `frontend/src/features/scoring/hooks/scoring-sharing.queries.ts`
- Modify: `frontend/src/features/scoring/types/scoring.types.ts`
- Modify: `frontend/src/features/scoring/api/scoring.api.ts`

- [x] **Step 1: Định nghĩa types trong `scoring-sharing.types.ts`**
- [x] **Step 2: Viết các hàm gọi API trong `scoring-sharing.api.ts`**
- [x] **Step 3: Định nghĩa query options và mutations trong `scoring-sharing.queries.ts`**

---

### Task 6: Frontend - Hộp Thoại Chia Sẻ Kiểu Google Drive

**Files:**
- Create: `frontend/src/features/scoring/components/scoring-criteria/dialogs/scoring-rule-set-share-modal.tsx`
- Create: `frontend/src/features/scoring/components/scoring-criteria/dialogs/scoring-rule-set-share-sections.tsx`
- Create: `frontend/src/features/scoring/components/scoring-criteria/dialogs/scoring-rule-set-share-modal.test.tsx`
- Create: `frontend/src/features/scoring/scoring-sharing.test.ts`

- [x] **Step 1: Xây dựng component `scoring-rule-set-share-modal.tsx` và trích xuất subcomponents**
- [x] **Step 2: Viết test component kiểm thử tương tác copy link, thêm người, đổi quyền**

---

### Task 7: Frontend - Tích Hợp Chi Tiết Tiêu Chí, Nút Yêu Cầu Quyền & Student Guard

**Files:**
- Create: `frontend/src/features/scoring/components/scoring-criteria/dialogs/request-access-dialog.tsx`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/views/scoring-criteria-view.tsx`
- Modify: `frontend/src/components/layout/access-denied.tsx`

- [x] **Step 1: Tạo `request-access-dialog.tsx`**
- [x] **Step 2: Thêm Student Guard và các nút Chia sẻ / Xin quyền trong `scoring-criteria-view.tsx`**
- [x] **Step 3: Đảm bảo sidebar và route guard chặn sinh viên truy cập**

---

### Task 8: Kiểm Thử Toàn Diện & Rà Soát CI/CD

**Files:**
- Toàn bộ các files đã tạo / chỉnh sửa trong Task 1 - 7.

- [x] **Step 1: Kiểm tra độ dài các file code ($\le 500$ dòng)**
- [x] **Step 2: Chạy unit tests liên quan đến phân quyền và chia sẻ tiêu chí**
- [x] **Step 3: Báo cáo kết quả hoàn thành cho người dùng**
