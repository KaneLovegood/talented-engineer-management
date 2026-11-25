# Wizard Tạo Bộ Tiêu Chí 3 Bước (Concept 7) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chuyển luồng tạo bộ tiêu chí sang Wizard 3 bước liền mạch (`1. Thông tin chung` → `2. Tiêu chí đánh giá` → `3. Thiết kế mẫu đơn` → kích hoạt sang `PUBLISHED`) theo giao diện Concept 7 (Silent Canvas + Floating Dock), kèm lưu nháp chủ động, tự động lưu khi rời trang đột ngột, mở lại `v1 DRAFT` từ tab Bản nháp và mở khóa cập nhật Khóa áp dụng (`entryCohortCode`).

**Architecture:** Sử dụng kiến trúc lưu nháp lũy tiến trên server (`v1 DRAFT`): Bước 1 chưa đủ trường bắt buộc tự lưu tạm vào `localStorage` theo tài khoản kết hợp `useWorkspaceFormDraft`; ngay khi đủ thông tin hoặc sang Bước 2–3 thì tạo/đồng bộ trực tiếp lên `v1 DRAFT` trên backend kèm auto-save debounce (`800ms` thông tin chung, `1200ms` mẫu đơn) và flush `fetch(..., { credentials: 'include', keepalive: true })` trên `pagehide`/`visibilitychange`. Bước cuối tự flush thay đổi đang chờ rồi gọi `publishVersion` chuyển bộ tiêu chí sang trạng thái Đang hoạt động (`PUBLISHED`).

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript 5, `@tanstack/react-query` 5, Tailwind CSS 4, Lucide React, Vitest 4 (Frontend); NestJS 11, Mongoose, `class-validator`, Jest (Backend).

**Spec:** [`docs/superpowers/specs/2026-11-25-scoring-ruleset-create-wizard-design.md`](../specs/2026-11-25-scoring-ruleset-create-wizard-design.md)

## Global Constraints

- Mỗi file mã nguồn (`.ts`, `.tsx`) tuyệt đối ≤ 500 dòng (`AGENTS.md`).
- Không chạy `git commit` trừ khi người dùng yêu cầu rõ ràng; bảo toàn toàn bộ thay đổi chưa commit sẵn có trên nhánh.
- Không tự ý chạy `lint`/`typecheck`/`build`/test sau khi code trừ khi người dùng yêu cầu rõ ràng (`.agents/PROJECT_MAP.md`); các lệnh kiểm chứng trong từng task là lệnh chuẩn để chạy khi được yêu cầu.
- Sắp xếp import theo chuẩn `eslint-plugin-simple-import-sort` (external → `@/` → relative), không để biến hoặc import thừa.
- Hằng số kỹ thuật cố định từ spec: `KEEPALIVE_MAX_BYTES = 60_000`; khóa `localStorage`: `kstn_scoring_wizard_step1:<userId>`, `kstn_scoring_wizard_step:<userId>:<ruleSetId>`, `kstn_scoring_wizard_form_backup:<userId>:<versionId>`; thời gian debounce: Bước 1 cục bộ `300ms`, Bước 1 server `800ms`, Bước 3 mẫu đơn `1200ms`.

## Review Focus

1. **Đổi `templateKind` trên bộ tiêu chí đã từng công bố hoặc đã có nhiều phiên bản (`v1` + `v1.1`)** — `RuleSetsWrite.updateRuleSet` chỉ cho phép đổi `templateKind` khi bộ tiêu chí có duy nhất 1 phiên bản với `versionNumber === 1 && status === 'DRAFT'`; mọi trường hợp đã `PUBLISHED` hoặc `versions.length > 1` phải ném `ConflictException` → kiểm chứng trong **Task 1** (`scoring-rule-sets-write.spec.ts`).
2. **Đổi `entryCohortCode` gây trùng `(ownerMajorHeadId, entryCohortCode, name)` (Mongo error `11000`)** — Khi cập nhật `entryCohortCode` bị trùng tên cùng khóa, `RuleSetsWrite.updateRuleSet` phải bắt mã `11000` và ném `ConflictException('Bộ tiêu chí cùng tên đã tồn tại trong chương trình.')` → kiểm chứng trong **Task 1** (`scoring-rule-sets-write.spec.ts`).
3. **Nháp cục bộ Bước 1 ghi đè nhầm luồng Sao chép (`sourceRuleSetId` / `systemTemplateId` / `libraryTemplateId`) hoặc rò rỉ giữa 2 `userId`** — `loadStep1LocalDraft(userId, sourceSignature)` phải cô lập theo `userId`, trả về `null` khi `sourceSignature` không khớp hoặc JSON hỏng → kiểm chứng trong **Task 2** (`wizard-draft-storage.test.ts`).
4. **Payload mẫu đơn vượt giới hạn `keepalive` (`> 60_000` bytes) hoặc bắn lặp 2 lần khi `visibilitychange` + `pagehide` cùng kích hoạt** — `sendKeepaliveJson` trả về `false` không gọi `fetch` khi `byteLength > 60_000`, đồng thời `saveFormTemplateBackup` vẫn lưu dự phòng vào `localStorage`; `createKeepaliveCreateGuard` chặn gửi `POST` tạo nháp trùng cho cùng fingerprint → kiểm chứng trong **Task 2** (`wizard-draft-storage.test.ts`).
5. **Mở nhầm bản nháp clone (`v1.1`, `v2`) hoặc bản chỉ xem (`isManageable === false`) vào Wizard tạo mới** — `shouldResumeInCreateWizard` chỉ trả về `true` cho `!isSystemTemplate && isManageable !== false && versionNumber === 1 && status === 'DRAFT'` (và `versions.length === 1` khi đã tải danh sách phiên bản); thứ tự chọn bước tuân thủ `urlStep ?? savedStep ?? (criteriaCount === 0 ? 2 : 3)` → kiểm chứng trong **Task 3** (`wizard-routing.test.ts`).

