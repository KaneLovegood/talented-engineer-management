# Kế hoạch thực thi: Phân hệ Bình luận & Tối ưu Phân quyền Bộ tiêu chí

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tối ưu hóa phân quyền bộ tiêu chí bằng cách sử dụng trường `allowedCoordinatorIds` lưu mảng `[{ code, role: 1 | 2 | 3 }]` và xây dựng hoàn chỉnh phân hệ Bình luận (Comments Subsystem) bao gồm MongoDB schema, RESTful APIs, thanh bên nhận xét và khả năng gắn bình luận vào bất kỳ phần tử/tiêu chí nào.

**Architecture:** Tái cấu trúc phân quyền dựa trên đối tượng (Object ACL) trong `allowedCoordinatorIds` với 3 cấp độ (1: View, 2: Comment, 3: Edit), tích hợp collection `scoring_rule_set_comments` lưu trữ chuỗi bình luận kèm phản hồi (threaded replies) và liên kết phần tử (element binding), kết nối giao diện Next.js / React Query với Sidebar trượt và nút toggle trên toolbar.

**Tech Stack:** NestJS, Mongoose, TypeScript, Jest, Next.js (App Router), Tailwind CSS, Lucide Icons, React Query (@tanstack/react-query).

**Spec:** [rule-set-comments-and-permissions-spec.md](file:///C:/Users/nhocn/.gemini/antigravity-cli/brain/d49cdf2b-e24d-4607-a37a-432607230ae7/rule-set-comments-and-permissions-spec.md)

## Global Constraints

- Mỗi file code mới hoặc chỉnh sửa không được vượt quá 500 dòng code.
- Tuyệt đối không tự động commit git (`Do not commit any change. Let user does.`).
- Tuân thủ quy tắc CI/CD-first rule: Kiểm tra đầy đủ `lint`, `typecheck`, `test`, `build` theo [.github/workflows/ci-cd.yaml](file:///D:/HOC/NAM4/KHOA-LUAN/Talented-Engineer-Management/.github/workflows/ci-cd.yaml).

## Review Focus

1. **Khả năng tương thích ngược của `allowedCoordinatorIds`**: Nếu document cũ có `allowedCoordinatorIds` là mảng string `['USER_ID']`, hàm đọc quyền phải xử lý an toàn không gây crash.
2. **Kiểm tra quyền `canComment`**: Cán bộ có quyền `role = 2` (Commenter) hoặc `canAnyoneComment = true` phải được bình luận nhưng không được phép sửa tiêu chí (`canEdit = false`).
3. **Sinh viên tuyệt đối bị chặn**: Tài khoản có role `STUDENT` không bao giờ được phép xem hoặc bình luận bộ tiêu chí xét tuyển.
4. **Quyền xóa bình luận**: Chỉ chính tác giả bình luận hoặc Chủ sở hữu bộ tiêu chí / Quản trị viên hệ thống mới có quyền xóa bình luận.
5. **Hiển thị Badge số lượng bình luận**: Số lượng bình luận trên nút toggle phải cập nhật chính xác (real-time sau khi gửi comment).

---

### Task 1: Tái cấu trúc Schema & Đánh giá Quyền trong Backend

**Files:**
- Modify: `backend/src/scoring/schemas/scoring-set.schema.ts`
- Modify: `backend/src/scoring/services/scoring-access.ts`
- Modify: `backend/src/scoring/services/scoring-access-scope.ts`
- Modify: `backend/src/scoring/services/scoring-access.spec.ts`

**Interfaces:**
- Consumes: `AuthUser`, `ScoringRuleSetEntity`
- Produces: `RuleSetPermissions { canEdit: boolean; canComment: boolean; isOwner: boolean }`, `CollaboratorPermission { code: string; role: 1 | 2 | 3 }`

- [ ] **Step 1: Viết test kiểm tra quyền theo cấu trúc số 1, 2, 3 trong `scoring-access.spec.ts`**

```typescript
it('grants canComment when user has role 2 in allowedCoordinatorIds', () => {
  const user = createStaffUser({ institutionalCode: 'GV002' });
  const ruleSet = {
    ownerMajorHeadId: 'OTHER',
    allowedCoordinatorIds: [{ code: 'GV002', role: 2 }],
  } as any;
  const perms = evaluateRuleSetPermissions(user, ruleSet);
  expect(perms.canComment).toBe(true);
  expect(perms.canEdit).toBe(false);
});

it('grants canEdit and canComment when user has role 3 in allowedCoordinatorIds', () => {
  const user = createStaffUser({ institutionalCode: 'GV003' });
  const ruleSet = {
    ownerMajorHeadId: 'OTHER',
    allowedCoordinatorIds: [{ code: 'GV003', role: 3 }],
  } as any;
  const perms = evaluateRuleSetPermissions(user, ruleSet);
  expect(perms.canEdit).toBe(true);
  expect(perms.canComment).toBe(true);
});
```

- [ ] **Step 2: Chạy test để xác nhận test thất bại**

Run: `pnpm --filter backend test src/scoring/services/scoring-access.spec.ts`
Expected: FAIL do chưa hỗ trợ kiểu object trong `allowedCoordinatorIds`

- [ ] **Step 3: Cập nhật Schema và hàm `evaluateRuleSetPermissions`**

Trong `backend/src/scoring/schemas/scoring-set.schema.ts`:
Định nghĩa `allowedCoordinatorIds` hỗ trợ mảng subdocument `{ code: string, role: 1 | 2 | 3 }` kèm tương thích ngược dạng chuỗi.

Trong `backend/src/scoring/services/scoring-access.ts`:
Cập nhật logic `evaluateRuleSetPermissions` và `assertRuleSetCommenter` theo thứ bậc `role >= 2` cho comment và `role >= 3` cho edit.

Trong `backend/src/scoring/services/scoring-access-scope.ts`:
Cập nhật filter MongoDB:
`{ 'allowedCoordinatorIds.code': userCode }`.

- [ ] **Step 4: Chạy lại test để xác nhận pass**

Run: `pnpm --filter backend test src/scoring/services/scoring-access.spec.ts`
Expected: PASS

---

### Task 2: Cập nhật Service Chia sẻ (`ScoringSharingService`)

**Files:**
- Modify: `backend/src/scoring/dto/sharing-rule-set.dto.ts`
- Modify: `backend/src/scoring/services/scoring-sharing.service.ts`
- Modify: `backend/src/scoring/services/scoring-sharing.service.spec.ts`

**Interfaces:**
- Consumes: `allowedCoordinatorIds: Array<{ code: string, role: 1 | 2 | 3 }>`
- Produces: `RuleSetSharingResponse` với mapping `1 -> 'VIEWER'`, `2 -> 'COMMENTER'`, `3 -> 'EDITOR'`

- [ ] **Step 1: Viết test trong `scoring-sharing.service.spec.ts` cho `allowedCoordinatorIds` mới**

```typescript
it('reads collaborators from allowedCoordinatorIds and maps numeric role to string role', async () => {
  const ruleSet = {
    _id: 'rs-1',
    name: 'demo',
    ownerMajorHeadId: 'owner-1',
    allowedCoordinatorIds: [{ code: 'GV01', role: 2 }],
  } as any;
  // verify getSharing maps GV01 to role COMMENTER
});
```

- [ ] **Step 2: Chạy test để xác nhận fail**

Run: `pnpm --filter backend test src/scoring/services/scoring-sharing.service.spec.ts`

- [ ] **Step 3: Cập nhật `getSharing` và `updateSharing` trong `scoring-sharing.service.ts`**

Chuyển đổi lưu trữ `collaborators` vào `allowedCoordinatorIds`:
- Khi nhận `role: 'VIEWER'` -> lưu `role: 1`.
- Khi nhận `role: 'COMMENTER'` -> lưu `role: 2`.
- Khi nhận `role: 'EDITOR'` -> lưu `role: 3`.

- [ ] **Step 4: Chạy test để xác nhận pass**

Run: `pnpm --filter backend test src/scoring/services/scoring-sharing.service.spec.ts`
Expected: PASS

---

### Task 3: Tạo Schema & DTO cho Bình luận Backend

**Files:**
- Create: `backend/src/scoring/schemas/scoring-comment.schema.ts`
- Create: `backend/src/scoring/dto/create-scoring-comment.dto.ts`
- Create: `backend/src/scoring/dto/reply-scoring-comment.dto.ts`
- Modify: `backend/src/scoring/scoring.module.ts`

**Interfaces:**
- Produces: `ScoringRuleSetCommentEntity`, `CreateScoringCommentDto`, `ReplyScoringCommentDto`

- [ ] **Step 1: Tạo Schema `scoring-comment.schema.ts`**
  Định nghĩa collection `scoring_rule_set_comments` với các trường `ruleSetId`, `versionId`, `targetType`, `targetId`, `targetLabel`, `content`, `author`, `replies` (đảm bảo file < 150 dòng).

- [ ] **Step 2: Tạo DTOs validation**
  Tạo `CreateScoringCommentDto` với `class-validator` (`IsString`, `IsIn(['RULE_SET', 'CRITERION', 'ELEMENT'])`, `MaxLength(2000)`).
  Tạo `ReplyScoringCommentDto` với `content`.

- [ ] **Step 3: Đăng ký Mongoose Schema vào `scoring.module.ts`**

- [ ] **Step 4: Chạy kiểm tra typecheck backend**

Run: `pnpm --filter backend typecheck`
Expected: PASS

---

### Task 4: Tạo Service & Controller cho Bình luận (`ScoringCommentsService`)

**Files:**
- Create: `backend/src/scoring/services/scoring-comments.service.ts`
- Create: `backend/src/scoring/services/scoring-comments.service.spec.ts`
- Create: `backend/src/scoring/scoring-comments.controller.ts`
- Modify: `backend/src/scoring/scoring.module.ts`

**Interfaces:**
- Produces:
  - `listComments(ruleSetId: string, user: AuthUser): Promise<ScoringCommentResponse[]>`
  - `createComment(ruleSetId: string, user: AuthUser, dto: CreateScoringCommentDto): Promise<ScoringCommentResponse>`
  - `replyComment(ruleSetId: string, commentId: string, user: AuthUser, dto: ReplyScoringCommentDto): Promise<ScoringCommentResponse>`
  - `deleteComment(ruleSetId: string, commentId: string, user: AuthUser): Promise<void>`
  - `deleteReply(ruleSetId: string, commentId: string, replyId: string, user: AuthUser): Promise<void>`

- [ ] **Step 1: Viết test cho `ScoringCommentsService` trong `scoring-comments.service.spec.ts`**

Kiểm tra:
1. Tạo bình luận thành công khi user có quyền commenter.
2. Từ chối tạo bình luận với lỗi 403 khi user chỉ có quyền viewer.
3. Cho phép trả lời bình luận.
4. Cho phép xóa bình luận nếu là tác giả hoặc owner.

- [ ] **Step 2: Chạy test xác nhận fail**

Run: `pnpm --filter backend test src/scoring/services/scoring-comments.service.spec.ts`

- [ ] **Step 3: Hiện thực `ScoringCommentsService` và Controller `ScoringCommentsController`**

Sử dụng `ScoringAccess.assertRuleSetCommenter` để bảo vệ các hành động tạo/trả lời.
Mỗi file viết gọn gàng, chia nhỏ, < 250 dòng.

- [ ] **Step 4: Chạy test để xác nhận pass**

Run: `pnpm --filter backend test src/scoring/services/scoring-comments.service.spec.ts`
Expected: PASS

---

### Task 5: Xây dựng Frontend API & Hooks cho Bình luận

**Files:**
- Create: `frontend/src/features/scoring/api/scoring-comments.api.ts`
- Create: `frontend/src/features/scoring/hooks/scoring-comments.queries.ts`
- Modify: `frontend/src/features/scoring/types/scoring.types.ts`

**Interfaces:**
- Produces: `useScoringCommentsQuery(ruleSetId)`, `useCreateCommentMutation()`, `useReplyCommentMutation()`, `useDeleteCommentMutation()`

- [ ] **Step 1: Định nghĩa kiểu dữ liệu `ScoringComment` & `ScoringCommentReply` trong `scoring.types.ts`**
- [ ] **Step 2: Viết các hàm gọi API trong `scoring-comments.api.ts`**
- [ ] **Step 3: Tạo custom hooks React Query trong `scoring-comments.queries.ts` với invalidate cache tự động**
- [ ] **Step 4: Chạy kiểm tra typecheck frontend**

Run: `pnpm --filter frontend typecheck`
Expected: PASS

---

### Task 6: Xây dựng Giao diện Sidebar Bình luận (`ScoringCommentsSidebar`)

**Files:**
- Create: `frontend/src/features/scoring/components/scoring-criteria/comments/scoring-comment-card.tsx`
- Create: `frontend/src/features/scoring/components/scoring-criteria/comments/scoring-comments-sidebar.tsx`

**Interfaces:**
- Produces: `ScoringCommentsSidebarProps { isOpen: boolean; onClose: () => void; ruleSetId: string; canComment: boolean; activeTarget?: { type: string; id?: string; label?: string } | null; onTargetSelect?: (target: { type: string; id?: string }) => void }`

- [ ] **Step 1: Tạo component `scoring-comment-card.tsx`**
  Hiển thị thông tin tác giả, nhãn phần tử (`targetLabel`), nội dung nhận xét, danh sách câu trả lời `replies`, nút mở ô nhập reply, nút xóa (nếu có quyền). File < 250 dòng.

- [ ] **Step 2: Tạo component `scoring-comments-sidebar.tsx`**
  Thanh bên trượt từ phải sang (Slide-over panel), tiêu đề "Nhận xét & Góp ý", ô thêm nhận xét mới (với tag neo nếu đang chọn phần tử), danh sách các thread card. File < 350 dòng.

- [ ] **Step 3: Chạy lint và typecheck**

Run: `pnpm --filter frontend typecheck`
Expected: PASS

---

### Task 7: Tích hợp Nút Bật/Tắt & Icon Bình luận trên từng Tiêu chí

**Files:**
- Modify: `frontend/src/features/scoring/components/scoring-criteria/views/scoring-criteria-view.tsx`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/criterion/scoring-criteria-table.tsx`

- [ ] **Step 1: Cập nhật tính toán quyền `canComment` trong `scoring-criteria-view.tsx`**

```typescript
const canComment = Boolean(
  isOwner ||
  canEditRuleSet ||
  sharingInfo?.canAnyoneComment ||
  (user?.institutionalCode && sharingInfo?.collaborators?.some(
    (c) => c.institutionalCode === user.institutionalCode && (c.role === 'COMMENTER' || c.role === 'EDITOR')
  ))
);
```

- [ ] **Step 2: Thêm Nút Toggle Comments tại Toolbar**
  Đặt nút có icon `MessageSquare` kèm số lượng comment cạnh nút "Chia sẻ". Bấm vào để đổi state `isCommentsOpen`.

- [ ] **Step 3: Thêm nút `MessageSquarePlus` trên từng hàng tiêu chí trong `scoring-criteria-table.tsx`**
  Khi hover vào hàng tiêu chí, hiển thị nút comment nhỏ. Bấm vào sẽ mở Sidebar, set `activeTarget = { type: 'CRITERION', id: criterion.id, label: criterion.name }`.

- [ ] **Step 4: Thêm hiệu ứng cuộn mượt (smooth scroll) & highlight khi chọn comment từ sidebar**

---

### Task 8: Chạy Toàn bộ Quy trình CI/CD Gates & Nghiệm thu

**Commands:**
- [ ] Backend Format Check: `pnpm --filter backend format:check`
- [ ] Backend Lint: `pnpm --filter backend lint`
- [ ] Backend Typecheck: `pnpm --filter backend typecheck`
- [ ] Backend Tests: `pnpm --filter backend test`
- [ ] Backend Build: `pnpm --filter backend build`
- [ ] Frontend Format Check: `pnpm --filter frontend format:check`
- [ ] Frontend Lint: `pnpm --filter frontend lint`
- [ ] Frontend Typecheck: `pnpm --filter frontend typecheck`
- [ ] Frontend Build: `pnpm --filter frontend build`
- [ ] Kiểm tra giới hạn số dòng code: Không file nào vượt quá 500 dòng code.
