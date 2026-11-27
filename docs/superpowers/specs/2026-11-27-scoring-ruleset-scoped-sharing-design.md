# Thiết kế tính năng: Quyền Chia sẻ Bộ Tiêu Chí theo Phạm vi Công bố & Vai trò Tương tác

- **Ngày thiết kế:** 2026-11-27
- **Phạm vi:** Backend (`backend/src/scoring/`, `backend/src/users/`) & Frontend (`frontend/src/features/scoring/`)
- **Quy tắc ràng buộc:** Mọi file mã nguồn (`.ts`, `.tsx`) không vượt quá 500 dòng; tuân thủ Material 3 / Google Workspace trong `frontend/DESIGN.md`, `frontend/AGENTS.md` và giữ nguyên mọi thay đổi chưa commit sẵn có trong worktree.

---

## 1. Bối cảnh & Mục tiêu

### 1.1 Vấn đề hiện tại
Hiện tại modal **Chia sẻ bộ tiêu chí** (`ScoringRuleSetShareModal`) sao chép nguyên mẫu Google Drive (`Hạn chế` / `Bất kỳ ai có đường liên kết` với 3 vai trò `Người xem`, `Người nhận xét`, `Người chỉnh sửa`), dẫn đến 4 mâu thuẫn nghiệp vụ:
1. **Chồng chéo với phạm vi nhìn thấy (`publicationScope`):** Bộ tiêu chí KSTN đã có sẵn phạm vi hiển thị theo **Cấp Ngành (`SECTOR`)**, **Cấp Khoa / Viện (`DEPARTMENT`)** hoặc **Toàn trường (`SCHOOL_WIDE`)**. Trong `ScoringAccessScope.getRuleSetScopeFilter`, hai điều kiện `{ canAnyoneEdit: true }` và `{ canAnyoneComment: true }` lại khiến bất kỳ bộ tiêu chí nào mở quyền chung bị lộ ra toàn trường bất kể `publicationScope`.
2. **Không lọc vai trò tương tác:** Cờ `canAnyoneComment` / `canAnyoneEdit`, API tìm người `GET /users/search-share`, API cập nhật chia sẻ `PUT /scoring/rule-sets/:id/sharing` và API xin quyền `POST /scoring/rule-sets/:id/access-requests` hiện không loại các vai trò chỉ xem (Ban Giám hiệu, Phòng Đào tạo, Lãnh đạo Khoa, Giáo vụ Khoa).
3. **Vênh quyền chỉnh sửa giữa Backend và Frontend:** Backend (`ScoringAccessScope.canManageRuleSet`) tự động cấp quyền chỉnh sửa cho Chủ nhiệm ngành / Người phụ trách cùng `majorCode` hoặc cùng chương trình liên kết, trong khi Frontend (`use-rule-set-detail.ts`) lại xét theo Chủ sở hữu + cấu hình Chia sẻ.
4. **Mặc định tạo mới chưa đúng kỳ vọng:** Bộ tiêu chí mới tạo đang mặc định `canAnyoneComment = false`, khiến người trong phạm vi phải xin quyền bình luận thủ công.

### 1.2 Mục tiêu thiết kế
1. **Tách bạch rõ ràng:** Phạm vi nhìn thấy (Visibility) do `publicationScope` quyết định; modal **Chia sẻ** chỉ quản lý 2 quyền tương tác là **Bình luận** (`COMMENTER`) và **Chỉnh sửa** (`EDITOR`).
2. **Nhóm vai trò tương tác duy nhất:** Chỉ **Chủ nhiệm ngành (`MAJOR_HEAD`)** và **Người phụ trách (`KSTN_PROGRAM_COORDINATOR`)** (ngoài Chủ sở hữu và Quản trị hệ thống `SYSTEM_ADMINISTRATOR`) thuộc nhóm được nhận quyền bình luận/chỉnh sửa qua chia sẻ chung, chia sẻ đích danh hoặc yêu cầu cấp quyền. Các vai trò chỉ xem (`SCHOOL_LEADERSHIP`, `ACADEMIC_AFFAIRS_REPRESENTATIVE`, `FACULTY_LEADERSHIP_REPRESENTATIVE`, `FACULTY_ADMINISTRATOR`) luôn chỉ xem.
3. **Mặc định tạo mới:** Bộ tiêu chí mới tạo có sẵn `canAnyoneComment = true`, `canAnyoneEdit = false` — mọi Chủ nhiệm ngành và Người phụ trách trong phạm vi công bố đều có thể bình luận ngay.
4. **Nhất quán 100% theo Chia sẻ:** Chỉ Chủ sở hữu và Quản trị hệ thống mặc định được chỉnh sửa; các Chủ nhiệm ngành / Người phụ trách khác (kể cả cùng ngành) chỉ có quyền chỉnh sửa khi được thêm đích danh làm `EDITOR` hoặc khi chủ sở hữu bật quyền chung `Chỉnh sửa`.
5. **Mời ngoài phạm vi vẫn truy cập được:** Khi chủ sở hữu thêm đích danh một Chủ nhiệm ngành hoặc Người phụ trách bằng email (kể cả người đó ở ngoài phạm vi Ngành/Khoa của bộ tiêu chí), họ vẫn nhìn thấy bộ tiêu chí và sử dụng được đúng quyền Bình luận / Chỉnh sửa được cấp.

