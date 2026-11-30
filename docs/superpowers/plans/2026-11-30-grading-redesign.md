# Redesign Grading Flow (List/Grid → Fullscreen Google Form) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign application grading into a clean, minimal-text 2-step in-tab flow (Overview with List/Card criteria switcher → Fullscreen Google Form grading view with `Đạt` / `Không đạt` + default resubmit toggle → `Duyệt xong` confirmation with optional student email notification), plus direct-to-form entry when opening from a criterion-filtered application list.

**Architecture:** Keep the existing `/dashboard/admission-cycles/[cycleId]/applications/[applicationId]` route and drive initial view mode from search params (`?criterion=<code>&from=filter`). Reuse `normalizeFormLayout`, `GoogleFormCard` tokens, `ViewModeSwitch`, `useDetailQueries`, and `useReviewActions`, while extending `PUT /reviewer/applications/:id/status` and `NotificationsService` with optional `sendEmail?: boolean`.

**Tech Stack:** Next.js App Router, React, TypeScript, Tailwind CSS v4, TanStack Query, NestJS, class-validator, Mongoose, Vitest, Jest.

**Spec:** [2026-11-30-grading-redesign-design.md](docs/superpowers/specs/2026-11-30-grading-redesign-design.md)

## Global Constraints

- **500-line ceiling:** Every `.ts`/`.tsx` code file MUST stay `<= 500` lines.
- **Validation alignment:** `backend/src/main.ts` uses `whitelist` + `forbidNonWhitelisted`; every client payload field MUST be declared with `class-validator` decorators in DTOs.
- **ESLint/Prettier rules:** Follow `simple-import-sort/imports`, `consistent-type-imports`, `interface` for object props, `curly: all`, and avoid nested ternaries.
- **No unrequested commits or post-code checks:** Per `.agents/PROJECT_MAP.md` rule 5 & `AGENTS.md`, do NOT `git commit` unless explicitly asked, and only run test/lint/build commands when requested by the user (verification commands are listed below for when execution is requested).

## Review Focus

- `?criterion=<invalid>` query param falls back safely to the overview criteria list rather than rendering a blank form.
- Selecting `Không đạt` defaults `Yêu cầu sinh viên nộp lại` to `checked` (`NEEDS_SUPPLEMENT`); unchecking displays `"Sinh viên sẽ không thể nộp lại minh chứng cho tiêu chí này"` and switches to `REJECTED`; empty reason disables confirmation.
- Switching between criteria resets `decisionMode` / `requireResubmit` to match the newly selected criterion's `reviewStatus` (`APPROVED`, `NEEDS_SUPPLEMENT`, `REJECTED`, or `PENDING`).
- Finishing when `reviewOutcome.decision === 'APPROVED'` still opens the `Duyệt xong` modal with the optional `Gửi kèm email thông báo cho sinh viên` checkbox and does not require a decision reason.
- Clicking an application in criterion-filtered mode navigates directly to `?criterion=<code >&from=filter`, while unfiltered mode lands on the overview list/card screen.

---

### Task 1: Backend optional `sendEmail` support on finishing review

**Files:**
- Modify: `backend/src/achievements/dto/update-application-decision.dto.ts`
- Modify: `backend/src/notifications/notifications.service.ts:361-495`
- Modify: `backend/src/achievements/services/review-decision.service.ts:70-85,288-322,419-458`
- Test: `backend/src/notifications/notifications.service.spec.ts`
- Test: `backend/src/achievements/achievements-decision-effects.spec.ts`

**Interfaces:**
- Produces: `UpdateApplicationDecisionDto.sendEmail?: boolean`; `NotificationsService.notifyApplicationApproved(applicationId, score, options?: { sendEmail?: boolean })`, `notifyApplicationNeedsSupplement(applicationId, items, options?: { sendEmail?: boolean })`, `notifyApplicationRejected(applicationId, reason?, options?: { sendEmail?: boolean })`.

- [ ] **Step 1: Add failing expectations in `notifications.service.spec.ts` and `achievements-decision-effects.spec.ts`**

