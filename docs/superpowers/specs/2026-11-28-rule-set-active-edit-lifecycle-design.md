# Thiết kế: Luồng tạo nháp, chỉnh sửa & xóa Bộ tiêu chí (bao gồm mở sửa bộ đang gắn đợt hoạt động)

- **Ngày:** 2026-11-28
- **Phạm vi:** Backend (`scoring`, `cycles`, `achievements`, `notifications`) & Frontend (`features/scoring`, `features/admission-cycles`, `features/notifications`)
- **Ngoài phạm vi (tách sang Spec sau):** Thùng rác 30 ngày & tự động xóa vĩnh viễn cho Chương trình / Bộ tiêu chí / Đợt xét tuyển.

---

## 1. Mục tiêu & Luật nghiệp vụ cốt lõi

### 1.1 Tạo bộ tiêu chí & lưu nháp
- Người dùng tạo bộ tiêu chí qua trình hướng dẫn 3 bước (`1. Thông tin` → `2. Tiêu chí` → `3. Mẫu đơn`).
- Nếu bấm **Lưu nháp** hoặc thoát giữa chừng sau khi đã có thông tin bước 1: hệ thống lưu bản ghi với phiên bản ở trạng thái **Bản nháp (`DRAFT`)**, xuất hiện trong danh sách bộ tiêu chí để tiếp tục hoàn thiện.
- Khi hoàn tất tất cả bước và bấm **Hoàn tất & Kích hoạt**: bộ tiêu chí chuyển ngay sang trạng thái **Đang hoạt động (`PUBLISHED`, `isActive: true`)**.

### 1.2 Khái niệm "Bộ tiêu chí đang được dùng"
- Một phiên bản bộ tiêu chí (`ScoringRuleSetVersion`) được xem là **đang được dùng** khi và chỉ khi tồn tại ít nhất một đợt xét tuyển (`program_cycles`, `deletedAt: null`) đang trỏ `scoringRuleSetVersionId === versionId` ở trạng thái **chưa kết thúc** (`status !== 'ENDED'`, tức `DRAFT` hoặc `IN_PROGRESS`).
- Các đợt **đã kết thúc (`status === 'ENDED'`)** không còn khóa bộ tiêu chí gốc nhờ cơ chế chụp bất biến **`scoringRuleSetSnapshot`** lưu trực tiếp trên đợt.

### 1.3 Chỉnh sửa & Xóa trực tiếp khi KHÔNG đang được dùng
Khi bộ tiêu chí không có đợt chưa kết thúc nào sử dụng (chưa gắn đợt nào, hoặc tất cả đợt từng gắn đều đã `ENDED`):
- **Chỉnh sửa trực tiếp** trên bộ đang hoạt động (`PUBLISHED`, `isActive: true`) mà **không cần vô hiệu trước**, không bị chặn bởi `applicationCount` hay lịch sử đợt `ENDED`.
- **Xóa trực tiếp** không cần vô hiệu trước, không bị chặn bởi đợt `ENDED` hay hồ sơ của đợt `ENDED`.
- **Bảo toàn dữ liệu lịch sử:** ngay trước khi sửa tiêu chí/mẫu đơn hoặc xóa phiên bản/bộ tiêu chí, backend tự động chụp backfill `scoringRuleSetSnapshot` (và `applicationFormTemplate` nếu thiếu) vào tất cả đợt `ENDED` từng tham chiếu `versionId` trong cùng MongoDB transaction; đồng thời chuyển quyền sở hữu quy tắc (`deleteCriteriaWithOwnershipTransfer`) nếu có tiêu chí ở bộ khác từng kế thừa `rulesSourceCriterionId`.

