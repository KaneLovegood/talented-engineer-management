# Preview Scoring Before Evidence Review Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tính điểm dự kiến ngay từ dữ liệu sinh viên đã nộp, bất kể minh chứng đang `PENDING`, `REJECTED` hay `NEEDS_SUPPLEMENT`, trong khi điểm chính thức chỉ công nhận minh chứng `APPROVED`.

**Architecture:** Giữ `criterion-scoring.ts` là scoring engine (bộ máy tính điểm) thuần túy, không biết trạng thái review. `AchievementsService` chịu trách nhiệm chọn tập minh chứng theo hai mode (chế độ): `PREVIEW` dùng mọi minh chứng đã nộp; `FINAL` chỉ dùng minh chứng `APPROVED`. `computedBreakdown` dùng PREVIEW và kèm trạng thái review của chính minh chứng đã tạo ra điểm; `scoreBreakdown`/`totalScore` lưu chính thức dùng FINAL.

**Tech Stack:** NestJS, TypeScript, Mongoose, Jest, Next.js/React, TanStack Query, Vitest.

**Spec:** Approved in-chat bounded design from 2026-09-11; no separate design-spec file was created for this bounded change.

## Global Constraints

- `PREVIEW` phải tính từ dữ liệu snapshot sinh viên đã nộp, không phụ thuộc `reviewStatus`.
- `PENDING`, `REJECTED`, `NEEDS_SUPPLEMENT`, `APPROVED` đều được phép tham gia PREVIEW.
- `FINAL` chỉ được phép dùng `APPROVED`.
- `REJECTED` và `NEEDS_SUPPLEMENT` vẫn giữ điểm dự kiến; chỉ trạng thái hợp lệ của minh chứng thay đổi.
- Không đưa logic `reviewStatus` vào `backend/src/scoring/criterion-scoring.ts`; scoring engine chỉ nhận dữ liệu và tính điểm.
- Không persist (lưu) metadata chỉ dành cho preview vào `scoreBreakdown` chính thức.
- Không migration database nếu không phát hiện schema bắt buộc trong quá trình thực hiện.
- Không refactor ngoài phạm vi scoring/review flow.
- Manual override (điểm nhập tay) không được cộng trùng với auto score của cùng `criterionCode` khi lưu FINAL.

---

### Task 1: Khóa hành vi mới bằng backend regression tests

**Files:**
- Modify: `backend/src/achievements/achievements.service.spec.ts`
- Reference only: `backend/src/scoring/criterion-scoring.ts`

**Interfaces:**
- Consumes: existing `AchievementsService`, `applicationAchievementModel`, `criterionModel`, `scoreCriterion()`.
- Produces: failing tests định nghĩa rõ semantics (ngữ nghĩa) của `PREVIEW` và `FINAL` trước khi sửa production code.

- [ ] **Step 1: Thêm test PREVIEW cho toàn bộ review status**

Thêm table-driven test (test chạy cùng một logic với nhiều dữ liệu đầu vào) cho bốn trạng thái:

```ts
it.each(['PENDING', 'REJECTED', 'NEEDS_SUPPLEMENT', 'APPROVED'] as const)(
  'includes %s evidence in preview scoring',
  async (reviewStatus) => {
    const criterion = {
      _id: 'criterion-gpa',
      code: 'GPA',
      name: 'GPA',
      fallbackScore: 0,
      inputSchema: [{ key: 'GPA', label: 'GPA', type: 'number' }],
      maxScore: 10,
      weight: 1,
      scoring: {
        groups: [
          {
            id: 'gpa',
            method: 'LINEAR',
            fieldKey: 'GPA',
            linear: {
              threshold: 3,
              baseScore: 1,
              unitSize: 0.1,
              pointsPerUnit: 1,
              cap: 10,
            },
          },
        ],
      },
    };
    const evidence = {
      criterionCode: 'GPA',
      sourceAchievementId: 'achievement-gpa',
      reviewStatus,
      achievementSnapshot: { attributes: { GPA: 3.2 } },
    };

    (service as any).criterionModel = {
      find: jest.fn().mockReturnValue({
        lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([criterion]) }),
      }),
    };
    (service as any).applicationAchievementModel = {
      find: jest.fn().mockReturnValue({
        lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([evidence]) }),
      }),
    };

    const result = await (service as any).calculateCriterionScores(
      'application-1',
      'version-1',
      'PREVIEW',
    );

    expect((service as any).applicationAchievementModel.find).toHaveBeenCalledWith({
      applicationId: 'application-1',
    });
    expect(result[0]).toMatchObject({
      criterionCode: 'GPA',
      score: 3,
      sourceAchievementId: 'achievement-gpa',
      evidenceReviewStatus: reviewStatus,
    });
  },
);
```