Add tests asserting `createNotification` receives `channel: 'BOTH'` when `{ sendEmail: true }` is passed and keeps `channel: 'IN_APP'` when omitted or `{ sendEmail: false }`, and assert `ReviewDecisionService.updateApplicationStatus` forwards `{ sendEmail: true }` to `notifyApplicationApproved` / `notifyApplicationRejected` / `notifyApplicationNeedsSupplement`.

- [ ] **Step 2: Run the targeted backend specs to observe failure**

Run (from `backend/`): `npx jest src/notifications/notifications.service.spec.ts src/achievements/achievements-decision-effects.spec.ts`
Expected: FAIL because `sendEmail` option is not yet forwarded.

- [ ] **Step 3: Add `sendEmail?: boolean` to `UpdateApplicationDecisionDto` and wire through `ReviewDecisionService` and `NotificationsService`**

1. In `backend/src/achievements/dto/update-application-decision.dto.ts`, add `@IsOptional() @IsBoolean() sendEmail?: boolean;` to `UpdateApplicationDecisionDto`.
2. In `backend/src/notifications/notifications.service.ts`, add `options?: { sendEmail?: boolean }` to `notifyApplicationApproved`, `notifyApplicationNeedsSupplement`, and `notifyApplicationRejected`, setting `channel: options?.sendEmail ? 'BOTH' : 'IN_APP'`.
3. In `backend/src/achievements/services/review-decision.service.ts`, add `sendEmail?: boolean` to the `dto` type on `updateApplicationStatus` and pass `{ sendEmail: Boolean(dto.sendEmail) }` to `notifyApplicationApproved`, `sendSupplementNotificationInBackground`, and `notifyApplicationRejected`.

- [ ] **Step 4: Re-run targeted backend specs and verify pass**

Run (from `backend/`): `npx jest src/notifications/notifications.service.spec.ts src/achievements/achievements-decision-effects.spec.ts src/achievements/reviewer-applications.controller.spec.ts`
Expected: PASS.

---

### Task 2: Frontend API client & `useReviewActions` flow updates

**Files:**
- Modify: `frontend/src/features/achievements/api/reviewer-applications.api.ts:191-209`
- Modify: `frontend/src/features/admission-cycles/components/application-detail/hooks/use-review-actions.ts`

**Interfaces:**
- Consumes: Task 1 `PUT /reviewer/applications/:id/status` accepting `sendEmail?: boolean`.
- Produces: `useReviewActions` returning `sendEmail`, `setSendEmail`, `handleConfirmNotPass(requireResubmit: boolean)`, and `finishReviewMutation.mutate({ sendEmail })` plus `handleFinishClick` always opening `showFinishModal`.

- [ ] **Step 1: Update `updateReviewerApplicationStatus` in `frontend/src/features/achievements/api/reviewer-applications.api.ts`**

Add optional 7th parameter `options?: { sendEmail?: boolean }` and include `sendEmail: options?.sendEmail` in the `PUT /reviewer/applications/${id}/status` request body.

- [ ] **Step 2: Update `useReviewActions` in `use-review-actions.ts`**

1. Add `const [sendEmail, setSendEmail] = useState(true);`.
2. Update `finishReviewMutation` `mutationFn` signature to `(vars?: { sendEmail?: boolean })` and forward `{ sendEmail: vars?.sendEmail ?? sendEmail }` to `updateReviewerApplicationStatus`.
3. Update `handleFinishClick` so it ALWAYS calls `setShowFinishModal(true)` after `guardStaleRevision()` (removing the early direct mutation for `APPROVED`), ensuring reviewers always confirm and can toggle `sendEmail`.
4. Add `handleConfirmNotPass(requireResubmit: boolean): Promise<boolean>` returning `true` when saved successfully (`requireResubmit ? 'NEEDS_SUPPLEMENT' : 'REJECTED'`), alongside returning `boolean` from `handleConfirmAccept` so Screen 2 knows when to advance cleanly to the next criterion on `"Lưu & Tiếp theo"`.

---

### Task 3: Direct-to-form link when filtering applications by criterion