### 1.4 Chỉnh sửa khi bộ ĐANG được đợt chưa kết thúc sử dụng
1. **Điều kiện chặn cứng (Hard Blocker):**
   Nếu bất kỳ đợt chưa kết thúc nào đang gắn `versionId` thỏa một trong các điều kiện sau → **CHẶN không cho mở sửa trực tiếp** (trả về `409` kèm lý do, hướng dẫn người dùng **Nhân bản** ra bộ mới):
   - Đợt đã có quyết định phê duyệt của Hiệu trưởng (`proposal.status === 'APPROVED_BY_RECTOR'` hoặc `proposal.publishedAt !== null`).
   - Đợt đã có sinh viên được xếp lớp / chốt kết quả chính thức (`applications` có `status === 'CLASS_ASSIGNED'` hoặc `outcomeStatus !== null`, hoặc tồn tại `program_enrollments` gắn với đợt / hồ sơ của đợt).
2. **Cảnh báo & Mở khóa chỉnh sửa (Unlock for Edit):**
   - Người dùng bấm **Chỉnh sửa** trên bộ đang được dùng → hiển thị **Modal cảnh báo nguy hiểm (Danger)** liệt kê chi tiết từng đợt bị ảnh hưởng (tên đợt, chương trình, trạng thái, số hồ sơ đã nộp).
   - Người dùng bắt buộc tick xác nhận hiểu rõ hậu quả (*tạm ngưng các đợt này, xóa toàn bộ hồ sơ đã nộp & kết quả chấm tạm, tạm vô hiệu bộ tiêu chí để chỉnh sửa*).
   - Khi xác nhận, backend chạy 1 **MongoDB transaction atomic**:
     - Tạm ngưng từng đợt đang dùng: `intakePaused = true`, `pausedForRuleSetEditVersionId = versionId`.
     - Reset dữ liệu hồ sơ của các đợt đó: xóa `applications`, `application_submissions`, `application_status_transitions`; reset `proposal` về trạng thái `DRAFT` rỗng và `reviewRevision = 0`.
     - Xử lý thành tích sinh viên gắn với các hồ sơ bị xóa: mở khóa (`locked = false`) các thành tích trong kho (`inWarehouse: true`) không còn được hồ sơ nào khác tham chiếu; xóa các thành tích khai báo riêng chỉ thuộc đợt bị reset (`declarationCycleId === cycleId` và `inWarehouse === false`).
     - Đặt bộ tiêu chí vào trạng thái **tạm vô hiệu để chỉnh sửa**: `ruleSet.isActive = false`, `version.isActive = false`, `version.editingForActiveCycles = true`.
     - Ghi `AuditLog` đầy đủ (danh sách đợt tạm ngưng, số hồ sơ đã xóa).
     - Sau transaction, gửi thông báo (`CYCLE_RESET_FOR_RULE_SET_EDIT`) cho các sinh viên từng nộp hồ sơ vào các đợt bị reset.
3. **Trong thời gian chỉnh sửa (`editingForActiveCycles === true`):**
   - Bộ tiêu chí đang tạm vô hiệu (`isActive: false`) nên bị ẩn khỏi danh sách chọn khi tạo đợt mới, nhưng được phép sửa tự do `1. Thông tin`, `2. Tiêu chí`, `3. Mẫu đơn`.
   - Mọi đợt có `pausedForRuleSetEditVersionId === versionId` bị **khóa nút mở lại nhận hồ sơ** trên màn hình chi tiết đợt (hiển thị banner giải thích đợt đang chờ bộ tiêu chí chỉnh sửa xong).