`GPA = 3.2` với rule trên phải cho `1 + 2 * 1 = 3`, giúp test chứng minh scoring engine thực sự nhận dữ liệu thay vì fallback `0`.

- [ ] **Step 2: Thêm test FINAL chỉ query APPROVED**

```ts
it('uses only APPROVED evidence in final scoring', async () => {
  const criterion = {
    _id: 'criterion-gpa',
    code: 'GPA',
    name: 'GPA',
    fallbackScore: 0,
    inputSchema: [{ key: 'GPA', label: 'GPA', type: 'number' }],
    maxScore: 10,
    weight: 1,
    scoring: {
      groups: [
        {
          id: 'gpa',
          method: 'LINEAR',
          fieldKey: 'GPA',
          linear: { threshold: 3, baseScore: 1, unitSize: 0.1, pointsPerUnit: 1, cap: 10 },
        },
      ],
    },
  };

  (service as any).criterionModel = {
    find: jest.fn().mockReturnValue({
      lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([criterion]) }),
    }),
  };
  const achievementFind = jest.fn().mockReturnValue({
    lean: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue([]) }),
  });
  (service as any).applicationAchievementModel = { find: achievementFind };

  const result = await (service as any).calculateCriterionScores(
    'application-1',
    'version-1',
    'FINAL',
  );

  expect(achievementFind).toHaveBeenCalledWith({
    applicationId: 'application-1',
    reviewStatus: 'APPROVED',
  });
  expect(result[0]).toMatchObject({ criterionCode: 'GPA', score: 0 });
  expect(result[0]).not.toHaveProperty('evidenceReviewStatus');
});
```

- [ ] **Step 3: Chạy hai test mới và xác nhận chúng FAIL trước khi sửa implementation**

Run:

```bash
pnpm --dir backend exec jest src/achievements/achievements.service.spec.ts --runInBand
```

Expected: FAIL vì `calculateCriterionScores()` hiện chưa nhận mode và PREVIEW vẫn lọc `reviewStatus: 'APPROVED'`.

- [ ] **Step 4: Commit test-only checkpoint nếu workflow cho phép commit failing test**

```bash
git add backend/src/achievements/achievements.service.spec.ts
git commit -m "test: define preview and final application scoring semantics"
```

Nếu repository policy không cho commit failing tests, giữ thay đổi local và commit cùng Task 2.

---

### Task 2: Tách PREVIEW và FINAL trong `AchievementsService`

**Files:**
- Modify: `backend/src/achievements/achievements.service.ts:2915`
- Modify: `backend/src/achievements/achievements.service.ts:3120-3190`
- Test: `backend/src/achievements/achievements.service.spec.ts`

**Interfaces:**
- Consumes: `scoreCriterion(criterion, achievements)` từ `backend/src/scoring/criterion-scoring.ts`.
- Produces: `calculateCriterionScores(applicationId: string, versionId: string, mode: CriterionScoreMode)` với `CriterionScoreMode = 'PREVIEW' | 'FINAL'`.
- PREVIEW rows có thêm `evidenceReviewStatus` của đúng `sourceAchievementId` được scoring engine chọn; FINAL rows không có field preview-only này.