---

## 2. Kiến trúc Phân quyền Backend (Single Source of Truth)

### 2.1 Phân nhóm vai trò (`backend/src/scoring/services/scoring-access.ts`)
Định nghĩa tập trung 2 hằng số dùng xuyên suốt toàn bộ module `scoring` và `users`:
- `COLLABORATIVE_SCORING_ROLES = ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR'] as const`
- `READ_ONLY_SCORING_ROLES = ['SCHOOL_LEADERSHIP', 'ACADEMIC_AFFAIRS_REPRESENTATIVE', 'FACULTY_LEADERSHIP_REPRESENTATIVE', 'FACULTY_ADMINISTRATOR'] as const`
- Helper `isCollaborativeScoringUser(user: Pick<AuthUser, 'roleCodes'>): boolean` trả về `true` khi user có ít nhất 1 vai trò trong `COLLABORATIVE_SCORING_ROLES` và không có vai trò `STUDENT`.

### 2.2 Hàm kiểm tra Phạm vi Công bố dùng chung (`backend/src/scoring/services/scoring-publication-scope.ts`)
Tách thành module nhẹ (không phụ thuộc vòng vào `ScoringService`) để `ScoringAccessScope`, `ScoringSharingService` và `ScoringCommentsService` cùng sử dụng:
- `resolveUserOrganizationScope(user, programModel, facultyModel)` → trả về `{ facultyCodes: string[], departmentNames: string[], majorCodes: string[] }` (tổng hợp từ `user.facultyCodes`, `user.majorCodes`, các `Program` trong `user.programIds`, và suy ra khoa quản lý từ `FacultyEntity`).
- `isUserWithinPublicationScope(orgScope, ruleSet)` → hàm thuần đồng bộ (O(1), không query DB lặp trong vòng lặp danh sách):
  - `PublicationScope.SCHOOL_WIDE` → `true`.
  - `PublicationScope.DEPARTMENT` → khớp không phân biệt hoa/thường `ruleSet.managingDepartment` với `orgScope.facultyCodes` hoặc `orgScope.departmentNames`, hoặc `ruleSet.majorCode` thuộc `orgScope.majorCodes`.
  - `PublicationScope.SECTOR` → `ruleSet.majorCode` (uppercase) thuộc `orgScope.majorCodes`.
  - Nếu thiếu thông tin tổ chức tương ứng → `false` (fail-closed).