**Files:**
- Modify: `frontend/src/features/admission-cycles/components/cycle-applications/lib/cycle-application-item.ts`
- Test: `frontend/src/features/admission-cycles/components/cycle-applications/lib/cycle-applications-helpers.test.ts`

**Interfaces:**
- Consumes: `selectedCriterion?.code` and `isCriterionMode` passed into `deriveCycleApplicationState`.
- Produces: `detailHref` with `?criterion=<code>&from=filter` when `isCriterionMode && selectedCriterion?.code` is truthy.

- [ ] **Step 1: Write test for criterion-filtered `detailHref` generation**

In `frontend/src/features/admission-cycles/components/cycle-applications/lib/cycle-applications-helpers.test.ts`, add a unit test verifying `deriveCycleApplicationState` produces `/dashboard/admission-cycles/c1/applications/a1` when `isCriterionMode: false` and `/dashboard/admission-cycles/c1/applications/a1?criterion=GPA&from=filter` when `isCriterionMode: true` and `criterionCode: 'GPA'`.

- [ ] **Step 2: Run test to verify failure**

Run (from `frontend/`): `npx vitest run src/features/admission-cycles/components/cycle-applications/lib/cycle-applications-helpers.test.ts`
Expected: FAIL because `deriveCycleApplicationState` ignores `criterionCode`.

- [ ] **Step 3: Update `deriveCycleApplicationState` in `cycle-application-item.ts`**

Accept `criterionCode?: string | null`, compute base `/dashboard/admission-cycles/${cycleId}/applications/${app.id}`, and append `?criterion=${encodeURIComponent(criterionCode)}&from=filter` when `isCriterionMode && criterionCode`. Pass `selectedCriterion?.code` from both `CycleApplicationCard` and `CycleApplicationRow`.

- [ ] **Step 4: Run test to verify pass**

Run (from `frontend/`): `npx vitest run src/features/admission-cycles/components/cycle-applications/lib/cycle-applications-helpers.test.ts`
Expected: PASS.

---

### Task 4: Màn 1 — Clean `DetailHero` & List/Card `CriteriaList`

**Files:**
- Modify: `frontend/src/features/admission-cycles/components/application-detail/ui/detail-hero.tsx`
- Modify: `frontend/src/features/admission-cycles/components/application-detail/ui/criteria-list.tsx`

**Interfaces:**
- Consumes: `ViewModeSwitch` & `usePersistentViewMode` from `@/components/ui/view-mode-switch`.
- Produces: Clean minimal `DetailHero` + full-width `CriteriaList` supporting List & Card (`grid`) view switching and single-click navigation into Màn 2.

- [ ] **Step 1: Simplify `DetailHero` in `detail-hero.tsx`**

Remove `"Tạm trừ ..."` and verbose helper subtitles. Keep:
- Student full name + single status pill + optional `"Nộp lại"` tag + cycle link
- Compact metadata chips (`MSSV` copyable, `Lớp`, `Khóa`, `Nộp lúc`)
- Clean 2-column summary strip (`Điểm đạt: X / Tối đa` and `Tiến độ: doneCount/submittedCount` progress bar with concise status).

- [ ] **Step 2: Redesign `CriteriaList` in `criteria-list.tsx` with `ViewModeSwitch` (`Danh sách ↔ Thẻ`)**

Use `usePersistentViewMode('kstn_view_mode_application_criteria', 'list')`:
- Header bar: `"Tiêu chí đã nộp (N)"` + `<ViewModeSwitch label="Chế độ xem tiêu chí" value={viewMode} onChange={setViewMode} />`.
- **List view:** Clean `bg-white` bordered list rows (`button` full width, zero duplicated description text) showing: Status dot + Criterion name + optional `"Bắt buộc"` pill | Score (`score / maxScore`) | Status pill (`Chờ duyệt` / `Đạt` / `Cần nộp lại` / `Không đạt`) + chevron `›`.
- **Grid view (`Thẻ`):** Responsive 1/2/3-column tonal cards (`bg-drive-card hover:bg-drive-card-hover rounded-2xl p-4`) with Criterion name + optional `"Bắt buộc"`, Status pill, bottom hairline with Score (`score / maxScore`) and `"Mở biểu mẫu ›"`.