4. **Hoàn tất chỉnh sửa, tự động đồng bộ & Chọn mở đợt:**
   - Người dùng bấm **Hoàn tất & Kích hoạt lại**:
     - Validate điều kiện hợp lệ: phiên bản có ít nhất 1 tiêu chí và không còn mã tiêu chí mồ côi trên mẫu đơn.
     - Trong 1 transaction atomic:
       - Kích hoạt lại bộ: `ruleSet.isActive = true`, `version.isActive = true`, `version.editingForActiveCycles = false`.
       - **Tự động đồng bộ** `scoringRuleSetSnapshot` mới nhất và `applicationFormTemplate` mới nhất sang toàn bộ các đợt có `pausedForRuleSetEditVersionId === versionId`.
       - Với các đợt loại `PROMOTION` / `COMPLETION` đang ở `IN_PROGRESS`: tạo lại các hồ sơ roster `DRAFT` rỗng từ `cycle.rosterEnrollmentIds` gắn với `versionId` hiện tại.
       - Gỡ khóa `pausedForRuleSetEditVersionId = null` (giữ `intakePaused = true` cho đến khi người dùng xác nhận ở bước mở đợt).
     - Trả về danh sách `syncedCycles` kèm `canReopen` (`status === 'IN_PROGRESS' && applicationEndAt > now`, hoặc `status === 'DRAFT' && applicationEndAt > now`).
   - Frontend lập tức mở **Modal xác nhận mở đợt** liệt kê các đợt vừa đồng bộ (mặc định tick sẵn các đợt `canReopen === true`; đợt đã quá `applicationEndAt` hiển thị nhãn *"Đã quá hạn nộp — cần gia hạn lịch"* và vô hiệu hóa checkbox).
   - Khi người dùng bấm **Mở các đợt đã chọn**, gọi API mở lại hàng loạt (`intakePaused = false` với đợt `IN_PROGRESS`, hoặc chuyển `DRAFT → IN_PROGRESS` nếu đợt đang ở `DRAFT`) và gửi thông báo mở nhận hồ sơ cho sinh viên. Nếu bấm **Để sau**, giữ nguyên `intakePaused = true` để quản trị viên tự mở trong trang chi tiết đợt.

---

## 2. Thiết kế Schema & Snapshot

### 2.1 `ScoringRuleSetSnapshot` trên `EvaluationCycleEntity`
File: `backend/src/achievements/schemas/program-cycle.schema.ts`

```ts
export interface CycleScoringRuleSetSnapshot {
  capturedAt: Date;
  criteria: EmbeddedEvaluationCriterion[];
  ruleSetId: string;
  ruleSetName: string;
  scoringPolicy: 'LEGACY' | 'SUBMITTED_ONLY';
  versionId: string;
  versionNumber: number;
}
```

Thêm 2 trường vào `EvaluationCycleEntity`:
- `scoringRuleSetSnapshot!: CycleScoringRuleSetSnapshot | null;` (`@Prop({ default: null, type: SchemaTypes.Mixed })`)
- `pausedForRuleSetEditVersionId!: string | null;` (`@Prop({ default: null, index: true, type: String })`)

### 2.2 Cờ chỉnh sửa trên `ScoringRuleSetVersionEntity`
File: `backend/src/scoring/schemas/scoring-set-version.schema.ts`

Thêm 1 trường:
- `editingForActiveCycles!: boolean;` (`@Prop({ default: false, index: true, type: Boolean })`)

### 2.3 Loại thông báo mới trên `NotificationEntity`
File: `backend/src/notifications/notification.schema.ts` & `frontend/src/features/notifications/lib/notification-view-helpers.ts`

Thêm loại thông báo `'CYCLE_RESET_FOR_RULE_SET_EDIT'` (badge màu cam/vàng `"Cập nhật đợt xét tuyển"`), gửi cho các sinh viên từng có hồ sơ bị reset khi bộ tiêu chí của đợt được mở chỉnh sửa.

---

## 3. Thiết kế Backend

Tách thành các module nhỏ, rõ trách nhiệm, bảo đảm mọi file `<= 500` dòng:

### 3.1 Helper chụp & đọc Snapshot dùng chung
- **File mới:** `backend/src/scoring/services/scoring-cycle-snapshot.ts`
- Hàm thuần & helper MongoDB:
  - `buildCycleRuleSetSnapshot(ruleSet, version): CycleScoringRuleSetSnapshot` — clone sâu `version.criteria` (bảo toàn Decimal128/Object), `scoringPolicy`, `versionNumber`, `ruleSetName`, `capturedAt: new Date()`.
  - `resolveCycleRuleSetCriteria(cycle, versionModel, session?)` — trả về `cycle.scoringRuleSetSnapshot.criteria` nếu có; nếu `null` (dữ liệu cũ) thì đọc từ `versionModel.findById(cycle.scoringRuleSetVersionId)`.
  - `backfillEndedCycleSnapshots(versionIds, models, session)` — tìm mọi đợt `ENDED` trỏ vào `versionIds` mà `scoringRuleSetSnapshot == null`, chụp cứng `scoringRuleSetSnapshot` (và `applicationFormTemplate` nếu đợt chưa có) trước khi cho sửa/xóa bản ghi bộ tiêu chí.