- [ ] **Step 1: Thêm mode type gần implementation của service**

```ts
type CriterionScoreMode = 'PREVIEW' | 'FINAL';
```

Không thêm mode vào scoring engine; đây là concern (trách nhiệm) của application service.

- [ ] **Step 2: Sửa signature của `calculateCriterionScores()`**

Đổi từ:

```ts
private async calculateCriterionScores(applicationId: string, versionId: string): Promise<any[]>
```

thành:

```ts
private async calculateCriterionScores(
  applicationId: string,
  versionId: string,
  mode: CriterionScoreMode,
): Promise<any[]> {
```

Không đặt default mode để mọi call site buộc phải nói rõ đang cần PREVIEW hay FINAL.

- [ ] **Step 3: Chọn query theo mode**

Thay query cứng hiện tại:

```ts
.find({ applicationId, reviewStatus: 'APPROVED' })
```

bằng:

```ts
const achievementFilter =
  mode === 'FINAL'
    ? { applicationId, reviewStatus: 'APPROVED' as const }
    : { applicationId };

const achievements = await this.applicationAchievementModel
  .find(achievementFilter)
  .lean()
  .exec();
```

PREVIEW tuyệt đối không lọc `PENDING`, `REJECTED`, `NEEDS_SUPPLEMENT`.

- [ ] **Step 4: Gắn review status của evidence thực sự tạo ra preview score**

Trong `criteria.map(...)`, giữ `scoreCriterion()` là nguồn tính điểm duy nhất:

```ts
return criteria.map((criterion) => {
  const matches = achievements.filter(
    (achievement) => achievement.criterionCode === criterion.code,
  );
  const scored = scoreCriterion(criterion as any, matches as any);

  if (mode === 'FINAL') {
    return scored;
  }

  const selectedEvidence = scored.sourceAchievementId
    ? matches.find(
        (achievement) => achievement.sourceAchievementId === scored.sourceAchievementId,
      )
    : undefined;

  return {
    ...scored,
    evidenceReviewStatus: selectedEvidence?.reviewStatus ?? null,
  };
});
```

Điều này quan trọng khi một criterion cho phép nhiều minh chứng: UI phải biết trạng thái của **minh chứng được chọn để tạo ra preview score**, không phải minh chứng đầu tiên trong mảng.

- [ ] **Step 5: Chạy test Task 1**

```bash
pnpm --dir backend exec jest src/achievements/achievements.service.spec.ts --runInBand
```

Expected: hai test mode mới PASS.

- [ ] **Step 6: Chạy scoring-engine tests để chứng minh không làm thay đổi công thức**

```bash
pnpm --dir backend exec jest src/scoring/criterion-scoring.spec.ts --runInBand
```

Expected: PASS toàn bộ; không sửa `criterion-scoring.ts` nếu các test này đang xanh.

- [ ] **Step 7: Commit backend mode split**

```bash
git add backend/src/achievements/achievements.service.ts backend/src/achievements/achievements.service.spec.ts
git commit -m "fix: separate preview and final application scoring"
```

---

### Task 3: Wire PREVIEW cho màn hình review và FINAL cho điểm lưu chính thức

**Files:**
- Modify: `backend/src/achievements/achievements.service.ts:2915`
- Modify: `backend/src/achievements/achievements.service.ts:3128-3150`
- Test: `backend/src/achievements/achievements.service.spec.ts`

**Interfaces:**
- Consumes: `calculateCriterionScores(..., 'PREVIEW' | 'FINAL')` từ Task 2.
- Produces: `getApplicationDetails()` trả `computedBreakdown` dự kiến; `updateApplicationStatus()` persist breakdown chính thức.

- [ ] **Step 1: Thêm failing test xác nhận `getApplicationDetails()` dùng PREVIEW**

Dùng spy vào private method để test wiring, không test lại scoring engine:

```ts
it('uses PREVIEW scoring for reviewer application details', async () => {
  const scoringSpy = jest
    .spyOn(service as any, 'calculateCriterionScores')
    .mockResolvedValue([]);

  // Reuse the existing getApplicationDetails mocks in this spec:
  // application exists, non-DRAFT, reviewer has scope, cycle has scoringRuleSetVersionId.

  await service.getApplicationDetails(systemAdmin, 'application-1');

  expect(scoringSpy).toHaveBeenCalledWith('application-1', 'version-1', 'PREVIEW');
});
```

Khi bổ sung test, dùng đúng model mocks đã có ở `achievements.service.spec.ts` thay vì tạo duplicate test harness.

- [ ] **Step 2: Thêm failing test xác nhận `updateApplicationStatus()` dùng FINAL**

```ts
it('uses FINAL scoring when persisting an application decision', async () => {
  const scoringSpy = jest
    .spyOn(service as any, 'calculateCriterionScores')
    .mockResolvedValue([]);

  // Reuse existing UNDER_REVIEW application/cycle setup.
  // Use REJECTED to avoid mandatory-criterion approval validation obscuring this test.

  await service.updateApplicationStatus(systemAdmin, 'application-1', {
    status: 'REJECTED',
  });

  expect(scoringSpy).toHaveBeenCalledWith('application-1', 'version-1', 'FINAL');
});
```

- [ ] **Step 3: Chạy tests và xác nhận FAIL do call sites hiện chưa truyền mode**

```bash
pnpm --dir backend exec jest src/achievements/achievements.service.spec.ts --runInBand
```

Expected: FAIL ở hai expectation mới.

- [ ] **Step 4: Wire `getApplicationDetails()` sang PREVIEW**

Đổi:

```ts
computedBreakdown: cycle?.scoringRuleSetVersionId
  ? await this.calculateCriterionScores(id, cycle.scoringRuleSetVersionId)
  : [],
```

thành:

```ts
computedBreakdown: cycle?.scoringRuleSetVersionId
  ? await this.calculateCriterionScores(id, cycle.scoringRuleSetVersionId, 'PREVIEW')
  : [],
```

Kết quả: ngay cả khi cycle còn `OPEN` và evidence vẫn `PENDING`, reviewer detail vẫn có điểm dự kiến.

- [ ] **Step 5: Wire `updateApplicationStatus()` sang FINAL**

Đổi:

```ts
const calculatedScores = cycle.scoringRuleSetVersionId
  ? await this.calculateCriterionScores(id, cycle.scoringRuleSetVersionId)
  : [];
```

thành:

```ts
const calculatedScores = cycle.scoringRuleSetVersionId
  ? await this.calculateCriterionScores(id, cycle.scoringRuleSetVersionId, 'FINAL')
  : [];
```

- [ ] **Step 6: Ngăn manual score bị double-count với auto score cùng criterion**

Thay merge hiện tại bằng:

```ts
const manualScores = (dto.scoreBreakdown ?? []).filter(
  (item) => item.isAutoScored === false,
);
const manualCriterionCodes = new Set(manualScores.map((item) => item.criterionCode));
const finalAutoScores = calculatedScores.filter(
  (item) => !manualCriterionCodes.has(item.criterionCode),
);
const scoreBreakdown = [...manualScores, ...finalAutoScores];
```

Sau đó giữ calculation của `app.totalScore` dựa trên chính `scoreBreakdown` này.

- [ ] **Step 7: Thêm regression test cho manual override không cộng trùng**

Mock FINAL score:

```ts
jest.spyOn(service as any, 'calculateCriterionScores').mockResolvedValue([
  {
    criterionCode: 'GPA',
    criterionName: 'GPA',
    score: 4,
    isAutoScored: true,
  },
  {
    criterionCode: 'CONDUCT_SCORE',
    criterionName: 'Điểm rèn luyện',
    score: 2,
    isAutoScored: true,
  },
]);
```

Gửi manual override GPA = 3:

```ts
await service.updateApplicationStatus(systemAdmin, 'application-1', {
  status: 'REJECTED',
  scoreBreakdown: [
    {
      criterionCode: 'GPA',
      criterionName: 'GPA',
      score: 3,
      isAutoScored: false,
    },
  ],
});
```

Expect persisted breakdown có đúng GPA manual + Conduct auto, không có GPA auto, và total là `5`, không phải `9`.

- [ ] **Step 8: Chạy backend suite liên quan**

```bash
pnpm --dir backend exec jest src/achievements/achievements.service.spec.ts src/scoring/criterion-scoring.spec.ts --runInBand
```

Expected: PASS.

- [ ] **Step 9: Commit wiring + de-duplication**

```bash
git add backend/src/achievements/achievements.service.ts backend/src/achievements/achievements.service.spec.ts
git commit -m "fix: persist only validated final application scores"
```

---

### Task 4: Làm UI diễn đạt đúng “điểm dự kiến” và đúng evidence được scoring chọn

**Files:**
- Create: `frontend/src/features/scoring/utils/preview-evidence-status.ts`
- Create: `frontend/src/features/scoring/utils/preview-evidence-status.test.ts`
- Modify: `frontend/src/features/admission-cycles/components/admission-cycle-detail-view.tsx:470-520`
- Modify: `frontend/src/features/admission-cycles/components/admission-cycle-detail-view.tsx:1790-1830`
- Modify: `frontend/src/features/applications/components/applications-view.tsx:469-520`
- Modify: `frontend/src/features/applications/components/applications-view.tsx:1290-1330`

**Interfaces:**
- Consumes: `computedBreakdown[].evidenceReviewStatus` từ PREVIEW backend response.
- Produces: một shared helper biến review status thành copy (nội dung hiển thị) thống nhất ở cả hai reviewer screens.

- [ ] **Step 1: Viết failing unit tests cho status copy**

`frontend/src/features/scoring/utils/preview-evidence-status.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { previewEvidenceStatusCopy } from './preview-evidence-status';

describe('previewEvidenceStatusCopy', () => {
  it('keeps rejected evidence as a preview score but marks it invalid', () => {
    expect(previewEvidenceStatusCopy('REJECTED')).toBe(
      'Điểm dự kiến — minh chứng hiện không hợp lệ.',
    );
  });

  it('asks for new evidence without removing the preview score', () => {
    expect(previewEvidenceStatusCopy('NEEDS_SUPPLEMENT')).toBe(
      'Điểm dự kiến — cần bổ sung minh chứng để được công nhận.',
    );
  });

  it('shows pending verification', () => {
    expect(previewEvidenceStatusCopy('PENDING')).toBe(
      'Điểm dự kiến — đang chờ xác minh minh chứng.',
    );
  });

  it('shows approved evidence as verified', () => {
    expect(previewEvidenceStatusCopy('APPROVED')).toBe(
      'Điểm dự kiến — minh chứng đã được xác minh.',
    );
  });
});
```

- [ ] **Step 2: Chạy test và xác nhận FAIL vì helper chưa tồn tại**

```bash
pnpm --dir frontend exec vitest run src/features/scoring/utils/preview-evidence-status.test.ts
```

Expected: FAIL with module-not-found / export-not-found.

- [ ] **Step 3: Implement shared helper**

`frontend/src/features/scoring/utils/preview-evidence-status.ts`:

```ts
export type PreviewEvidenceReviewStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'NEEDS_SUPPLEMENT'
  | null
  | undefined;

export function previewEvidenceStatusCopy(status: PreviewEvidenceReviewStatus): string {
  switch (status) {
    case 'APPROVED':
      return 'Điểm dự kiến — minh chứng đã được xác minh.';
    case 'REJECTED':
      return 'Điểm dự kiến — minh chứng hiện không hợp lệ.';
    case 'NEEDS_SUPPLEMENT':
      return 'Điểm dự kiến — cần bổ sung minh chứng để được công nhận.';
    case 'PENDING':
    default:
      return 'Điểm dự kiến — đang chờ xác minh minh chứng.';
  }
}
```