---

### Task 5: Màn 2 — Fullscreen Google Form Viewer & 2-Button Grading (`Đạt` / `Không đạt`)

**Files:**
- Modify: `frontend/src/features/admission-cycles/components/application-detail/ui/criterion-submitted-answers.tsx`
- Modify: `frontend/src/features/admission-cycles/components/application-detail/ui/criterion-detail.tsx`
- Modify: `frontend/src/features/admission-cycles/components/application-detail/ui/decision-panel.tsx`
- Modify: `frontend/src/features/admission-cycles/components/application-detail/ui/detail-header.tsx`
- Test: `frontend/src/features/admission-cycles/components/application-detail/ui/decision-panel.test.ts`

**Interfaces:**
- Consumes: `GoogleFormCard` from `@/features/scoring/components/scoring-criteria/criterion/form-builder/builder/ui/google-form-primitives`; `handleConfirmAccept`, `handleConfirmNotPass`, `handleSaveManualScore`, `handleRestoreAutoScore` from `useReviewActions`.
- Produces: Read-only Google Form cards + simplified `DecisionPanel` (`Đạt` / `Không đạt`, `requireResubmit` checkbox default `true` with live warning when unchecked, collapsible `Sửa điểm`).

- [ ] **Step 1: Update failing tests in `decision-panel.test.ts`**

Update `decision-panel.test.ts` to test the simplified 2-choice UI:
- Displays `Đạt` and `Không đạt` (and does NOT render 3-way `Cần bổ sung` quick button)
- When `Không đạt` is active with `requireResubmit: true`: renders checked `Yêu cầu sinh viên nộp lại minh chứng`, hides `"Sinh viên sẽ không thể nộp lại"`, and disables confirm when `comment` is empty
- When `Không đạt` is active with `requireResubmit: false`: renders the warning `"Sinh viên sẽ không thể nộp lại minh chứng cho tiêu chí này"` and enables confirm once `comment` is non-empty.

- [ ] **Step 2: Run `decision-panel.test.ts` to verify failure**

Run (from `frontend/`): `npx vitest run src/features/admission-cycles/components/application-detail/ui/decision-panel.test.ts`
Expected: FAIL against old 3-button `DecisionPanel`.

- [ ] **Step 3: Add `google-form` variant in `criterion-submitted-answers.tsx` & update `criterion-detail.tsx`**

1. In `criterion-submitted-answers.tsx`, add `variant?: 'flat' | 'google-form'` (default `'google-form'` or configurable). In `'google-form'` mode, render each `SECTION`, `TEXT`, and `QUESTION` inside clean Google Form cards (`rounded-xl border border-slate-200/90 bg-white p-4 sm:px-6 sm:py-5`) with underline answers for text/number/date, visual radio/checkbox lists showing selected items, and quiet bounds text.
2. In `criterion-detail.tsx`, format the top criterion card with Google Form top accent cap (`h-2 bg-drive-blue`), criterion title, concise badges (`Bắt buộc`, status pill, `Nộp lại`), score summary (`currentActiveScore / displayMaxScore đ`) + quiet collapsible `"Sửa điểm"` trigger when editable (replacing verbose system score subtitle), followed by the Google Form question cards and an Evidence card at the bottom with `Xem` & `Tải` buttons.

- [ ] **Step 4: Refactor `DecisionPanel` (`decision-panel.tsx`) & update `DetailHeader` (`detail-header.tsx`)**

1. Rewrite `DecisionPanel` cleanly around 2 choices (`decisionMode: 'APPROVED' | 'NOT_PASS' | null`, initialized from `currentReviewStatus`):
   - `APPROVED`: compact optional `Ghi chú (không bắt buộc)` + `Lưu` & `Lưu & Tiếp theo`
   - `NOT_PASS`: checkbox `Yêu cầu sinh viên nộp lại minh chứng` (defaults `true` when picking `Không đạt` on `PENDING`; reflects `false` if already `REJECTED`), inline rose warning banner `"Sinh viên sẽ không thể nộp lại minh chứng cho tiêu chí này"` rendered whenever `!requireResubmit`, required `Lý do gửi sinh viên *` textarea, and `Lưu` / `Lưu & Tiếp theo` calling `onConfirmNotPass(requireResubmit)`.