### 3.2 Điểm ghi Snapshot trong `cycles` & Điểm đọc Snapshot trong `cycles` / `achievements`
- **Ghi snapshot:**
  - `backend/src/cycles/services/cycle-mutations.ts`: khi `createCycle` và khi `updateCycle` thay `scoringRuleSetVersionId`, chụp `scoringRuleSetSnapshot` và `applicationFormTemplate` vào đợt.
- **Đọc snapshot (ưu tiên snapshot trước, fallback `versionModel.findById`):**
  - `backend/src/cycles/services/cycle-queries.ts` (chi tiết đợt & xuất dữ liệu)
  - `backend/src/cycles/services/paper-intake.ts`
  - `backend/src/achievements/services/student-application-query.service.ts`
  - `backend/src/achievements/services/application-lookup.service.ts`
  - `backend/src/achievements/services/application-submit.service.ts`
  - `backend/src/achievements/services/review-score.service.ts`
  - `backend/src/achievements/services/review-decision.service.ts`
  - `backend/src/achievements/services/reviewer-applications.service.ts`
  - `backend/src/achievements/services/reviewer-list-enrich.service.ts`
- **Chặn mở nhận hồ sơ khi đợt bị khóa bởi phiên sửa bộ:**
  - `backend/src/cycles/services/cycle-lifecycle.ts`: trong `updateIntakePaused(..., false)` và `applyStatusTransitionWithEffects(..., 'IN_PROGRESS')`, nếu `cycle.pausedForRuleSetEditVersionId` khác `null` → ném `ConflictException({ code: 'CYCLE_PAUSED_FOR_RULE_SET_EDIT', message: 'Đợt đang tạm ngưng để chỉnh sửa bộ tiêu chí. Hãy hoàn tất chỉnh sửa bộ tiêu chí trước khi mở lại đợt.' })`.
  - `backend/src/cycles/services/cycle-mapper.ts`: map thêm `pausedForRuleSetEditVersionId` ra response đợt.

### 3.3 Cập nhật Usage, Editability & Removal trong `scoring`
- `backend/src/scoring/scoring.types.ts`:
  - Mở rộng `RuleSetVersionUsage`: thêm `activeCycleCount: number`, `endedCycleCount: number`, `activeApplicationCount: number`, `hasActiveCycles: boolean`.
  - Mở rộng `RuleSetVersionResponse`: thêm `editingForActiveCycles: boolean`, `pausedCycleCount?: number`.
- `backend/src/scoring/services/scoring-version-usage.ts`:
  - Phân tách rõ `activeCycleCount` (đợt `deletedAt: null && status !== 'ENDED'`) và `endedCycleCount` (đợt `status === 'ENDED'`).
  - `isInUse` phản ánh **đang được dùng bởi đợt chưa kết thúc** (`activeCycleCount > 0`) để UI/API nhất quán; giữ `evaluationCycleCount` và `applicationCount` cho hiển thị thống kê chi tiết.
- `backend/src/scoring/services/scoring-access-scope.ts` (`requireEditableVersion`):
  - `version.status === 'DRAFT'` → cho sửa.
  - `version.status === 'ARCHIVED'` → chặn.
  - `version.isActive === false`:
    - Nếu `version.editingForActiveCycles === true` → **CHO SỬA** (đang trong phiên mở khóa chỉnh sửa cho đợt tạm ngưng).
    - Nếu `version.editingForActiveCycles !== true` → chặn (*"Phiên bản đã dừng hoạt động..."*).
  - `version.status === 'PUBLISHED' && version.isActive !== false`:
    - Kiểm tra `usage.activeCycleCount > 0` → chặn với `code: 'SCORING_RULE_SET_VERSION_EDIT_REQUIRES_UNLOCK'` (frontend bắt mã này hoặc chủ động kiểm tra trước để mở Modal cảnh báo reset đợt).
    - Nếu `usage.activeCycleCount === 0` → tự động gọi `backfillEndedCycleSnapshots([version._id])` (nếu có đợt `ENDED` chưa chụp snapshot) rồi **CHO SỬA TRỰC TIẾP**.