### 2.3 Quy tắc đánh giá quyền (`evaluateRuleSetPermissions`)
Mở rộng `evaluateRuleSetPermissions(user, ruleSet, options?: { isWithinPublicationScope?: boolean })`:
1. `STUDENT` → `{ isOwner: false, canEdit: false, canComment: false, canManageSharing: false, canRequestAccess: false }`.
2. **Chủ sở hữu (`ownerMajorHeadId === userId`)**: `{ isOwner: true, canEdit: true, canComment: true, canManageSharing: true, canRequestAccess: false }`.
3. **Quản trị hệ thống (`SYSTEM_ADMINISTRATOR`)**: `{ isOwner: false, canEdit: true, canComment: true, canManageSharing: true, canRequestAccess: false }`.
4. **Không thuộc `COLLABORATIVE_SCORING_ROLES`** (tức các vai trò chỉ xem): `{ isOwner: false, canEdit: false, canComment: false, canManageSharing: false, canRequestAccess: false }` — **kể cả khi `canAnyoneEdit`/`canAnyoneComment` là `true` hoặc có mã cũ sót lại trong DB**.
5. **Thuộc `COLLABORATIVE_SCORING_ROLES`:**
   - Quyền trực tiếp (từ `editorCodes`, `commenterCodes`, `allowedCoordinatorIds` với role `3`/`2`, không cần nằm trong `publicationScope`):
     - `directEdit`: `editorCodes.includes(userCode)` hoặc `directRole >= 3`.
     - `directComment`: `commenterCodes.includes(userCode)` hoặc `directRole >= 2`.
   - Quyền chung trong phạm vi (chỉ có hiệu lực khi `options?.isWithinPublicationScope === true`):
     - `scopeEdit`: `isWithinPublicationScope && ruleSet.canAnyoneEdit === true`.
     - `scopeComment`: `isWithinPublicationScope && (ruleSet.canAnyoneComment === true || ruleSet.canAnyoneEdit === true)`.
   - Kết quả:
     - `canEdit = directEdit || scopeEdit`
     - `canComment = canEdit || directComment || scopeComment`
     - `canManageSharing = false` (chỉ Chủ sở hữu hoặc Admin mới đổi cấu hình chia sẻ)
     - `canRequestAccess = !canEdit` (nếu chưa có quyền sửa vẫn có thể xin quyền sửa; nếu chưa có quyền bình luận có thể xin bình luận hoặc sửa).

### 2.4 Cập nhật `ScoringAccessScope`, `RuleSetsRead`, `RuleSetsWrite` và `ScoringCommentsService`
1. **`ScoringAccessScope.getRuleSetScopeFilter` (`scoring-access-scope.ts`):**
   - **Xóa** `{ canAnyoneEdit: true }` và `{ canAnyoneComment: true }` khỏi `$or`.
   - Giữ điều kiện nhìn thấy theo `publicationScope` (`SCHOOL_WIDE`, `DEPARTMENT`, `SECTOR`), `ownerMajorHeadId`, `allowedCoordinatorIds` (role 2/3 hoặc legacy ID), `editorCodes`, `commenterCodes`, `majorCode`, và `_id: { $in: linkedRuleSetIds }`.
   - Loại bỏ `viewerCodes` khỏi danh sách chia sẻ mới (vẫn tương thích nếu dữ liệu cũ còn).
2. **`ScoringAccessScope.canManageRuleSet`, `canCollaborateRuleSet`, `isRuleSetManageableByUser`, `resolveAccessScope`:**
   - Nhận thêm tùy chọn `userOrgScope` (hoặc tự gọi `getUserOrganizationScope(user)` trong `isRuleSetManageableByUser`) để ủy quyền trực tiếp cho `evaluateRuleSetPermissions(user, ruleSet, { isWithinPublicationScope })`.
   - **Xóa** nhánh tự động cấp `canManageRuleSet = true` theo `majorCode`, `programLinkedRuleSetIds`, hoặc `owner.role === 'KSTN_PROGRAM_COORDINATOR'` cùng khoa/ngành.
   - `RuleSetsRead.listRuleSets` và `RuleSetsRead.getRuleSet` gọi `getUserOrganizationScope(user)` 1 lần và truyền xuống cho mọi vòng lặp kiểm tra `canManage` / `canCollaborate` / `resolveAccessScope`.
   - `ScoringVersions` gọi `canCollaborateRuleSet` kèm `userOrgScope` khi kiểm tra quyền đọc phiên bản nháp.
3. **Mặc định tạo mới (`scoring-set.schema.ts` & `scoring-rule-sets-write.ts`):**
   - `ScoringRuleSetEntity.canAnyoneComment`: `@Prop({ default: true, type: Boolean })` (ghi chú rõ: mặc định cho phép Chủ nhiệm ngành & Người phụ trách trong phạm vi bình luận).
   - `ScoringRuleSetEntity.canAnyoneEdit`: `@Prop({ default: false, type: Boolean })`.
   - Trong `RuleSetsWrite.createRuleSet`: truyền tường minh `canAnyoneComment: true`, `canAnyoneEdit: false` khi tạo document mới (dữ liệu đã tồn tại trong DB trước thời điểm cập nhật giữ nguyên giá trị đang lưu).