2. Update `DetailHeader` primary CTA `"Xong"` -> `"Duyệt xong"`, and support Google Form stage mode (`viewStage: 'overview' | 'form'`, `fromCriterionFilter`, `onBackToOverview`, `onShowAllCriteria`, criterion step controls `< X/N >`).

- [ ] **Step 5: Run `decision-panel.test.ts` to verify pass**

Run (from `frontend/`): `npx vitest run src/features/admission-cycles/components/application-detail/ui/decision-panel.test.ts`
Expected: PASS.

---

### Task 6: Màn 3 (`DetailModals` Email Toggle) & `ApplicationDetailView` Integration

**Files:**
- Modify: `frontend/src/features/admission-cycles/components/application-detail/ui/detail-modals.tsx`
- Modify: `frontend/src/features/admission-cycles/components/application-detail-view.tsx`
- Test: `frontend/src/features/admission-cycles/components/application-detail/ui/detail-modals.test.ts`

**Interfaces:**
- Consumes: `sendEmail`, `setSendEmail`, `finishReviewMutation.mutate({ sendEmail })` from `useReviewActions`; `?criterion` and `?from` via `useSearchParams()`.
- Produces: Complete Màn 1 ↔ Màn 2 ↔ Màn 3 orchestration within file-size limits (`<= 500` lines each).

- [ ] **Step 1: Update `detail-modals.test.ts` to cover `APPROVED` confirmation and email checkbox**

Verify `DetailModals`:
- Renders `Xác nhận duyệt xong hồ sơ` and optional `Gửi kèm email thông báo cho sinh viên` checkbox for `APPROVED`, `NEEDS_SUPPLEMENT`, and `REJECTED`
- Allows confirming `APPROVED` without requiring a failure reason, while disabling `NEEDS_SUPPLEMENT` / `REJECTED` confirm when `reviewOutcomeReason` is empty.

- [ ] **Step 2: Run `detail-modals.test.ts` to verify failure**

Run (from `frontend/`): `npx vitest run src/features/admission-cycles/components/application-detail/ui/detail-modals.test.ts`
Expected: FAIL.

- [ ] **Step 3: Update `DetailModals` (`detail-modals.tsx`) and `ApplicationDetailView` (`application-detail-view.tsx`)**

1. In `DetailModals`: support all 3 `reviewDecision` values (`APPROVED`, `NEEDS_SUPPLEMENT`, `REJECTED`), show concise point/outcome summary + criterion reason tags for fail/resubmit, and render optional checkbox `Gửi kèm email thông báo cho sinh viên` controlled by `sendEmail` & `onSendEmailChange`. Note `confirmDisabled` only blocks when `reviewDecision !== 'APPROVED' && !reviewOutcomeReason?.trim()`.
2. In `ApplicationDetailView`:
   - Read `criterion` and `from` from `useSearchParams()`.
   - Track `viewStage: 'overview' | 'form'` (starts `'form'` only when `criterion` matches an item in `submittedCriteria`; otherwise `'overview'`).
   - Selecting an item in `'overview'` sets `selectedCode` and switches `viewStage` to `'form'` in the same tab; clicking `← Danh sách tiêu chí` returns to `'overview'` (unless `fromCriterionFilter`, where `← Quay lại danh sách hồ sơ` navigates back to `/dashboard/admission-cycles/${cycleId}/applications` and optional `"Xem tất cả tiêu chí"` switches to `'overview'`).
   - Verify all modified files are `<= 500` lines.

- [ ] **Step 4: Run frontend `detail-modals.test.ts`, `decision-panel.test.ts`, and `cycle-applications-helpers.test.ts`**

Run (from `frontend/`): `npx vitest run src/features/admission-cycles/components/application-detail/ui/detail-modals.test.ts src/features/admission-cycles/components/application-detail/ui/decision-panel.test.ts src/features/admission-cycles/components/cycle-applications/lib/cycle-applications-helpers.test.ts`
Expected: PASS.