- `backend/src/scoring/services/scoring-version-removal.ts` (`deleteVersion`) & `scoring-rule-sets-lifecycle.ts` (`deleteRuleSet`, `deactivateRuleSet`, `activateRuleSet`):
  - **Xóa phiên bản / bộ tiêu chí:** chỉ chặn nếu có đợt **chưa kết thúc** (`activeCycleCount > 0`, hoặc `editingForActiveCycles === true`). Nếu chỉ từng gắn với đợt `ENDED` → trong transaction tự động `backfillEndedCycleSnapshots` + chuyển quyền sở hữu quy tắc (`deleteCriteriaWithOwnershipTransfer` nếu có tiêu chí bộ khác kế thừa) rồi **xóa trực tiếp**, không yêu cầu vô hiệu trước.
  - **Kích hoạt thủ công (`activateRuleSet` / `activateVersion`):** nếu version đang có `editingForActiveCycles === true` → chặn và yêu cầu đi qua luồng `complete-edit` để bảo đảm đồng bộ đợt tạm ngưng.

### 3.4 Service & Controller mới cho luồng mở khóa sửa bộ đang dùng
- **Files mới:**
  - `backend/src/scoring/services/scoring-active-edit.service.ts` (`<= 450` dòng)
  - `backend/src/scoring/scoring-active-edit.controller.ts` (`<= 120` dòng, `@Controller('scoring')`, `@Roles(...ADMIN_ROLE_CODES)`)
  - `backend/src/scoring/dto/active-edit.dto.ts` (DTO cho `unlock-for-edit` và `reopen-cycles`, đúng `whitelist` / `forbidNonWhitelisted`)