---

## File Structure

| Thao tác | File | Trách nhiệm chính |
| :--- | :--- | :--- |
| Modify | `backend/src/scoring/dto/update-rule-set.dto.ts` | Bổ sung `entryCohortCode?: string` (validate `^K\d+$`). |
| Modify | `backend/src/scoring/services/scoring-rule-sets-write.ts` | Cho phép cập nhật `entryCohortCode`; cho phép đổi `templateKind` khi chỉ có `v1 DRAFT`. |
| Create | `backend/src/scoring/services/scoring-rule-sets-write.spec.ts` | Unit test cho `updateRuleSet` (`entryCohortCode`, `11000`, `templateKind` trên `v1 DRAFT` vs `PUBLISHED`). |
| Modify | `frontend/src/features/scoring/types/scoring.types.ts` | Thêm `entryCohortCode?: string` vào `UpdateRuleSetInput`. |
| Modify | `frontend/src/features/scoring/components/scoring-criteria/setup/use-rule-set-form.ts` | Gửi `entryCohortCode` khi lưu ở chế độ chỉnh sửa chi tiết. |
| Modify | `frontend/src/features/scoring/components/scoring-criteria/setup/rule-set-setup-fields.tsx` | Mở khóa ô Khóa áp dụng khi đang ở chế độ chỉnh sửa chi tiết (`isCohortReadOnly = isReadOnly`). |
| Create | `frontend/src/features/scoring/components/scoring-criteria/setup/wizard/wizard.types.ts` | Định nghĩa `WizardStep`, `WizardSaveStatus`, `WizardStep1Draft`, `WizardFormBackupRecord`, props chính. |
| Create | `frontend/src/features/scoring/components/scoring-criteria/setup/wizard/wizard-draft-storage.ts` | Helper đọc/ghi/xóa `localStorage` và gửi `fetch(..., { keepalive: true })` an toàn ngưỡng 60KB. |
| Create | `frontend/src/features/scoring/components/scoring-criteria/setup/wizard/wizard-draft-storage.test.ts` | Unit test `wizard-draft-storage.ts`. |
| Create | `frontend/src/features/scoring/components/scoring-criteria/setup/wizard/wizard-routing.ts` | Logic phân luồng `shouldResumeInCreateWizard`, `resolveInitialWizardStep`, `parseWizardStepParam`, `buildWizardUrl`. |
| Create | `frontend/src/features/scoring/components/scoring-criteria/setup/wizard/wizard-routing.test.ts` | Unit test `wizard-routing.ts`. |
| Create | `frontend/src/features/scoring/components/scoring-criteria/setup/wizard/use-wizard-autosave.ts` | Auto-save debounce 3 kênh (Bước 1 local, Bước 1 server, Bước 3 mẫu đơn), `flushPendingSaves` và listener `pagehide`/`visibilitychange`. |
| Create | `frontend/src/features/scoring/components/scoring-criteria/setup/wizard/use-rule-set-wizard.ts` | Hook điều phối trọn bộ 3 bước Wizard, nạp nguồn/nháp, chuyển bước, `Lưu nháp`, `Hoàn tất & Kích hoạt`, `Xóa nháp`. |
| Create | `frontend/src/features/scoring/components/scoring-criteria/setup/wizard/wizard-floating-dock.tsx` | Thanh Floating Dock nổi ở đáy trang (`rounded-full`, responsive 2 hàng `< sm`). |
| Create | `frontend/src/features/scoring/components/scoring-criteria/setup/wizard/wizard-criteria-step.tsx` | Bước 2: danh sách tiêu chí, thêm/sửa/xóa, `Chuẩn tiếng Anh`, nhúng `Dùng lại`. |
| Create | `frontend/src/features/scoring/components/scoring-criteria/setup/wizard/wizard-form-step.tsx` | Bước 3: nhúng `ApplicationFormCanvas`, `TemplateFormImportModal`, `FormTemplateSyncBanner`, ghi chú tùy chọn. |
| Create | `frontend/src/features/scoring/components/scoring-criteria/setup/wizard/rule-set-create-wizard.tsx` | Khung Concept 7 (`DriveSheetMain`, Silent Top Bar, điều phối 3 bước, Floating Dock, modal xác nhận). |
| Modify | `frontend/src/features/scoring/components/scoring-criteria/views/scoring-criteria-subviews.tsx` | Chuyển `ScoringCriteriaCreateView` sang render `RuleSetCreateWizard`. |
| Modify | `frontend/src/features/scoring/components/scoring-criteria/views/scoring-criteria-view.tsx` | Hỗ trợ query `ruleSetId`/`versionId`/`step` khi tạo mới và tự mở lại Wizard cho bản nháp `v1 DRAFT`. |

---

### Task 1: Mở cập nhật `entryCohortCode` & `templateKind` (`v1 DRAFT`) ở Backend + Form Chi tiết

**Files:**
- Modify: `backend/src/scoring/dto/update-rule-set.dto.ts`
- Modify: `backend/src/scoring/services/scoring-rule-sets-write.ts`
- Test: `backend/src/scoring/services/scoring-rule-sets-write.spec.ts`
- Modify: `frontend/src/features/scoring/types/scoring.types.ts`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/setup/use-rule-set-form.ts`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/setup/rule-set-setup-fields.tsx`