- [ ] **Step 4: Chạy helper test**

```bash
pnpm --dir frontend exec vitest run src/features/scoring/utils/preview-evidence-status.test.ts
```

Expected: PASS.

- [ ] **Step 5: Sửa `scoringDetails` ở `admission-cycle-detail-view.tsx`**

Không dùng `detail.achievements?.find(a => a.criterionCode === crit.code)` để suy ra trạng thái của preview score nếu criterion có nhiều evidence.

Sau khi lấy `computedRow`, dùng metadata backend:

```ts
const evidenceReviewStatus = computedRow?.evidenceReviewStatus ?? null;
```

Giữ `autoScore` lấy từ `computedRow.score`; REJECTED/NEEDS_SUPPLEMENT không được ép về `0`.

Thêm vào item return:

```ts
evidenceReviewStatus,
```

- [ ] **Step 6: Sửa copy hiển thị ở admission-cycle reviewer**

Đổi label:

```tsx
Tự động tính ({item?.autoScore.toFixed(2)}đ)
```

thành:

```tsx
Tự động tính dự kiến ({item?.autoScore.toFixed(2)}đ)
```

Ở vùng scoring status của criterion, hiển thị:

```tsx
<p className="text-xs text-slate-500">
  {previewEvidenceStatusCopy(item?.evidenceReviewStatus)}
</p>
```

Không đổi badge review hiện có; helper chỉ giải thích ý nghĩa của điểm.

- [ ] **Step 7: Áp dụng cùng semantics cho `applications-view.tsx`**

Thực hiện cùng ba thay đổi:

```ts
const evidenceReviewStatus = computedRow?.evidenceReviewStatus ?? null;
```

```ts
return {
  // existing fields
  evidenceReviewStatus,
};
```

và đổi copy thành `Tự động tính dự kiến (...)`, kèm `previewEvidenceStatusCopy(...)`.

- [ ] **Step 8: Chạy frontend unit test và type/lint checks liên quan**

```bash
pnpm --dir frontend exec vitest run src/features/scoring/utils/preview-evidence-status.test.ts
pnpm --dir frontend exec tsc --noEmit
```

Expected: PASS.

Nếu project lint script đang là nguồn chuẩn của CI, chạy thêm:

```bash
pnpm --dir frontend lint
```

Expected: PASS hoặc chỉ còn warning đã tồn tại trước task; không introduce lỗi mới.

- [ ] **Step 9: Commit frontend semantics**

```bash
git add \
  frontend/src/features/scoring/utils/preview-evidence-status.ts \
  frontend/src/features/scoring/utils/preview-evidence-status.test.ts \
  frontend/src/features/admission-cycles/components/admission-cycle-detail-view.tsx \
  frontend/src/features/applications/components/applications-view.tsx
git commit -m "fix: show provisional scores independently from evidence review"
```

---

### Task 5: End-to-end regression verification

**Files:**
- No new production files expected.
- Modify tests only if verification exposes a missing regression case directly tied to this plan.

**Interfaces:**
- Consumes: completed backend PREVIEW/FINAL split and frontend preview status display.
- Produces: evidence that the new business rule works across OPEN → UNDER_REVIEW → final decision.

- [ ] **Step 1: Run all focused automated tests**

```bash
pnpm --dir backend exec jest src/achievements/achievements.service.spec.ts src/scoring/criterion-scoring.spec.ts --runInBand
pnpm --dir frontend exec vitest run src/features/scoring/utils/preview-evidence-status.test.ts
pnpm --dir frontend exec tsc --noEmit
```

Expected: all PASS.

- [ ] **Step 2: Verify OPEN-cycle preview behavior manually**

Create/use an application where:

```text
cycle.status = OPEN
application submitted
GPA / credit data present in achievementSnapshot.attributes
reviewStatus = PENDING
```