4. **`ScoringCommentsService` (`scoring-comments.service.ts`):**
   - Inject thêm `ProgramEntity` và `FacultyEntity` (đã có sẵn trong `ScoringModule`) để tính `isUserWithinPublicationScope` trước khi gọi `this.access.assertRuleSetCommenter(user, ruleSet, { isWithinPublicationScope })` tại `createComment`, `replyComment`, `toggleResolveComment`.
   - Tại `listComments`: xác nhận người dùng có quyền xem bộ tiêu chí (`assertRuleSetViewer` + kiểm tra trong phạm vi hiển thị hoặc cộng tác viên đích danh).

### 2.5 Cập nhật Endpoints Chia sẻ & Tìm người dùng
1. **`GET /users/search-share` (`backend/src/users/users.service.ts`):**
   - Đổi điều kiện lọc từ `role: { $ne: 'STUDENT' }` sang `role: { $in: ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR'] }`.
2. **`GET /scoring/rule-sets/:id/sharing` (`backend/src/scoring/services/scoring-sharing.service.ts`):**
   - Inject `ProgramEntity`, `FacultyEntity` để tính `isWithinPublicationScope` và trả về thêm các trường:
     - `publicationScope: PublicationScope`
     - `managingDepartment?: string`
     - `majorCode?: string`
     - `majorName?: string`
     - `currentUserPermissions: { isOwner: boolean; canEdit: boolean; canComment: boolean; canManageSharing: boolean; canRequestAccess: boolean }`
   - Chỉ trả về `collaborators` có vai trò `EDITOR` hoặc `COMMENTER` (loại bỏ `VIEWER`).
3. **`PUT /scoring/rule-sets/:id/sharing` (`scoring-sharing.service.ts`):**
   - Giữ kiểm tra `assertOwnerOrAdmin`.
   - Nếu có `dto.collaborators` chứa `role === 1` hoặc `dto.viewerCodes?.length > 0`, từ chối bằng `BadRequestException('Bộ tiêu chí chỉ hỗ trợ cấp quyền Bình luận hoặc Chỉnh sửa; quyền xem được quy định theo phạm vi công bố.')`.
   - Kiểm tra toàn bộ mã trong danh sách `editorCodes` / `commenterCodes` / `collaborators` (loại trừ chủ sở hữu) trên `authUserModel`: mọi tài khoản đích phải tồn tại và có `role` thuộc `['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR']`; nếu có tài khoản thuộc vai trò chỉ xem hoặc không hợp lệ → ném `BadRequestException('Chỉ có thể chia sẻ quyền Bình luận hoặc Chỉnh sửa cho Chủ nhiệm ngành và Người phụ trách chương trình.')`.
   - Chuẩn hóa lưu trữ: `viewerCodes = []`; nếu `canAnyoneEdit === true` thì ép `canAnyoneComment = true`; đồng bộ `allowedCoordinatorIds` chỉ gồm role `3` (`EDITOR`) và `2` (`COMMENTER`).
4. **`POST /scoring/rule-sets/:id/access-requests` (`scoring-sharing.service.ts`):**
   - Chặn cả `STUDENT` lẫn mọi vai trò không thuộc `COLLABORATIVE_SCORING_ROLES` (trừ `SYSTEM_ADMINISTRATOR` vốn đã có toàn quyền) bằng `ForbiddenException('Chỉ Chủ nhiệm ngành và Người phụ trách chương trình mới có thể yêu cầu quyền bình luận hoặc chỉnh sửa.')`.

---

## 3. Thiết kế Frontend & Giao diện Modal Chia sẻ

### 3.1 Hợp đồng Types Frontend (`frontend/src/features/scoring/types/scoring-sharing.types.ts`)
- `CollaboratorRole = 'EDITOR' | 'COMMENTER'` (bỏ `'VIEWER'` khỏi luồng UI chia sẻ).
- `CurrentUserRuleSetPermissions`:
  ```ts
  export interface CurrentUserRuleSetPermissions {
    isOwner: boolean;
    canEdit: boolean;
    canComment: boolean;
    canManageSharing: boolean;
    canRequestAccess: boolean;
  }
  ```
- Mở rộng `RuleSetSharingInfo` thêm `publicationScope`, `managingDepartment?`, `majorCode?`, `majorName?`, `currentUserPermissions?` (tương thích ngược với mock cũ bằng fallback an toàn).