**Interfaces:**
- Consumes: `CreateRuleSetDto` (`^K\d+$`), `RuleSetsWrite.updateRuleSet`, `ScoringRuleSetVersionDocument` (`versionNumber`, `status`), `UpdateRuleSetInput` (`scoring.types.ts`).
- Produces:
  - `UpdateRuleSetDto.entryCohortCode?: string`
  - `RuleSetsWrite.updateRuleSet(user, ruleSetId, dto)` hỗ trợ `entryCohortCode` và đổi `templateKind` khi chỉ có duy nhất phiên bản `v1 DRAFT`
  - `UpdateRuleSetInput.entryCohortCode?: string` ở frontend

- [ ] **Step 1: Viết failing tests trong `backend/src/scoring/services/scoring-rule-sets-write.spec.ts`**

Viết 4 unit tests mock `connection`, `ruleSetModel`, `versionModel`, `access`, `accessScope`, `audit`, `read`, `requireOwnedRuleSet`:
1. `it('allows updating entryCohortCode on an existing rule set')` — truyền `entryCohortCode: ' K22 '` và kiểm tra `ruleSetModel.updateOne` nhận `{ $set: { entryCohortCode: 'K22' } }`.
2. `it('throws ConflictException when updating entryCohortCode causes duplicate key 11000')` — `ruleSetModel.updateOne` reject `{ code: 11000 }` → expect `ConflictException('Bộ tiêu chí cùng tên đã tồn tại trong chương trình.')`.
3. `it('allows changing templateKind when only v1 DRAFT exists')` — `ruleSet.templateKind = 'ADMISSION'`, `versionModel.find` trả `[{ versionNumber: 1, status: 'DRAFT' }]`, `dto.templateKind = 'PROMOTION'` → `updateOne` cập nhật `templateKind: 'PROMOTION'`.
4. `it('rejects changing templateKind when rule set has published version or multiple versions')` — test cả `[{ versionNumber: 1, status: 'PUBLISHED' }]` và `[{ versionNumber: 1, status: 'PUBLISHED' }, { versionNumber: 1.1, status: 'DRAFT' }]` → đều expect `ConflictException('Không thể đổi loại của bộ tiêu chí đã được phân loại.')`.

- [ ] **Step 2: Chạy test để xác nhận fail**

Run: `pnpm --filter backend test -- src/scoring/services/scoring-rule-sets-write.spec.ts`
Expected: FAIL vì `updateRuleSet` chưa gán `entryCohortCode` và ném lỗi cho mọi thay đổi `templateKind`.

- [ ] **Step 3: Cập nhật `backend/src/scoring/dto/update-rule-set.dto.ts` và `backend/src/scoring/services/scoring-rule-sets-write.ts`**

- Trong `UpdateRuleSetDto`: import thêm `Matches` từ `'class-validator'`, thêm field:
  ```ts
  @IsOptional()
  @IsString()
  @Matches(/^K\d+$/, {
    message: 'Khóa áp dụng phải có dạng K theo sau bởi chữ số, ví dụ K18.',
  })
  @MaxLength(100)
  entryCohortCode?: string;
  ```
- Trong `RuleSetsWrite.updateRuleSet(user, ruleSetId, dto)`:
  - Nếu `dto.entryCohortCode !== undefined`, gán `updateFields.entryCohortCode = dto.entryCohortCode.trim();`.
  - Khi `dto.templateKind !== undefined`: nếu `ruleSet.templateKind && ruleSet.templateKind !== dto.templateKind`, truy vấn `await this.versionModel.find({ scoringRuleSetId: ruleSetId }).select({ versionNumber: 1, status: 1 }).lean().exec()`; chỉ cho phép tiếp tục khi `versions.length === 1 && versions[0].versionNumber === 1 && versions[0].status === 'DRAFT'`, ngược lại ném `new ConflictException('Không thể đổi loại của bộ tiêu chí đã được phân loại.')`.

- [ ] **Step 4: Cập nhật Frontend `scoring.types.ts`, `use-rule-set-form.ts` và `rule-set-setup-fields.tsx`**

- `frontend/src/features/scoring/types/scoring.types.ts`: thêm `entryCohortCode?: string;` vào `UpdateRuleSetInput`.
- `use-rule-set-form.ts`: trong `updateRuleSet(ruleSet.id, { ... })` bổ sung `...(applicableCohort.trim() ? { entryCohortCode: \`K\${applicableCohort.trim()}\` } : {})`.
- `rule-set-setup-fields.tsx`: đổi `const isCohortReadOnly = isDetailMode || isReadOnly;` thành `const isCohortReadOnly = isReadOnly;`.

- [ ] **Step 5: Chạy test Backend để xác nhận pass**

Run: `pnpm --filter backend test -- src/scoring/services/scoring-rule-sets-write.spec.ts`
Expected: PASS (4/4 tests).

---

### Task 2: Kiểu dữ liệu Wizard & Tiện ích Lưu trữ Nháp / Keepalive

**Files:**
- Create: `frontend/src/features/scoring/components/scoring-criteria/setup/wizard/wizard.types.ts`
- Create: `frontend/src/features/scoring/components/scoring-criteria/setup/wizard/wizard-draft-storage.ts`
- Test: `frontend/src/features/scoring/components/scoring-criteria/setup/wizard/wizard-draft-storage.test.ts`