- **API Endpoints:**
  1. `GET /api/scoring/versions/:versionId/active-edit-preview` (`@RequirePermission('CRITERIA_UPDATE')`):
     - Trả về danh sách `activeCycles` đang gắn `versionId`, số hồ sơ nộp từng đợt, trạng thái `canUnlock: boolean`, danh sách `hardBlockers` (đợt đã có quyết định Hiệu trưởng / đã xếp lớp hoặc user không có quyền quản lý đợt), và `isEditingForActiveCycles: boolean`.
  2. `POST /api/scoring/versions/:versionId/unlock-for-edit` (`@RequirePermission('CRITERIA_UPDATE')`):
     - Body: `{ confirmResetApplications: true }`.
     - Kiểm tra quyền sở hữu/quản lý bộ tiêu chí + quyền quản lý toàn bộ đợt bị ảnh hưởng (theo phạm vi khoa/ngành/chương trình giống `CycleAccess`).
     - Thực hiện toàn bộ transaction: kiểm tra lại hard blockers → tạm ngưng các đợt (`intakePaused = true`, `pausedForRuleSetEditVersionId = versionId`) → xóa hồ sơ + lịch sử nộp/chuyển trạng thái + reset proposal/reviewRevision → mở khóa thành tích kho / xóa khai báo riêng của đợt → vô hiệu tạm bộ (`isActive = false`, `editingForActiveCycles = true`) → ghi audit log.
     - Sau commit: gửi thông báo `CYCLE_RESET_FOR_RULE_SET_EDIT` tới các sinh viên bị ảnh hưởng (best-effort, không rollback transaction nếu lỗi gửi mail/noti).
     - Trả về `{ version, pausedCycles, deletedApplicationCount }`.
  3. `POST /api/scoring/versions/:versionId/complete-edit` (`@RequirePermission('CRITERIA_UPDATE')`):
     - Validate: `version.editingForActiveCycles === true`, có ít nhất 1 tiêu chí, không còn mã tiêu chí mồ côi trên mẫu đơn.
     - Trong 1 transaction:
       - Đặt `ruleSet.isActive = true`, `version.isActive = true`, `version.editingForActiveCycles = false`.
       - Tìm tất cả đợt có `pausedForRuleSetEditVersionId === versionId`, cập nhật `scoringRuleSetSnapshot`, `applicationFormTemplate`, đặt `pausedForRuleSetEditVersionId = null` (với đợt đang ở `DRAFT` thì đồng thời đặt `intakePaused = false` để giữ đúng trạng thái `DRAFT` sạch; với đợt `IN_PROGRESS` thì giữ `intakePaused = true` cho đến khi người dùng xác nhận mở ở modal tiếp theo).
       - Với các đợt `PROMOTION` / `COMPLETION` đang `IN_PROGRESS`: re-seed hồ sơ `DRAFT` rỗng từ `rosterEnrollmentIds`.
       - Ghi audit log.
     - Trả về `{ version, syncedCycles: Array<{ cycleId, cycleName, programName, status, applicationEndAt, canReopen, cannotReopenReason? }> }`.
  4. `POST /api/scoring/versions/:versionId/reopen-cycles` (`@RequirePermission('CRITERIA_UPDATE')`):
     - Body: `{ cycleIds: string[] }`.
     - Với từng `cycleId` hợp lệ mà user có quyền quản lý (`pausedForRuleSetEditVersionId === null` và `applicationEndAt > now`):
       - Nếu `status === 'IN_PROGRESS'` và `intakePaused === true`: đặt `intakePaused = false` và gửi thông báo mở lại nhận hồ sơ.
       - Nếu `status === 'DRAFT'`: chuyển sang `IN_PROGRESS` (kiểm tra đủ điều kiện giống `CycleLifecycle`, bao gồm phân công nhân sự & mandatory roster) và gọi `notifyCycleOpened`.
     - Trả về `{ reopenedCycleIds, skippedCycles }`.

### 3.5 Đăng ký Mongoose Models & DI trong `ScoringModule`
- `backend/src/scoring/scoring.module.ts`: bổ sung đăng ký `ApplicationSubmissionEntity`, `ApplicationStatusTransitionEntity`, `StudentAchievementEntity`, `ProgramEnrollmentEntity` và provider `ScoringActiveEditService`, controller `ScoringActiveEditController`.

---

## 4. Thiết kế Frontend

### 4.1 Types & API client
- `frontend/src/features/scoring/types/scoring.types.ts` & `scoring-usage.types.ts`:
  - Cập nhật `RuleSetVersionUsage` (`activeCycleCount`, `endedCycleCount`, `hasActiveCycles`), `RuleSetVersion` (`editingForActiveCycles`), và hàm `isVersionEditableInPlace(version)`:
    - Trả về `true` khi: `status === 'DRAFT'`, HOẶC `(status === 'PUBLISHED' && isActive !== false && !hasActiveCycles)`, HOẶC `editingForActiveCycles === true`.
- `frontend/src/features/scoring/api/scoring.api.ts`:
  - Thêm `getActiveEditPreview(versionId)`, `unlockVersionForEdit(versionId)`, `completeActiveEdit(versionId)`, `reopenSyncedCycles(versionId, cycleIds)`.