### 3.2 Thiết kế lại Modal Chia sẻ (Drive M3 + Dark Mode + `< 500` dòng/file)
Tách logic state/debounce/mutation ra khỏi `scoring-rule-set-share-modal.tsx` (hiện 504 dòng) sang hook `use-rule-set-share-modal.ts`:
- **Bỏ nút Cài đặt (`Settings`)** và không mở sub-view `ScoringRuleSetShareSettingsView` vì trước đây là checkbox giả lập không có backend.
- **Header (`ScoringRuleSetShareModal`):**
  - Tiêu đề `Chia sẻ`, tên bộ tiêu chí, và một tonal pill hiển thị rõ **Phạm vi hiển thị** hiện tại (`Cấp Ngành · <Ngành>`, `Cấp Khoa / Viện · <Khoa>`, hoặc `Toàn trường`).
  - Nút Trợ giúp (`?`) và nút Đóng (`X`).
- **Ô thêm người bằng email:**
  - Placeholder rõ ràng: `"Thêm Chủ nhiệm ngành / Người phụ trách bằng email, tên hoặc mã..."`.
  - Autocomplete dropdown lọc bỏ chủ sở hữu và người đã có trong danh sách `collaborators`; mỗi dòng hiển thị tên, email/mã và nhãn vai trò gọn (`Chủ nhiệm ngành` hoặc `Người phụ trách`).
- **Màn hình thêm người (`ScoringRuleSetShareAddView`):**
  - Dropdown quyền chỉ còn **2 lựa chọn**: `Người bình luận` (mặc định) và `Người chỉnh sửa`.
  - Giữ checkbox gửi thông báo + ô lời nhắn; bỏ nút Settings khỏi header sub-view.
- **Danh sách `Những người có quyền tương tác` (`ShareCollaboratorsList`):**
  - Chủ sở hữu ở dòng đầu + danh sách cộng tác viên đích danh.
  - Dropdown đổi quyền chỉ còn 3 mục: `Người bình luận`, `Người chỉnh sửa`, `Xóa quyền`.
- **Mục `Quyền chung trong phạm vi` (`ShareGeneralAccessSection`):**
  - Hiển thị 2 chế độ ở dropdown trái:
    1. **`Chỉ người được thêm`** *(icon `Lock`)* — mô tả: *"Phạm vi hiển thị vẫn tuân theo <Nhãn phạm vi>. Chỉ Chủ sở hữu và những người được thêm ở trên có thể bình luận hoặc chỉnh sửa."*
    2. **`Tất cả mọi người trong phạm vi`** *(icon `Users`, màu xanh Drive)* — hiện dropdown quyền bên phải gồm **2 mức**:
       - **`Bình luận`** *(mặc định khi tạo mới)* — mô tả: *"Tất cả Chủ nhiệm ngành và Người phụ trách thuộc <Nhãn phạm vi> có thể bình luận. Các vai trò chỉ xem (BGH, PĐT, Khoa) không bị ảnh hưởng."*
       - **`Chỉnh sửa`** — mô tả: *"Tất cả Chủ nhiệm ngành và Người phụ trách thuộc <Nhãn phạm vi> có thể chỉnh sửa và bình luận. Các vai trò chỉ xem (BGH, PĐT, Khoa) không bị ảnh hưởng."*
  - Đổi mode giữa `Chỉ người được thêm` ↔ `Tất cả mọi người trong phạm vi` sẽ mặc định chọn `Bình luận` khi vừa bật quyền chung.
- **Trợ giúp (`ScoringRuleSetShareHelpModal`):** Cập nhật giải thích rõ ràng 3 phần: (1) Phạm vi nhìn thấy theo Ngành/Khoa/Trường, (2) Thêm đích danh Chủ nhiệm ngành & Người phụ trách (kể cả ngoài phạm vi), (3) Quyền chung trong phạm vi và mặc định Bình luận.
- **Footer:** `Sao chép đường liên kết` (`drive-outline`, `shape="pill"`) bên trái + `Xong` (`drive-primary`, `shape="pill"`) bên phải.