Expected:

```text
computedBreakdown.score > 0 when the configured rule matches
UI: "Tự động tính dự kiến (...đ)"
UI: "Điểm dự kiến — đang chờ xác minh minh chứng."
app.totalScore in DB is not treated as the official result merely because preview exists
```

- [ ] **Step 3: Verify PENDING → REJECTED**

Move cycle to `UNDER_REVIEW`, reject the evidence without changing its submitted snapshot.

Expected:

```text
preview score remains unchanged
computedBreakdown.evidenceReviewStatus = REJECTED
UI says minh chứng hiện không hợp lệ
FINAL calculation excludes that evidence
```

- [ ] **Step 4: Verify PENDING/REJECTED → NEEDS_SUPPLEMENT**

Expected:

```text
preview score from current submitted data remains visible
UI says cần bổ sung minh chứng để được công nhận
FINAL excludes that evidence
```

- [ ] **Step 5: Verify APPROVED**

Approve the evidence.

Expected:

```text
preview score remains the same if input data is unchanged
computedBreakdown.evidenceReviewStatus = APPROVED
FINAL includes the score
persisted scoreBreakdown contains the auto row
persisted totalScore equals the sum of final rows
```

- [ ] **Step 6: Verify multiple evidence for one criterion**

Use two evidence rows for the same `criterionCode`, with different calculated scores and different review statuses.

Expected:

```text
PREVIEW chooses the best score according to scoreCriterion()
evidenceReviewStatus belongs to the same sourceAchievementId that produced that best score
FINAL chooses the best score only among APPROVED evidence
```

- [ ] **Step 7: Verify manual override**

Set one criterion to manual score while another remains automatic.

Expected:

```text
manual criterion appears exactly once in persisted scoreBreakdown
auto row for the same criterionCode is omitted
other automatic criteria remain present
totalScore does not double-count the overridden criterion
```

- [ ] **Step 8: Review git diff before completion**

```bash
git status --short
git diff HEAD~3 -- backend/src/achievements backend/src/scoring frontend/src/features/admission-cycles frontend/src/features/applications frontend/src/features/scoring
```

Check explicitly:

```text
- no reviewStatus logic added to criterion-scoring.ts
- PREVIEW call is used only for computed/read-side scoring
- FINAL call is used for persisted decision scoring
- no accidental schema/migration changes
- no unrelated formatting churn
```

- [ ] **Step 9: Final commit only if verification required follow-up fixes**

```bash
git add \
  backend/src/achievements/achievements.service.ts \
  backend/src/achievements/achievements.service.spec.ts \
  frontend/src/features/scoring/utils/preview-evidence-status.ts \
  frontend/src/features/scoring/utils/preview-evidence-status.test.ts \
  frontend/src/features/admission-cycles/components/admission-cycle-detail-view.tsx \
  frontend/src/features/applications/components/applications-view.tsx
git commit -m "test: cover provisional application scoring flow"
```

## Success Criteria

1. Hồ sơ vừa nộp trong đợt `OPEN` có thể hiển thị điểm dự kiến từ dữ liệu sinh viên nhập dù evidence đang `PENDING`.
2. `REJECTED` không làm mất preview score; UI thể hiện rõ minh chứng không hợp lệ.
3. `NEEDS_SUPPLEMENT` không làm mất preview score; UI thể hiện rõ cần bổ sung minh chứng.
4. `APPROVED` cho phép cùng dữ liệu được đưa vào FINAL scoring.
5. `scoreBreakdown` và `totalScore` chính thức không chứa điểm từ `PENDING`, `REJECTED`, `NEEDS_SUPPLEMENT`.
6. Với nhiều evidence, review status hiển thị phải thuộc đúng evidence được scoring engine chọn làm preview source.
7. Manual override không bị cộng trùng với auto score cùng criterion.
8. Existing criterion scoring tests vẫn pass; không thay đổi công thức chấm điểm hiện tại.