### 4.2 Luồng UI trên Danh sách bộ tiêu chí & Màn hình chi tiết bộ
- **Nút Chỉnh sửa (`RuleSetRowActions` & `RuleSetDetailDock` / `RuleSetDetailHeader`):**
  - Nếu bộ **không đang được dùng** (`isVersionEditableInPlace === true`): bấm **Chỉnh sửa** mở thẳng màn hình chi tiết ở chế độ sửa trực tiếp.
  - Nếu bộ **đang được dùng** (`status === 'PUBLISHED' && isActive !== false && hasActiveCycles`): bấm **Chỉnh sửa** gọi `getActiveEditPreview(versionId)` và mở **`RuleSetActiveEditWarningModal`**:
    - Trường hợp có **Hard Blocker** (đợt đã xếp lớp / Hiệu trưởng đã duyệt, hoặc không đủ quyền quản lý đợt): hiển thị cảnh báo đỏ giải thích lý do bị khóa kèm nút **Nhân bản thành bộ mới**.
    - Trường hợp được phép mở khóa: hiển thị danh sách đợt đang dùng + số hồ sơ sẽ bị xóa, checkbox xác nhận *"Tôi hiểu các đợt trên sẽ bị tạm ngưng và toàn bộ hồ sơ đã nộp vào các đợt này sẽ bị xóa"*, nút **Nhân bản bộ mới** (phương án an toàn) và nút nguy hiểm **Tạm ngưng đợt, xóa hồ sơ & mở chỉnh sửa**.
- **Nút Xóa (`RuleSetRowActions` & `use-scoring-manager-list.ts`):**
  - Bỏ yêu cầu phải vô hiệu trước: bộ không có đợt chưa kết thúc nào dùng có thể bấm Xóa trực tiếp (xác nhận 1 bước rồi xóa; nếu vẫn còn đợt chưa kết thúc đang dùng thì hiện `ScoringDeleteBlockedModal` liệt kê các đợt đang chạy).
- **Trạng thái "Đang tạm vô hiệu để chỉnh sửa" (`editingForActiveCycles === true`):**
  - Trên bảng/thẻ danh sách (`scoring-criteria-labels.ts`): hiển thị nhãn riêng rõ ràng **`Đang chỉnh sửa`** (chấm cam/tím) thay vì `Dừng hoạt động` chung chung, giúp nhận biết ngay bộ này đang có đợt tạm ngưng chờ đồng bộ.
  - Trên `RuleSetDetailView` & `RuleSetDetailDock`:
    - Banner nổi bật phía trên: *"Bộ tiêu chí đang tạm vô hiệu để chỉnh sửa. Các đợt đang dùng đã tạm ngưng và sẽ tự đồng bộ sau khi bạn bấm **Hoàn tất & Kích hoạt lại**."*
    - Nút hành động chính ở thanh dưới (Dock): **"Hoàn tất & Kích hoạt lại"** (kiểm tra `criteriaCount > 0` và `formSync.orphanedCodes.length === 0` giống lúc công bố bản nháp).
- **Modal chọn mở đợt sau khi hoàn tất (`RuleSetReopenCyclesModal`):**
  - Tự động bật ngay khi `completeActiveEdit` thành công và `syncedCycles.length > 0`.
  - Hiển thị danh sách từng đợt đã được đồng bộ tiêu chí + mẫu đơn mới, checkbox chọn mở lại (mặc định chọn tất cả đợt `canReopen === true`; đợt quá hạn nộp disable kèm chú thích).
  - Hai nút: **Để sau (giữ tạm ngưng)** và **Mở các đợt đã chọn (N)**.
- **Banner trên màn hình chi tiết đợt (`CycleDetailHeader`):**
  - Khi `cycle.pausedForRuleSetEditVersionId` có giá trị: hiển thị banner thông báo đợt đang tạm ngưng do bộ tiêu chí đang chỉnh sửa, nút **Tiếp tục nhận hồ sơ** bị disable kèm tooltip giải thích.

### 4.3 Cấu trúc component mới (bảo đảm `< 500` dòng/file)
- `frontend/src/features/scoring/components/scoring-criteria/dialogs/rule-set-active-edit-warning-modal.tsx`
- `frontend/src/features/scoring/components/scoring-criteria/dialogs/rule-set-reopen-cycles-modal.tsx`

---

## 5. Xử lý lỗi, đồng thời (Concurrency) & Quyền hạn