**Interfaces:**
- Consumes: `CreateRuleSetInput`, `PublicationScope` (`@/features/scoring/types/scoring.types`), `CanvasDocumentBlock` (`@/features/admission-cycles/types/application-form-template.types`).
- Produces (`wizard.types.ts`):
  - `export type WizardStep = 1 | 2 | 3;`
  - `export type WizardSaveStatus = 'idle' | 'local-saved' | 'saving' | 'saved' | 'error';`
  - `export interface WizardStep1Draft` (`sourceSignature: string`, `name: string`, `managingDepartment: string`, `majorCode: string`, `majorName: string`, `applicableCohort: string`, `templateKind: NonNullable<CreateRuleSetInput['templateKind']>`, `publicationScope: PublicationScope`, `description: string`, `savedAt: string`)
  - `export interface WizardFormBackupRecord` (`blocks: CanvasDocumentBlock[]`, `baseUpdatedAt: string | null`, `savedAt: string`)
  - `export interface RuleSetCreateWizardProps` (kế thừa toàn bộ `initial*`, `onCancel`, `onCreated`, cộng thêm `initialRuleSetId?: string`, `initialVersionId?: string`, `initialStep?: WizardStep`, `onActivated?: (ruleSetId: string, versionId: string) => void`)
- Produces (`wizard-draft-storage.ts`):
  - `KEEPALIVE_MAX_BYTES = 60_000`
  - `buildSourceSignature(params: { systemTemplateId?: string; sourceRuleSetId?: string; libraryTemplateId?: string }): string`
  - `loadStep1LocalDraft(userId: string | null | undefined, sourceSignature: string): WizardStep1Draft | null`
  - `saveStep1LocalDraft(userId: string | null | undefined, draft: WizardStep1Draft): boolean`
  - `clearStep1LocalDraft(userId: string | null | undefined): void`
  - `loadWizardStep(userId: string | null | undefined, ruleSetId: string): WizardStep | null`
  - `saveWizardStep(userId: string | null | undefined, ruleSetId: string, step: WizardStep): void`
  - `clearWizardStep(userId: string | null | undefined, ruleSetId: string): void`
  - `loadFormTemplateBackup(userId: string | null | undefined, versionId: string): WizardFormBackupRecord | null`
  - `saveFormTemplateBackup(userId: string | null | undefined, versionId: string, record: WizardFormBackupRecord): boolean`
  - `clearFormTemplateBackup(userId: string | null | undefined, versionId: string): void`
  - `clearAllWizardLocalState(userId: string | null | undefined, options?: { ruleSetId?: string; versionId?: string }): void`
  - `getUtf8ByteLength(text: string): number`
  - `sendKeepaliveJson(params: { url: string; method: 'POST' | 'PUT'; payload: unknown; fetchImpl?: typeof fetch }): boolean`
  - `createKeepaliveCreateGuard(): { markSent: (fingerprint: string) => void; canSend: (fingerprint: string) => boolean }`

- [ ] **Step 1: Tạo `wizard.types.ts`**

Định nghĩa chính xác các interface ở khối `Interfaces` (dưới 90 dòng).

- [ ] **Step 2: Viết failing tests trong `wizard-draft-storage.test.ts`**