### 3.3 Tích hợp Trang Chi tiết & Hộp thoại Xin quyền
- **`use-rule-set-detail.ts`:**
  - Ưu tiên đọc trực tiếp `sharingInfo.currentUserPermissions` (`isOwner`, `canEdit`, `canComment`, `canManageSharing`, `canRequestAccess`); chỉ fallback về logic role-checked an toàn khi `currentUserPermissions` chưa có (tương thích mock test).
  - Truyền `canManageSharing` từ `currentUserPermissions.canManageSharing` (hoặc `isOwner || isAdmin`) vào `ScoringRuleSetShareModal`.
  - Truyền `canRequestAccess` xuống `RuleSetDetailHeader` và `RuleSetDetailView` để:
    - **Vai trò chỉ xem:** không hiện nút `Yêu cầu quyền truy cập`, không hiện banner nhắc xin quyền.
    - **Chủ nhiệm ngành / Người phụ trách đã có quyền bình luận (chưa có quyền sửa):** hiện nút `Yêu cầu quyền chỉnh sửa` (gọn trên mobile: `Xin quyền sửa`), mở `RequestAccessDialog` với `alreadyCanComment={canCommentRuleSet}` để mặc định và khóa về loại yêu cầu `EDIT`.

---

## 4. Xử lý lỗi, Biên & Kiểm thử

### 4.1 Trường hợp biên & An toàn dữ liệu
- **Tài liệu cũ trong MongoDB:** Các bộ tiêu chí tạo trước thay đổi này có `canAnyoneComment: false` vẫn giữ nguyên cấu hình cũ cho tới khi chủ sở hữu đổi lại; nếu dữ liệu cũ còn `viewerCodes`, `getSharing` sẽ không hiển thị `VIEWER` trên UI và lần lưu tiếp theo tự dọn `viewerCodes = []`.
- **Trùng lặp / Thêm lại người đã có quyền:** Khi thêm một user đã nằm trong danh sách với quyền mới, cập nhật vai trò trực tiếp và khử trùng lặp giữa `editorCodes` và `commenterCodes`.
- **Người không thuộc phạm vi được cấp quyền đích danh:** `getRuleSetScopeFilter` vẫn giữ `{ editorCodes: userCode }`, `{ commenterCodes: userCode }` và `{ 'allowedCoordinatorIds.code': userCode }` nên người được mời ngoài phạm vi vẫn mở xem và tương tác bình thường; khi bị xóa khỏi danh sách chia sẻ, họ lập tức mất quyền nhìn thấy nếu nằm ngoài `publicationScope`.
- **Ràng buộc dòng code:** Tách `scoring-publication-scope.ts` ở backend và `use-rule-set-share-modal.ts` ở frontend giúp toàn bộ file liên quan nằm gọn dưới ngưỡng 500 dòng.

### 4.2 Kế hoạch Kiểm thử
1. **Backend unit tests:**
   - `backend/src/scoring/services/scoring-access.spec.ts`: kiểm tra `evaluateRuleSetPermissions` theo `COLLABORATIVE_SCORING_ROLES`, `isWithinPublicationScope`, chặn tuyệt đối vai trò chỉ xem ngay cả khi `canAnyoneEdit`/`canAnyoneComment = true`, và giữ quyền trực tiếp cho cộng tác viên ngoài phạm vi.
   - `backend/src/scoring/services/scoring-sharing.service.spec.ts` & `scoring-sharing-collaborators.spec.ts`: kiểm tra `getSharing` trả về `publicationScope` + `currentUserPermissions`, `updateSharing` chặn vai trò chỉ xem & `VIEWER`, chuẩn hóa `canAnyoneEdit => canAnyoneComment`, và `createAccessRequest` chặn vai trò chỉ xem.
   - `backend/src/scoring/scoring.program-authorization.spec.ts` & `backend/src/scoring/services/scoring-rule-sets-write.spec.ts`: kiểm tra tạo mới mặc định `canAnyoneComment: true, canAnyoneEdit: false` và bỏ đặc quyền tự động sửa không qua chia sẻ.
   - `backend/src/users/users.service.spec.ts`: kiểm tra `searchShareUsers` chỉ lọc `MAJOR_HEAD` và `KSTN_PROGRAM_COORDINATOR`.
2. **Frontend unit tests:**
   - `frontend/src/features/scoring/components/scoring-criteria/dialogs/scoring-rule-set-share-modal.test.tsx`: kiểm tra hiển thị phạm vi công bố, danh sách quyền chỉ gồm Bình luận/Chỉnh sửa, chuyển đổi giữa `Chỉ người được thêm` và `Tất cả mọi người trong phạm vi` (Bình luận / Chỉnh sửa), không còn nút Settings hay tùy chọn Người xem.
   - `frontend/src/features/scoring/components/scoring-criteria/views/scoring-criteria-view.test.tsx` & `rule-set-detail-view.test.tsx`: kiểm tra ẩn nút xin quyền cho vai trò chỉ xem và dùng đúng `currentUserPermissions`.