1. **Quyền hạn:**
   - Mở khóa sửa bộ đang dùng (`unlock-for-edit`) và mở lại đợt (`reopen-cycles`) yêu cầu người dùng có **cả quyền quản lý bộ tiêu chí** (`isRuleSetManageableByUser`) **lẫn quyền quản lý mọi đợt chưa kết thúc đang gắn bộ đó** (cùng luật phạm vi Khoa/Ngành/Chương trình của `CycleAccess`). Nếu người dùng chỉ quản lý bộ tiêu chí nhưng có đợt thuộc phạm vi khoa/chương trình khác đang dùng → trả `canUnlock: false` trong preview và `403` khi submit, tránh một trưởng ngành vô tình xóa hồ sơ của đợt không thuộc quyền mình.
2. **Tránh race condition:**
   - Toàn bộ kiểm tra `hardBlockers`, tạm ngưng đợt, xóa hồ sơ và cập nhật `editingForActiveCycles` chạy trong 1 MongoDB transaction có điều kiện lọc nguyên tử (`editingForActiveCycles: { $ne: true }`).
   - Trong `complete-edit`, dùng điều kiện `editingForActiveCycles: true` để tránh bấm đúp tạo 2 lần đồng bộ.
   - Trong `cycle-lifecycle`, kiểm tra `pausedForRuleSetEditVersionId: null` trong query nguyên tử khi bật lại `intakePaused = false`.
3. **An toàn dữ liệu đợt đã kết thúc:**
   - Mọi thao tác đọc đợt cũ ưu tiên `cycle.scoringRuleSetSnapshot`, đảm bảo sửa hoặc xóa bộ gốc không làm thay đổi điểm số, tiêu chí hay mẫu đơn của đợt `ENDED`.

---

## 6. Kế hoạch kiểm thử (Test Coverage)

### Backend (`*.spec.ts`)
1. `scoring-cycle-snapshot.spec.ts`: chụp snapshot đầy đủ tiêu chí/Decimal128, resolve từ snapshot vs fallback bản cũ, backfill cho đợt `ENDED`.
2. `scoring-active-edit.service.spec.ts`:
   - Preview trả đúng `activeCycles`, số hồ sơ và `hardBlockers` (đợt đã duyệt Hiệu trưởng, đợt đã có `CLASS_ASSIGNED` / enrollment, đợt ngoài phạm vi quản lý).
   - `unlockVersionForEdit`: tạm ngưng đợt, xóa `applications` + `application_submissions` + `application_status_transitions`, reset `proposal` + `reviewRevision`, mở khóa thành tích kho không còn liên kết, xóa khai báo riêng của đợt, vô hiệu tạm bộ tiêu chí (`editingForActiveCycles: true`), gửi thông báo sinh viên.
   - `completeActiveEdit`: validate tiêu chí & mẫu đơn, kích hoạt lại bộ, đồng bộ `scoringRuleSetSnapshot` & `applicationFormTemplate` sang các đợt tạm ngưng, re-seed roster `DRAFT` cho đợt `PROMOTION`/`COMPLETION`, gỡ `pausedForRuleSetEditVersionId`.
   - `reopenSyncedCycles`: mở lại các đợt được chọn, bỏ qua đợt quá hạn nộp, thông báo mở đợt.
3. Cập nhật `scoring.published-edit.spec.ts`, `scoring.archive.spec.ts`, `program-cycles.service.spec.ts`:
   - Bộ chỉ gắn đợt `ENDED` → cho sửa trực tiếp & xóa trực tiếp + backfill snapshot.
   - Đợt có `pausedForRuleSetEditVersionId` → chặn `updateIntakePaused(false)`.

### Frontend (`*.test.tsx`)
1. `rule-set-active-edit-warning-modal.test.tsx`: kiểm tra hiển thị cảnh báo, bắt buộc tick checkbox, trạng thái hard blocker chuyển hướng sang nhân bản.
2. `rule-set-reopen-cycles-modal.test.tsx`: kiểm tra mặc định tick các đợt mở được, disable đợt quá hạn, gọi `reopenSyncedCycles` đúng danh sách đã chọn.
3. Cập nhật `scoring-criteria-view.test.tsx` / `rule-set-detail` tests cho luồng sửa trực tiếp, xóa trực tiếp, mở khóa sửa bộ đang dùng và hoàn tất chỉnh sửa.