Bao phủ tối thiểu 6 test cases (mỗi test rõ ràng giá trị nhập/xuất, bao gồm Review Focus #3 và #4):
1. Cô lập theo `userId`: lưu nháp cho `user-a` không thể đọc bằng `user-b`; JSON lỗi trả `null` và dọn key hỏng.
2. Kiểm tra `sourceSignature`: lưu nháp với `sourceSignature = 'fresh'` nhưng đọc bằng `'src:rs-1'` phải trả `null` để không ghi đè luồng Sao chép.
3. `saveWizardStep` / `loadWizardStep` / `clearWizardStep` với key `kstn_scoring_wizard_step:<userId>:<ruleSetId>` chỉ chấp nhận `1 | 2 | 3`.
4. `saveFormTemplateBackup` / `loadFormTemplateBackup` / `clearFormTemplateBackup` với key `kstn_scoring_wizard_form_backup:<userId>:<versionId>`.
5. `sendKeepaliveJson`:
   - Payload `<= 60_000` bytes gọi `fetch('/api/scoring/versions/v1/form-template', { method: 'PUT', credentials: 'include', keepalive: true, headers: { 'Content-Type': 'application/json' }, body })` và trả về `true`.
   - Payload `> 60_000` bytes trả về `false` và **không** gọi `fetch`.
6. `createKeepaliveCreateGuard`: lần đầu `canSend('fp-1')` là `true`; sau `markSent('fp-1')` gọi lại với `'fp-1'` trả về `false`; khi đổi sang `'fp-2'` trả về `true`.

- [ ] **Step 3: Chạy test để xác nhận fail**

Run: `pnpm --filter frontend exec vitest run src/features/scoring/components/scoring-criteria/setup/wizard/wizard-draft-storage.test.ts`
Expected: FAIL với lỗi module `wizard-draft-storage` chưa tồn tại.

- [ ] **Step 4: Cài đặt `wizard-draft-storage.ts`**

Bọc mọi thao tác `window.localStorage`, `JSON.parse`, `JSON.stringify`, `TextEncoder` trong helper an toàn `try/catch`; dùng chính xác 3 tiền tố khóa từ Global Constraints; viết JSDoc ngắn cho các hàm export; giữ file < 200 dòng.

- [ ] **Step 5: Chạy test để xác nhận pass**

Run: `pnpm --filter frontend exec vitest run src/features/scoring/components/scoring-criteria/setup/wizard/wizard-draft-storage.test.ts`
Expected: PASS (6/6 tests).

---

### Task 3: Helper Phân luồng Định tuyến `v1 DRAFT` & Khôi phục Bước

**Files:**
- Create: `frontend/src/features/scoring/components/scoring-criteria/setup/wizard/wizard-routing.ts`
- Test: `frontend/src/features/scoring/components/scoring-criteria/setup/wizard/wizard-routing.test.ts`

**Interfaces:**
- Consumes: `WizardStep` (`./wizard.types`), `RuleSetVersion`, `ScoringRuleSet` (`@/features/scoring/types/scoring.types`).
- Produces (`wizard-routing.ts`):
  - `parseWizardStepParam(rawStep: string | null | undefined): WizardStep | undefined`
  - `shouldResumeInCreateWizard(params: { isSystemTemplate?: boolean; isManageable?: boolean; ruleSet?: Pick<ScoringRuleSet, 'isManageable' | 'latestVersion'> | null; versions?: ReadonlyArray<Pick<RuleSetVersion, 'versionNumber' | 'status'>> }): boolean`
  - `resolveInitialWizardStep(params: { urlStep?: WizardStep; savedStep?: WizardStep | null; hasRuleSetId: boolean; criteriaCount: number }): WizardStep`
  - `buildWizardUrl(params: { ruleSetId?: string; versionId?: string; step?: WizardStep }): string`

- [ ] **Step 1: Viết failing tests trong `wizard-routing.test.ts`**

Bao phủ tối thiểu 4 test cases (kèm Review Focus #5):
1. `parseWizardStepParam`: `'1' → 1`, `'2' → 2`, `'3' → 3`, `'0' / '4' / null / 'abc' → undefined`.
2. `shouldResumeInCreateWizard`:
   - `true` cho `{ isManageable: true, latestVersion: { versionNumber: 1, status: 'DRAFT' } }` hoặc `versions: [{ versionNumber: 1, status: 'DRAFT' }]`.
   - `false` cho `isSystemTemplate: true`, `isManageable: false`, `versionNumber: 1` với `status: 'PUBLISHED'`, `versionNumber: 2` với `status: 'DRAFT'`, và mảng `versions` có độ dài `2` (`v1 PUBLISHED` + `v1.1 DRAFT`).
3. `resolveInitialWizardStep`:
   - Khi `!hasRuleSetId`: luôn trả về `1`.
   - Khi `hasRuleSetId`: ưu tiên `urlStep` → `savedStep` → `(criteriaCount === 0 ? 2 : 3)`.
4. `buildWizardUrl`: sinh `/dashboard/scoring?action=create` hoặc nối đúng `ruleSetId`, `versionId`, `step`.

- [ ] **Step 2: Chạy test để xác nhận fail**

Run: `pnpm --filter frontend exec vitest run src/features/scoring/components/scoring-criteria/setup/wizard/wizard-routing.test.ts`
Expected: FAIL với lỗi module `wizard-routing` chưa tồn tại.

- [ ] **Step 3: Cài đặt `wizard-routing.ts`**

Cài đặt đúng 4 hàm sạch gọn (< 80 dòng) và export kiểu/hàm đầy đủ.

- [ ] **Step 4: Chạy test để xác nhận pass**

Run: `pnpm --filter frontend exec vitest run src/features/scoring/components/scoring-criteria/setup/wizard/wizard-routing.test.ts`
Expected: PASS (4/4 tests).

---

### Task 4: Hooks Điều phối Auto-Save & Luồng 3 Bước (`use-wizard-autosave.ts` + `use-rule-set-wizard.ts`)

**Files:**
- Create: `frontend/src/features/scoring/components/scoring-criteria/setup/wizard/use-wizard-autosave.ts`
- Create: `frontend/src/features/scoring/components/scoring-criteria/setup/wizard/use-rule-set-wizard.ts`

**Interfaces:**
- Consumes:
  - `wizard-draft-storage.ts`, `wizard-routing.ts`, `wizard.types.ts`
  - `programCreationOptionsQueryOptions`, `listTemplates`
  - `scoring.api.ts`: `createRuleSet`, `updateRuleSet`, `updateVersionFormTemplate`, `publishVersion`, `deleteRuleSet`, `scoringErrorMessage`
  - `scoring.queries.ts`: `ruleSetQueryOptions`, `versionsQueryOptions`, `criteriaQueryOptions`, `versionFormTemplateQueryOptions`, `systemTemplatesQueryOptions`, `scoringQueryKeys`
  - `useWorkspaceFormDraft` (`formKey: 'scoring-ruleset-create'`)
  - `computeFormTemplateSyncStatus`, `pruneStaleHiddenFieldLabels` (`@/features/scoring/utils/form-template-sync`)
- Produces:
  - `useWizardAutosave(...)`: trả về `{ saveStatus, savedAtLabel, markSavedNow, flushPendingSaves, resetLocalCreateGuard }`
  - `useRuleSetWizard(props: RuleSetCreateWizardProps)`: trả về toàn bộ state & action cho `RuleSetCreateWizard` (`ruleSetId`, `versionId`, `step`, `isSubViewOpen`, `setIsSubViewOpen`, `isStep1Valid`, `canProceedFromStep1`, `saveStatus`, `savedAtLabel`, `step1Fields`, `criteria`, `criteriaQuery`, `liveBlocks`, `setLiveBlocks`, `formTemplateQuery`, `formSync`, `hasAnyDraftToDiscard`, `goToStep`, `handleNextStep`, `handleSaveDraftNow`, `handleExitPreservingDraft`, `requestActivate`, `confirmActivate`, `showUnassignedConfirm`, `setShowUnassignedConfirm`, `showDiscardConfirm`, `setShowDiscardConfirm`, `requestDiscardDraft`, `confirmDiscardDraft`, `isActivating`, `isDiscarding`, `error`, `setError`, `copySourceName`).

- [ ] **Step 1: Cài đặt `use-wizard-autosave.ts`**

Tách riêng toàn bộ cơ chế hẹn giờ và thoát trang an toàn (~170 dòng):
- **Khi chưa có `ruleSetId`:** debounce `300ms` ghi `WizardStep1Draft` qua `saveStep1LocalDraft(userId, ...)`. Trong listener `pagehide` và `visibilitychange` (`document.visibilityState === 'hidden'`):
  - Luôn ghi đồng bộ `saveStep1LocalDraft`.
  - Nếu `isStep1Valid && hasUserOrSourceContent && keepaliveCreateGuard.canSend(fingerprint)`: gọi `sendKeepaliveJson({ url: '/api/scoring/rule-sets', method: 'POST', payload: buildCreatePayload() })`, rồi `clearStep1LocalDraft(userId)` + `markSent(fingerprint)`.
- **Khi đã có `ruleSetId` + `versionId`:**
  - Nếu Bước 1 dirty so với `lastSavedMetaJson`: debounce `800ms` gọi `updateRuleSet(ruleSetId, updatePayload)`; trên `pagehide` gọi `sendKeepaliveJson({ url: \`/api/scoring/rule-sets/\${ruleSetId}\`, method: 'PUT', payload: updatePayload })`.
  - Nếu Bước 3 mẫu đơn (`cleanedBlocks`) dirty so với `lastSavedFormJson`: debounce `1200ms` gọi `updateVersionFormTemplate(versionId, nextConfig)`; trên `pagehide` gọi `sendKeepaliveJson({ url: \`/api/scoring/versions/\${versionId}/form-template\`, method: 'PUT', payload: { applicationFormTemplate: nextConfig } })` (chỉ chạy nếu `<= 60_000` bytes) **và** luôn lưu `saveFormTemplateBackup(userId, versionId, ...)` để khôi phục nếu kích thước lớn hoặc rớt mạng (chỉ xóa backup sau khi API `PUT` thành công).
- Cung cấp `flushPendingSaves(): Promise<boolean>` dùng chung trước khi chuyển bước, bấm `Lưu nháp`, bấm `BackButton`, hoặc bấm `Hoàn tất & Kích hoạt`. Nếu lỗi trong lúc auto-save ngầm: set `saveStatus = 'error'` (không bắn toast liên tục); chỉ reject / thông báo lỗi khi gọi từ hành động chủ động.

- [ ] **Step 2: Cài đặt `use-rule-set-wizard.ts`**

Xử lý trọn vẹn vòng đời Wizard (~330 dòng):
- Tích hợp `useAuthSession`, `useQueryClient`, `useRouter`, `useWorkspaceFormDraft` (`formKey: 'scoring-ruleset-create'`, chỉ bật khi `!ruleSetId && !hasCopySource`).
- Nạp thông tin Bước 1 theo thứ tự ưu tiên: nếu có `initialRuleSetId` → fetch `ruleSetQueryOptions`, `versionsQueryOptions`, `criteriaQueryOptions`, `versionFormTemplateQueryOptions` và hydrate metadata + kiểm tra `loadFormTemplateBackup` (khôi phục nếu `backup.baseUpdatedAt` mới hơn hoặc khớp phiên bản còn chưa flush); nếu không có `ruleSetId` → nạp từ nguồn sao chép (`resolvedSourceRuleSet` / `resolvedSourceLibraryItem`) hoặc `loadStep1LocalDraft(userId, sourceSignature)`.
- Đảm bảo chọn đúng `versionId` của `v1 DRAFT` khi mở lại bằng `ruleSetId` mà chưa truyền `versionId`.
- Đồng bộ `useEffect` chọn Khoa mặc định (`FIT` / đơn vị đầu tiên) và Ngành mặc định giống `useRuleSetForm`, đồng thời ghi nhớ bước hiện tại qua `saveWizardStep(userId, ruleSetId, step)` và cập nhật URL qua `router.replace(buildWizardUrl(...))` khi vừa tạo mới `ruleSetId`.
- Xử lý `ensureDraftCreated()`: nếu chưa có `ruleSetId`, validate 4 trường bắt buộc rồi gọi `createRuleSet`, nhận `created.id` và `created.latestVersion?.id`, xóa nháp Bước 1 local + `useWorkspaceFormDraft`, invalidate `ruleSetsRoot()`, chuyển `ruleSetId`/`versionId`.
- Xử lý `goToStep(targetStep)`: flush thay đổi chờ → nếu chưa có `ruleSetId` và `targetStep > 1`, gọi `ensureDraftCreated()` → cập nhật `step`.
- Xử lý `handleSaveDraftNow()`: flush hoặc tạo `v1 DRAFT` nếu đủ 4 trường (nếu chưa đủ ở Bước 1 thì ghi ngay `saveStep1LocalDraft` và hiện `notification.info` nêu rõ cần đủ Tên, Khoa, Ngành, Khóa để lưu lên hệ thống).
- Xử lý `requestActivate` & `confirmActivate`: flush toàn bộ → chặn nếu `criteria.length === 0` hoặc `formSync.orphanedCodes.length > 0` → nếu `templateKind === 'ADMISSION' && formSync.unassignedCriteria.length > 0` thì bật `showUnassignedConfirm` → khi xác nhận, `fetchQuery(versionsQueryOptions(ruleSetId))` lấy `updatedAt` mới nhất rồi `publishVersion` → xóa trạng thái tạm `clearAllWizardLocalState` → invalidate `scoringQueryKeys.all` → gọi `onActivated?.(ruleSetId, versionId)` hoặc `onCreated?.(...)`.
- Xử lý `requestDiscardDraft` & `confirmDiscardDraft`: chưa có `ruleSetId` → dọn nháp local và thoát về danh sách; đã có `ruleSetId` → bật `showDiscardConfirm`, xác nhận xong gọi `deleteRuleSet(ruleSetId)` → dọn nháp local → invalidate `ruleSetsRoot()` → gọi `onCancel()`.

---

### Task 5: Bộ Component Giao diện Concept 7 (`WizardFloatingDock`, `WizardCriteriaStep`, `WizardFormStep`, `RuleSetCreateWizard`)

**Files:**
- Create: `frontend/src/features/scoring/components/scoring-criteria/setup/wizard/wizard-floating-dock.tsx`
- Create: `frontend/src/features/scoring/components/scoring-criteria/setup/wizard/wizard-criteria-step.tsx`
- Create: `frontend/src/features/scoring/components/scoring-criteria/setup/wizard/wizard-form-step.tsx`
- Create: `frontend/src/features/scoring/components/scoring-criteria/setup/wizard/rule-set-create-wizard.tsx`

**Interfaces:**
- Consumes: `RuleSetSetupFields` (`../rule-set-setup-fields`), `DriveSheetMain`, `BackButton`, `Button`, `ConfirmationModal`, `SimpleTooltip`, `ScoringCriteriaTable`, `ScoringCriterionForm`, `ScoringCriterionDetailDrawer`, `ScoringCriterionScoreExampleDialog`, `ScoringCriteriaReuseView`, `EnglishBenchmarkModal`, `ApplicationFormCanvas`, `TemplateFormImportModal`, `FormTemplateSyncBanner`, `useRuleSetWizard`.
- Produces: `RuleSetCreateWizard(props: RuleSetCreateWizardProps)`.

- [ ] **Step 1: Cài đặt `wizard-floating-dock.tsx` (~140 dòng)**

Render `<div className="sticky bottom-4 z-30 mt-6 flex justify-center px-3 pointer-events-none">`:
- Khung Dock `pointer-events-auto` hỗ trợ cả desktop (`rounded-full`) và mobile 390px (`flex-wrap justify-center rounded-2xl sm:rounded-full`), nền `bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-lg dark:bg-neutral-900/95 dark:border-neutral-700`.
- Cụm bước: `1. Thông tin` · `2. Tiêu chí (${criteriaCount})` · `3. Mẫu đơn` (gắn chú thích nhỏ *(Tùy chọn)* khi `templateKind !== 'ADMISSION'`).
- Nút `Lưu nháp` (`variant="ghost"`/`drive-outline`).
- Nút chính (`variant="drive-primary"`, `shape="pill"`): `Tiếp tục →` ở Bước 1 & 2; `Hoàn tất & Kích hoạt` ở Bước 3 (bọc `SimpleTooltip` giải thích lý do khi disabled vì `0 tiêu chí` hoặc `orphanedCodes.length > 0`).

- [ ] **Step 2: Cài đặt `wizard-criteria-step.tsx` (~240 dòng)**

- Khi `showReuseView` bật → render `<ScoringCriteriaReuseView targetRuleSetId={ruleSetId} targetVersionId={versionId} ... />` (tự động báo `onSubViewOpenChange(true)`).
- Khi `showCriterionForm` hoặc `Boolean(editingCriterion)` bật → render `<CriterionErrorBoundary><ScoringCriterionForm ... /></CriterionErrorBoundary>` (báo `onSubViewOpenChange(true)`).
- Khi đang ở màn hình Bước 2 chính (`max-w-[1040px] mx-auto`):
  - Header gọn: tiêu đề `Tiêu chí đánh giá`, tóm tắt `${criteria.length} tiêu chí · Tổng điểm tối đa ${totalMaxScore} điểm`, 3 nút `Chuẩn tiếng Anh`, `Dùng lại`, `+ Thêm tiêu chí`.
  - Bảng `ScoringCriteriaTable` (hoặc trạng thái rỗng sạch kiểu Google Workspace khi `criteria.length === 0` với nút `Dùng lại` & `+ Thêm tiêu chí đầu tiên`).
  - Các overlay: `EnglishBenchmarkModal`, `ScoringCriterionDetailDrawer`, `ScoringCriterionScoreExampleDialog`, `ConfirmationModal` xóa tiêu chí (`deleteCriterion`).
  - Mọi thao tác thêm/sửa/xóa/dùng lại đều invalidate `scoringQueryKeys.criteria(versionId)` và `scoringQueryKeys.versions(ruleSetId)`.

- [ ] **Step 3: Cài đặt `wizard-form-step.tsx` (~220 dòng)**

- Căn `max-w-[1360px] mx-auto`:
  - Header gọn: tiêu đề `Mẫu đơn đi kèm`, mô tả ngắn, nút `Lấy phôi từ Thư viện mẫu` mở `TemplateFormImportModal`.
  - Nếu `templateKind === 'PROMOTION' || templateKind === 'COMPLETION'`: hiển thị dải thông báo xanh dịu *"Mẫu đơn là tùy chọn cho loại đánh giá này..."* kèm nút `Kích hoạt ngay` gọi `onRequestActivate()`.
  - Hiển thị `FormTemplateSyncBanner` nếu `formSync.severity !== 'ok'`.
  - Render `<ApplicationFormCanvas key={...} host={host} />` với `onBlocksChange={onBlocksChange}` và `onSave` gọi `onSaveBlocksNow(cleanedBlocks)`.

- [ ] **Step 4: Cài đặt `rule-set-create-wizard.tsx` (~230 dòng)**

- Khung `<DriveSheetMain scrollClassName="pb-28">`:
  - **Silent Top Bar:** Trái = `BackButton` + nhãn `Tiêu chí đánh giá` (bấm gọi `handleExitPreservingDraft`); Phải = chấm trạng thái (`Đang lưu...`, `Đã lưu lúc HH:mm`, `Đã lưu tạm trên trình duyệt`, `Chưa lưu — thử lại`) + nút `Xóa nháp` (hiện khi `hasAnyDraftToDiscard`).
  - Error alert gọn nếu có lỗi thao tác.
  - Render Bước 1 (`max-w-[860px] mx-auto` với `<RuleSetSetupFields ... />`), Bước 2 (`WizardCriteriaStep`), hoặc Bước 3 (`WizardFormStep`).
  - Hiển thị `<WizardFloatingDock ... />` khi `!wizard.isSubViewOpen`.
  - Hai `ConfirmationModal`: xác nhận `Xóa nháp` (`variant="danger"`) và nhắc nhẹ tiêu chí chưa gắn lên đơn trước khi kích hoạt (`variant="warning"`).

---

### Task 6: Nối Định tuyến vào `ScoringCriteriaCreateView`, `ScoringCriteriaManagerList` & `ScoringCriteriaView`

**Files:**
- Modify: `frontend/src/features/scoring/components/scoring-criteria/views/scoring-criteria-subviews.tsx`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/views/scoring-criteria-view.tsx`

**Interfaces:**
- Consumes: `RuleSetCreateWizard` (`../setup/wizard/rule-set-create-wizard`), `buildWizardUrl`, `parseWizardStepParam`, `shouldResumeInCreateWizard` (`../setup/wizard/wizard-routing`), `WizardStep`.
- Produces: Nối trọn vẹn luồng `?action=create` và tự động mở lại Wizard cho bản nháp `v1 DRAFT` từ danh sách và link trực tiếp.

- [ ] **Step 1: Cập nhật `ScoringCriteriaCreateView` trong `scoring-criteria-subviews.tsx`**

Bổ sung các props tùy chọn (`initialRuleSetId?: string`, `initialVersionId?: string`, `initialStep?: WizardStep`, `onActivated?: (ruleSetId: string, versionId: string) => void`) và thay thế phần render `<RuleSetSetup layout="sheet" ... />` bằng `<RuleSetCreateWizard ... />`. Giữ nguyên import sạch (`RuleSetSetup` vẫn dùng ở `EvaluationCriteriaManageView` bên `scoring-criteria-view.tsx`).

- [ ] **Step 2: Cập nhật `scoring-criteria-view.tsx`**

1. Trong `ScoringCriteriaView`:
   - Đọc thêm `stepParam = parseWizardStepParam(searchParams.get('step'))`.
   - Mở rộng state `route` nhánh `create` với `ruleSetId?: string`, `versionId?: string`, `step?: WizardStep`.
   - Khi `actionParam === 'create'`, truyền `ruleSetIdParam`, `versionIdParam`, `stepParam` vào `route`; đồng bộ cả `useEffect` theo `searchParams`.
   - Trong `<ScoringCriteriaCreateView ... />`: truyền `initialRuleSetId`, `initialVersionId`, `initialStep`, xử lý `onCancel` xóa sạch query tạo mới và về `{ mode: 'list' }`, xử lý `onActivated(ruleSetId, versionId)` (hoặc `onCreated`) invalidate `scoringQueryKeys.ruleSetsRoot()` rồi `router.replace(...)` sang `{ mode: 'manage', ruleSetId, versionId }`.
   - Trong `<ScoringCriteriaManagerList onManage={(ruleSetId, versionId) => ...} />`: kiểm tra bản ghi trong cache danh sách bằng `shouldResumeInCreateWizard({ ruleSet })`; nếu đúng là `v1 DRAFT` có quyền sửa thì `router.replace(buildWizardUrl({ ruleSetId, versionId }))` và `setRoute({ mode: 'create', ruleSetId, versionId })`; ngược lại vào `manage` như cũ.
2. Trong `EvaluationCriteriaManageView`:
   - Thêm prop tùy chọn `onResumeDraftWizard?: (ruleSetId: string, versionId: string) => void`.
   - Khi đã tải xong `selectedRuleSet` và `versions` (`!versionsQuery.isPending`), nếu `shouldResumeInCreateWizard({ isSystemTemplate, isManageable, versions })` là `true` (và chưa bấm quay ra / chưa đang ở designer/form), gọi `onResumeDraftWizard?.(selectedRuleSet.id, versions[0].id)` để xử lý các link vào thẳng `?action=manage&ruleSetId=...`.
   - Kiểm tra lưu lại toàn bộ nhánh thay đổi chưa commit sẵn có trên `scoring-criteria-view.tsx`.

- [ ] **Step 3: Kiểm tra số dòng các file đã tạo/sửa**

Run: kiểm tra line count toàn bộ file mới/sửa đảm bảo tất cả các file tạo mới và file nằm dưới 500 dòng giữ nguyên mốc `< 500` dòng (cùng với kiểm tra `git status -sb`).

---

## Kiểm chứng Tổng thể (chỉ chạy khi người dùng yêu cầu / cho phép)

1. Backend Jest tests: `pnpm --filter backend test -- src/scoring/services/scoring-rule-sets-write.spec.ts`
2. Frontend Vitest tests: `pnpm --filter frontend exec vitest run src/features/scoring`
3. Frontend typecheck & lint: `pnpm --filter frontend run typecheck` và `pnpm --filter frontend run lint`
4. Backend typecheck: `pnpm --filter backend run typecheck`
