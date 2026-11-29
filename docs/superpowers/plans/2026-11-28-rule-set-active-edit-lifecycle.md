# Rule Set Active Edit & Snapshot Lifecycle Implementation Plan

> **For agentic workers:** REQUIRED: Follow the task dependency order below. If using subagent execution, dispatch strictly sequentially unless marked independent.

**Goal:** Enable draft creation & auto-activation, direct edit/delete of rule sets/versions unused by active cycles (while isolating `ENDED` cycles via immutable cycle snapshots), and a safe, transactional unlock-pause-reset-sync-reopen workflow when editing a published rule set version currently used by active cycles.

**Architecture:** Capture an immutable `scoringRuleSetSnapshot` on `EvaluationCycleEntity` upon cycle creation, update, and legacy `ENDED` backfill, routing all backend cycle/scoring/appraisal/application readers through a snapshot-first resolver. Decouple rule-set mutability & deletion (`isInUse` / `activeCycleCount`) from `ENDED` cycles, isolate the destructive active-cycle unlock/complete/reopen endpoints in dedicated `ScoringActiveEditController` & `ScoringActiveEditService` modules backed by MongoDB transactions, and surface dedicated warning/reopen modals and pause banners in the Scoring and Admission Cycles UIs.

**Tech Stack:** NestJS 11, Mongoose, MongoDB replica-set transactions, `class-validator` (`ValidationPipe` with `whitelist` & `forbidNonWhitelisted`), Jest (backend); Next.js 16 App Router, React 19, TanStack Query v5, Axios, Vitest (frontend).

**Spec:** `docs/superpowers/specs/2026-11-28-rule-set-active-edit-lifecycle-design.md`

---

## Global Constraints

- Every code file (`.ts`, `.tsx`) MUST stay `<= 500` lines (`AGENTS.md`). Extract helpers, sub-services, hooks, and dialogs before adding code to files near the cap (`cycle-lifecycle.ts` 498 lines, `use-rule-set-detail.ts` 499 lines, `use-scoring-manager-list.ts` 473 lines, `scoring.controller.ts` 468 lines, `scoring.service.ts` 450 lines, `notifications.service.ts` 1596 lines).
- Do NOT commit changes unless the user explicitly asks.
- Preserve existing uncommitted changes in the working tree.
- Per `.agents/PROJECT_MAP.md`, do NOT run full test/lint/typecheck/build suites automatically unless requested by the user; verify targeted unit tests only when authorized during execution.
- Backend ESLint requires `curly: ['error', 'all']` and sorted imports; every request body DTO must use `class-validator` decorators because global `ValidationPipe` enforces `whitelist: true` and `forbidNonWhitelisted: true`.

## Review Focus

1. **Snapshot Preservation for `ENDED` Cycles (`Task 2`, `Task 3`):** Editing or deleting a rule set/version that only ran on `ENDED` cycles must never break historical criteria display, score breakdown recomputation, appraisal tables, or student application views. Verify snapshot-first resolution across all 13 backend call sites and legacy `ENDED` cycle backfill inside mutation/deletion transactions (`scoring-snapshot-backfill.spec.ts`, `review-scoring` tests).
2. **Atomic Active-Edit Unlock & Safe Achievement Cleanup (`Task 4`):** Unlocking must run in one MongoDB transaction: hard-blocker check (`APPROVED_BY_RECTOR`, `publishedAt != null`, `CLASS_ASSIGNED`, `outcomeStatus != null`, `program_enrollments`, `canManageProgram`), pause cycles, delete `applications` + `application_submissions` + `application_status_transitions`, reset `proposal`, preserve warehouse items (`inWarehouse: true`) while deleting isolated (`inWarehouse: false && declarationCycleId === cycleId`) declarations NOT referenced by other cycles, update rule set/version flags, and record audit logs — rolling back completely if any step throws (`scoring-active-edit.spec.ts`).
3. **Concurrency, Authorization & Race Conditions (`Task 4`, `Task 5`):** Both `unlock-active-edit` and `complete-active-edit` must re-read fresh DB documents inside the transaction and verify `canManageProgram` across all affected cycles, expected optimistic state (`editingForActiveCycles`, `status`, `pausedForRuleSetEditVersionId`, optional `expectedUpdatedAt`), returning `409 Conflict` / `403 Forbidden` with deterministic error codes on concurrent modifications.
4. **Pause Resume Lock & Mandatory Roster Re-Seeding (`Task 4`, `Task 5`, `Task 8`):** Cycles with `pausedForRuleSetEditVersionId != null` must block manual `intakePaused: false` resume and `DRAFT -> IN_PROGRESS` transitions (`CYCLE_PAUSED_FOR_RULE_SET_EDIT`) in backend + frontend list/menu/detail selectors; `complete-active-edit` must re-seed empty `DRAFT` roster applications from `rosterEnrollmentIds` for `PROMOTION`/`COMPLETION` `IN_PROGRESS` cycles without duplicating logic (`cycle-roster-seeding.util.ts`).
5. **Strict File-Size & Permission Discipline (`Task 3`, `Task 4`, `Task 7`, `Task 8`):** Do not bloat `use-rule-set-detail.ts`, `scoring.controller.ts`, `cycle-lifecycle.ts`, or `notifications.service.ts`; send `CYCLE_RESET_FOR_RULE_SET_EDIT` notifications using `NotificationsService.createNotification` + `NotificationTemplates` after transaction commit.

---

### Task 1: Schema Extensions, Notification Template & Active-Usage Semantics

**Files:**
- Modify: `backend/src/achievements/schemas/program-cycle.schema.ts`
- Modify: `backend/src/scoring/schemas/scoring-set-version.schema.ts`
- Modify: `backend/src/notifications/notification.schema.ts`
- Modify: `backend/src/notifications/lib/notification-templates.ts`
- Modify: `backend/src/cycles/services/cycle-mapper.ts`
- Modify: `backend/src/scoring/scoring.types.ts`
- Modify: `backend/src/scoring/services/scoring-mappers.ts`
- Modify: `backend/src/scoring/services/scoring-version-usage.ts`
- Test: `backend/src/scoring/scoring-version-usage.spec.ts`

**Interfaces:**
- Produces: `CycleScoringRuleSetSnapshot` interface + `scoringRuleSetSnapshot` and `pausedForRuleSetEditVersionId` props on `EvaluationCycleEntity`; `editingForActiveCycles` on `ScoringRuleSetVersionEntity`; `'CYCLE_RESET_FOR_RULE_SET_EDIT'` notification type & template; updated `RuleSetVersionUsage` (`activeCycleCount`, `endedCycleCount`, `pausedForEditCycleCount`, `isInUse: activeCycleCount > 0`) & `RuleSetVersionResponse` (`editingForActiveCycles`).

- [ ] **Step 1: Extend cycle & version Mongoose schemas**
  - In `backend/src/achievements/schemas/program-cycle.schema.ts`:
    - Export `CycleScoringRuleSetSnapshot`:
      ```ts
      export interface CycleScoringRuleSetSnapshot {
        versionId: string;
        versionNumber: number;
        scoringRuleSetId: string;
        ruleSetName: string;
        entryCohortCode: string | null;
        scoringPolicy: 'LEGACY' | 'SUBMITTED_ONLY';
        criteria: Record<string, unknown>[];
        applicationFormTemplate: Record<string, unknown> | null;
        capturedAt: Date;
      }
      ```
    - Add `@Prop({ default: null, type: Object }) scoringRuleSetSnapshot!: CycleScoringRuleSetSnapshot | null;`
    - Add `@Prop({ default: null, index: true, type: String }) pausedForRuleSetEditVersionId!: string | null;`
  - In `backend/src/cycles/services/cycle-mapper.ts`: map `pausedForRuleSetEditVersionId: cycle.pausedForRuleSetEditVersionId ?? null`.
  - In `backend/src/scoring/schemas/scoring-set-version.schema.ts`:
    - Add `@Prop({ default: false, type: Boolean }) editingForActiveCycles!: boolean;`

- [ ] **Step 2: Add reset notification type & template (without growing `notifications.service.ts`)**
  - In `backend/src/notifications/notification.schema.ts`: append `'CYCLE_RESET_FOR_RULE_SET_EDIT'` to `NOTIFICATION_TYPES`.
  - In `backend/src/notifications/lib/notification-templates.ts`: add `cycleResetForRuleSetEdit(cycleName: string, ruleSetName: string): NotificationContent` explaining in Vietnamese that the cycle's scoring criteria were unlocked for updates and previously submitted applications were reset so the student should re-submit when the cycle reopens.

- [ ] **Step 3: Update scoring types, version mapper & active-cycle usage logic**
  - In `backend/src/scoring/scoring.types.ts`:
    - Extend `RuleSetVersionUsage` with `activeCycleCount: number; endedCycleCount: number; pausedForEditCycleCount: number;` (keep `evaluationCycleCount`, `applicationCount`, `externalRuleSourceReferenceCount`, `isInUse`).
    - Add `editingForActiveCycles: boolean;` to `RuleSetVersionResponse`.
    - Add active-edit contract interfaces (`ActiveEditHardBlockerCode`, `ActiveEditBlockerReason`, `ActiveEditCycleImpact`, `ActiveEditImpactResponse`, `UnlockActiveEditResponse`, `PausedCycleReopenCandidate`, `CompleteActiveEditResponse`, `ReopenPausedCyclesResponse`).
  - In `backend/src/scoring/services/scoring-mappers.ts`: add `editingForActiveCycles: version.editingForActiveCycles === true` in `mapVersion`.
  - In `backend/src/scoring/services/scoring-version-usage.ts`:
    - Query non-deleted `program_cycles` matching `{ scoringRuleSetVersionId: { $in: versionIds }, deletedAt: null }`, selecting `{ _id: 1, scoringRuleSetVersionId: 1, scoringRuleSetVersionHistory: 1, status: 1, pausedForRuleSetEditVersionId: 1 }` alongside history matches.
    - Partition current cycles per version into active (`status !== 'ENDED'`) vs ended (`status === 'ENDED'`), and count `pausedForEditCycleCount` (`pausedForRuleSetEditVersionId === versionId`).
    - Count `applicationCount` ONLY for applications whose `evaluationCycleId` belongs to those active (`status !== 'ENDED'`) cycle IDs (so historical applications from `ENDED` cycles do not set `applicationCount > 0` or lock the rule set).
    - Set `evaluationCycleCount = activeCycleCount`, `isInUse = activeCycleCount > 0`.
    - Keep `collectUsageDetails` listing `ENDED` cycles accurately in `references` with `cycleStatus: 'ENDED'` so delete-blocked modals (when active cycles exist) and tooltips show full context without counting `ENDED` cycles as blockers.

- [ ] **Step 4: Write unit tests for `ScoringVersionUsage`**
  - Create `backend/src/scoring/scoring-version-usage.spec.ts` verifying:
    - Version linked only to `ENDED` cycles + their applications returns `activeCycleCount: 0`, `endedCycleCount: 1`, `applicationCount: 0`, `isInUse: false`.
    - Version linked to a `DRAFT` or `IN_PROGRESS` cycle returns `activeCycleCount: 1`, `isInUse: true`.
    - Version linked to paused cycles reports exact `pausedForEditCycleCount`.
  - Target test command: `cd backend && npx jest src/scoring/scoring-version-usage.spec.ts`

---

### Task 2: Cycle Snapshot Builder, Creation/Update Capture & Snapshot-First Read Paths

**Files:**
- Create: `backend/src/scoring/services/cycle-snapshot.util.ts`
- Create: `backend/src/scoring/cycle-snapshot.util.spec.ts`
- Modify: `backend/src/cycles/services/cycle-criteria-scope.ts`
- Modify: `backend/src/cycles/services/cycle-mutations.ts`
- Modify: `backend/src/cycles/services/cycle-lifecycle.ts` (keep `<= 500` lines)
- Modify: `backend/src/cycles/services/cycle-queries.ts`
- Modify: `backend/src/cycles/services/paper-intake.ts`
- Modify: `backend/src/achievements/services/application-lookup.service.ts`
- Modify: `backend/src/achievements/services/student-application-query.service.ts`
- Modify: `backend/src/achievements/services/application-view.service.ts`
- Modify: `backend/src/achievements/services/application-submit.service.ts`
- Modify: `backend/src/achievements/services/review-scoring.service.ts`
- Modify: `backend/src/achievements/services/review-score.service.ts`
- Modify: `backend/src/achievements/services/review-decision.service.ts`
- Modify: `backend/src/achievements/services/reviewer-applications.service.ts`
- Modify: `backend/src/achievements/services/reviewer-list-enrich.service.ts`
- Modify: `backend/src/achievements/services/criteria-appraisal.service.ts`
- Modify: `backend/src/achievements/services/reviewer-scope.service.ts`

**Interfaces:**
- Consumes: `CycleScoringRuleSetSnapshot` (Task 1).
- Produces: `buildCycleScoringSnapshot(ruleSet, version)`, `resolveCycleScoringContext(...)`, `backfillEndedCyclesSnapshotForVersions(...)` in `cycle-snapshot.util.ts`; updated `CycleCriteriaScope.assertSelectableCriteria(...)` returning `{ ruleSet, version }`.

- [ ] **Step 1: Implement `backend/src/scoring/services/cycle-snapshot.util.ts` (`<= 220` lines)**
  - `buildCycleScoringSnapshot(ruleSet, version)`: clones `version.criteria` into plain serializable objects (preserving Decimal128/number coercions cleanly via JSON/plain copy), sets `scoringPolicy: version.scoringPolicy ?? 'LEGACY'`, `applicationFormTemplate: version.applicationFormTemplate ?? ruleSet.applicationFormTemplate ?? null`, `ruleSetName`, `entryCohortCode`, `versionId`, `versionNumber`, `capturedAt: new Date()`.
  - `resolveCycleScoringContext(cycle, deps, options?: { session?: ClientSession; includeTemplate?: boolean })`:
    - If `cycle.scoringRuleSetSnapshot && Array.isArray(cycle.scoringRuleSetSnapshot.criteria)` returns snapshot values directly (`criteria`, `scoringPolicy`, `applicationFormTemplate`, `ruleSetId`, `ruleSetName`, `versionNumber`, `source: 'snapshot'`).
    - Otherwise falls back to querying `ruleSetVersionModel.findById(cycle.scoringRuleSetVersionId)` and optionally `ruleSetModel` (`source: 'live'`).
  - `backfillEndedCyclesSnapshotForVersions(versionIds, deps, session)`:
    - Finds all `program_cycles` (including soft-deleted ended cycles to guarantee full history preservation) with `{ scoringRuleSetVersionId: { $in: versionIds }, status: 'ENDED', $or: [{ scoringRuleSetSnapshot: null }, { scoringRuleSetSnapshot: { $exists: false } }] }` inside `session`.
    - Loads corresponding versions + rule sets once in maps, builds snapshot for each cycle, sets `scoringRuleSetSnapshot` (and backfills `applicationFormTemplate` if currently null and snapshot template exists) via `cycleModel.updateOne(..., { session })`.

- [ ] **Step 2: Capture snapshots on cycle create, update & open**
  - In `backend/src/cycles/services/cycle-criteria-scope.ts`:
    - Exclude `editingForActiveCycles: true` in `findSelectableCriteriaVersions`.
    - Change `assertSelectableCriteria(...)` return type from `Promise<void>` to `Promise<{ ruleSet: ScoringRuleSetDocument; version: ScoringRuleSetVersionDocument }>` and throw `ConflictException({ code: 'SCORING_VERSION_EDITING_FOR_ACTIVE_CYCLES', message: 'Bộ tiêu chí đang tạm khóa để chỉnh sửa cho các đợt đang chạy.' })` if `version.editingForActiveCycles === true`.
  - In `backend/src/cycles/services/cycle-mutations.ts`:
    - Store `scoringRuleSetSnapshot: buildCycleScoringSnapshot(ruleSet, version)` on `createCycle` and whenever `scoringRuleSetVersionId` changes in `updateCycle` (if `cycle.applicationFormTemplate` is omitted on update when version changes, sync or preserve study plan template cleanly).
  - In `backend/src/cycles/services/cycle-lifecycle.ts`:
    - On `DRAFT -> IN_PROGRESS`, if `!cycle.scoringRuleSetSnapshot`, capture snapshot via `resolveCycleScoringContext` + `buildCycleScoringSnapshot` in the transaction (rejecting if `version.editingForActiveCycles === true`).

- [ ] **Step 3: Migrate all 13 cycle/scoring readers to resolve from `scoringRuleSetSnapshot` first**
  - Update `cycle-queries.ts` (`getCycle`), `paper-intake.ts` (`assertPaperSelections`), `application-lookup.service.ts` (`getCycleCriteria`), `student-application-query.service.ts` (`getAdmissionCycle`), `application-view.service.ts` (`mapApplication`, `mapActiveCycle`), `application-submit.service.ts` (`submit` policy lookup), `review-scoring.service.ts` (`calculateCriterionScores`: accept optional `options.cycle` in addition to existing `options.criteria` & `options.policy`, resolving from `cycle.scoringRuleSetSnapshot` first without changing constructor DI), `review-score.service.ts`, `review-decision.service.ts` (resolve snapshot context and pass `criteria` + `policy` to `calculateCriterionScores`), `reviewer-applications.service.ts`, `reviewer-list-enrich.service.ts`, `criteria-appraisal.service.ts`, and `reviewer-scope.service.ts` (`buildVersionMap` checks `scoringRuleSetSnapshot.criteria` first before querying `ruleSetVersionModel`).
  - Ensure all callers gracefully handle null `version` when `scoringRuleSetSnapshot` is present (so deleted source versions never throw `'Bộ tiêu chí không còn tồn tại'`).

- [ ] **Step 4: Verify snapshot helper & historical isolation with unit tests**
  - Create `backend/src/scoring/cycle-snapshot.util.spec.ts` covering:
    - `resolveCycleScoringContext` returns snapshot data without calling `ruleSetVersionModel.findById` when `scoringRuleSetSnapshot` exists (even if version was deleted).
    - `resolveCycleScoringContext` falls back to live version when snapshot is null.
    - `backfillEndedCyclesSnapshotForVersions` populates missing snapshots on `ENDED` cycles while leaving active (`DRAFT`/`IN_PROGRESS`) cycles untouched.
  - Target test command: `cd backend && npx jest src/scoring/cycle-snapshot.util.spec.ts src/cycles/program-cycles.service.spec.ts`

---

### Task 3: Direct Edit & Direct Delete Without Deactivation (When `activeCycleCount === 0`)

**Files:**
- Modify: `backend/src/scoring/services/scoring-access-scope.ts`
- Modify: `backend/src/scoring/services/scoring-criteria-write.ts`
- Modify: `backend/src/scoring/services/scoring-rule-sets-write.ts`
- Modify: `backend/src/scoring/services/scoring-version-removal.ts`
- Modify: `backend/src/scoring/services/scoring-rule-sets-lifecycle.ts`
- Modify: `backend/src/scoring/scoring.service.ts` (check line count remains `<= 500`)
- Modify: `backend/src/scoring/services/scoring-composition.ts`
- Test: `backend/src/scoring/scoring-snapshot-backfill.spec.ts`

**Interfaces:**
- Consumes: `backfillEndedCyclesSnapshotForVersions` (Task 2), updated `usage.activeCycleCount` (Task 1).
- Produces: Direct edit & direct delete paths on `ScoringAccessScope`, `ScoringVersionRemoval`, and `ScoringRuleSetsLifecycle`.

- [ ] **Step 1: Inject `cycleModel` / `ruleSetModel` / `versionModel` dependencies needed for backfill into write & removal services**
  - Update `backend/src/scoring/services/scoring-composition.ts` so `ScoringCriteriaWrite`, `ScoringRuleSetsWrite`, `ScoringVersionRemoval`, and `ScoringRuleSetsLifecycle` have access to `cycleModel` (if not already injected) to run `backfillEndedCyclesSnapshotForVersions`.

- [ ] **Step 2: Unlock direct editing when `activeCycleCount === 0` or `editingForActiveCycles === true`**
  - In `backend/src/scoring/services/scoring-access-scope.ts`:
    - Update `requireEditableVersion(user, id)`:
      - Return `version` when `version.status === 'DRAFT'`.
      - Reject `ARCHIVED` as before.
      - For `PUBLISHED`: allow if `version.editingForActiveCycles === true` OR (`usage.activeCycleCount === 0` && `version.isActive !== false`).
      - When blocked (`usage.activeCycleCount > 0` and `!version.editingForActiveCycles`), throw `ConflictException` with `{ statusCode: 409, code: 'SCORING_RULE_SET_VERSION_EDIT_BLOCKED', blockers: usage, activeCycles: ... }` indicating active cycles use this version.
  - Before mutating criteria (`createCriterion`, `updateCriterion`, `patchCriterion`, `deleteCriterion`, `copyCriteria` in `scoring-criteria-write.ts`) or form template / rule-set metadata (`updateRuleSet`, `updateVersionFormTemplate`, `updateRuleSetFormTemplate` in `scoring-rule-sets-write.ts`), call `await backfillEndedCyclesSnapshotForVersions([versionId], ..., session)` inside the transaction whenever `version.status === 'PUBLISHED' && !version.editingForActiveCycles`.
  - When deleting or modifying criteria that other rule sets copied from, preserve/reuse `deleteCriteriaWithOwnershipTransfer` from `scoring-criterion-snapshot.ts` so derived copies remain independent.

- [ ] **Step 3: Unlock direct deletion without requiring deactivation when `activeCycleCount === 0`**
  - In `backend/src/scoring/services/scoring-version-removal.ts`:
    - Remove the `version.isActive !== false` blocker check (`"Dừng hoạt động trước khi xóa"`).
    - Replace `usage.isInUse` blocker check with `usage.activeCycleCount > 0` (throwing `SCORING_RULE_SET_VERSION_DELETE_BLOCKED`).
    - Inside the delete transaction:
      1. `await backfillEndedCyclesSnapshotForVersions([versionId], ..., session)`.
      2. Transfer rule ownership (`deleteCriteriaWithOwnershipTransfer`) for any external derived criteria referencing this version before deleting the version document (and parent rule set if it is the last version).
  - In `backend/src/scoring/services/scoring-rule-sets-lifecycle.ts`:
    - In `deleteRuleSet(user, ruleSetId)`: remove the `ruleSet.isActive !== false` blocker; check `activeCycleCount` across all versions (block with `SCORING_RULE_SET_DELETE_BLOCKED` only when `activeCycleCount > 0`); inside transaction call `backfillEndedCyclesSnapshotForVersions(versionIds, ..., session)` and transfer ownership (`deleteCriteriaWithOwnershipTransfer`) for external criteria references before deleting versions and rule set.

- [ ] **Step 4: Add unit tests covering direct edit/delete with active & ended cycles**
  - Create `backend/src/scoring/scoring-snapshot-backfill.spec.ts` covering:
    - Direct edit (`updateCriterion`) succeeds on `PUBLISHED` + `isActive: true` version linked ONLY to an `ENDED` cycle, backfilling `scoringRuleSetSnapshot` before mutating.
    - Direct delete (`deleteVersion` and `deleteRuleSet`) succeeds on `PUBLISHED` + `isActive: true` without prior deactivation when only `ENDED` cycles exist, backfilling snapshots & transferring rule ownership.
    - Direct edit and direct delete reject with `409` (`SCORING_RULE_SET_VERSION_EDIT_BLOCKED` / `SCORING_RULE_SET_VERSION_DELETE_BLOCKED`) when an active (`DRAFT` or `IN_PROGRESS`) cycle uses the version.
  - Target test command: `cd backend && npx jest src/scoring/scoring-snapshot-backfill.spec.ts src/scoring/scoring.published-edit.spec.ts`

---

### Task 4: Active-Edit Backend API (`ScoringActiveEditController` & `ScoringActiveEditService`)

**Files:**
- Create: `backend/src/scoring/dto/active-edit.dto.ts`
- Create: `backend/src/scoring/services/scoring-active-edit-blockers.ts`
- Create: `backend/src/scoring/services/scoring-active-edit.service.ts`
- Create: `backend/src/scoring/scoring-active-edit.controller.ts`
- Modify: `backend/src/scoring/scoring.module.ts`
- Create: `backend/src/scoring/scoring-active-edit.spec.ts`
- Create: `backend/src/cycles/services/cycle-roster-seeding.util.ts` (shared helper created here and also used in Task 5 `cycle-lifecycle.ts`)

**Interfaces:**
- Consumes: `CycleAccess` (instantiated directly via `new CycleAccess(cycleModel, programModel)`, since `CycleAccess` is a non-DI collaborator class in `cycles/services`), `NotificationsService.createNotification`, `NotificationTemplates.cycleResetForRuleSetEdit`, `ScoringService` (or internal `ScoringAccessScope` / `ScoringAudit` / `ScoringValidationRules` instantiated from injected models), `ScoringValidatorService`, `buildCycleScoringSnapshot`, `seedMandatoryRosterForCycle`.
- Produces:
  - `GET /scoring/versions/:versionId/active-edit-impact`
  - `POST /scoring/versions/:versionId/unlock-active-edit`
  - `POST /scoring/versions/:versionId/complete-active-edit`
  - `POST /scoring/versions/:versionId/reopen-cycles`

- [ ] **Step 1: Register required models & new providers in `ScoringModule`**
  - Verify `backend/src/scoring/scoring.module.ts` imports `ApplicationEntity`, `ApplicationSubmissionEntity`, `ApplicationStatusTransitionEntity`, `StudentAchievementEntity`, `ProgramEnrollmentEntity`, `EvaluationCycleEntity`, `ProgramEntity`, `AuditLogEntity`, `NotificationsModule`.
  - Add `ScoringActiveEditController` to `controllers` and `ScoringActiveEditService` to `providers`. Ensure `ScoringActiveEditService` only constructor-injects NestJS providers (`ScoringService`, `ScoringValidatorService`, `NotificationsService`, Mongoose models, `Connection`) and instantiates plain collaborator classes (`new CycleAccess(cycleModel, programModel)`, `new ScoringAudit(auditModel)`, `ScoringValidationRules`) directly.

- [ ] **Step 2: Create validated DTOs (`backend/src/scoring/dto/active-edit.dto.ts`)**
  - `UnlockActiveEditDto`:
    - `@IsBoolean() @Equals(true, { message: 'Bạn cần xác nhận đồng ý reset dữ liệu các đợt bị ảnh hưởng.' }) confirmed!: boolean;`
    - `@IsOptional() @IsString() expectedUpdatedAt?: string;`
  - `CompleteActiveEditDto`:
    - `@IsOptional() @IsString() expectedUpdatedAt?: string;`
  - `ReopenPausedCyclesDto`:
    - `@IsArray() @ArrayNotEmpty() @IsUUID('7', { each: true }) cycleIds!: string[];`

- [ ] **Step 3: Implement shared roster seeding & blocker/achievement cleanup evaluators**
  - Create `backend/src/cycles/services/cycle-roster-seeding.util.ts` (`<= 140` lines): extract `ensureMandatoryRoster` query + validation + `insertMany` from `cycle-lifecycle.ts` so both `CycleLifecycle` and `ScoringActiveEditService` call the exact same function without duplication.
  - Create `backend/src/scoring/services/scoring-active-edit-blockers.ts` (`<= 240` lines):
    - `evaluateActiveEditImpact(user, versionId, models, cycleAccess, session?)`:
      - Queries non-deleted cycles (`deletedAt: null`) with `scoringRuleSetVersionId: versionId`, `status: { $ne: 'ENDED' }`.
      - Batch-queries `programs`, submitted application counts (`status !== 'DRAFT'`), hard-blocker checks per cycle:
        1. `cycle.proposal?.status === 'APPROVED_BY_RECTOR'` -> `'APPROVED_PROPOSAL'`
        2. `cycle.proposal?.publishedAt != null` -> `'PUBLISHED_PROPOSAL'`
        3. Any app in cycle with `status === 'CLASS_ASSIGNED'` -> `'CLASS_ASSIGNED_APPLICATION'`
        4. Any app in cycle with `outcomeStatus != null` -> `'OUTCOME_RECORDED'`
        5. Any `program_enrollments` with `{ $or: [{ entryCycleId: cycleId }, { 'progressionHistory.evaluationCycleId': cycleId }] }` -> `'PROGRAM_ENROLLMENT_EXISTS'`
        6. `!cycleAccess.canManageProgram(user, program)` -> `'CYCLE_PERMISSION_DENIED'`
      - Aggregates `canUnlock = affectedCycles.every((c) => c.canUnlock) && blockReasons.length === 0`.
    - `assertVersionCriteriaAndFormReady(criteria, activeForm, validator, validationRules)`: extracts/reuses validation logic from `ScoringVersions.publishVersion` (at least 1 criterion, no orphaned `{{criterion:CODE}}` placeholders, `validator.validateCriterion`, `validationRules.validateRulesForDefinition`).
    - `collectIsolatedDeclarationCleanupIds(cycleIds, applicationIds, models, session)`:
      - Finds all student achievements where `inWarehouse: false` AND `declarationCycleId: { $in: cycleIds }`.
      - Checks remaining `applications` (`evaluationCycleId: { $nin: cycleIds }`) for any reference in `'attachedAchievements.achievementId'` or `'attachedAchievements.achievementSnapshot._id'`; returns ONLY unreferenced isolated achievement `_id`s so shared warehouse achievements (`inWarehouse: true`) are preserved untouched and unlocked automatically when cycle `applications` are deleted.

- [ ] **Step 4: Implement `ScoringActiveEditService` (`<= 380` lines) & `ScoringActiveEditController` (`<= 70` lines)**
  - `getActiveEditImpact(user, versionId)`: verifies `requireOwnedVersion` + `PUBLISHED` status + returns `ActiveEditImpactResponse`.
  - `unlockForActiveEdit(user, versionId, dto)`:
    - Verifies `dto.confirmed === true`.
    - Inside MongoDB transaction (`session.withTransaction`):
      1. Re-fetch `version` (`status === 'PUBLISHED'`, `editingForActiveCycles !== true`, optional `expectedUpdatedAt` match -> else `409 Conflict`). Re-fetch `ruleSet`.
      2. Re-evaluate `evaluateActiveEditImpact(..., session)`: if `!impact.canUnlock`, throw `ConflictException({ code: 'SCORING_ACTIVE_EDIT_BLOCKED', blockers: impact.blockers, affectedCycles: impact.affectedCycles })` (or `ForbiddenException` if solely `CYCLE_PERMISSION_DENIED`).
      3. Find all `applications` where `evaluationCycleId: { $in: affectedCycleIds }` (`_id`, `evaluationCycleId`, `studentId`, `status`, `attachedAchievements`, `paperFormFileId`).
      4. Collect student IDs to notify per cycle (`cycle.type === 'ADMISSION'` -> all distinct `studentId`s; roster cycles -> distinct `studentId`s where `status !== 'DRAFT' || attachedAchievements.length > 0 || Boolean(paperFormFileId)`).
      5. Execute cleanup inside transaction:
         - Pause each affected cycle (`$set: { intakePaused: true, pausedForRuleSetEditVersionId: versionId, proposal: { status: 'DRAFT', submittedAt: null, submittedByUserId: null, submissionNotes: null, forwardedAt: null, forwardedByUserId: null, reviewedAt: null, reviewedByUserId: null, rectorNotes: null, publishedAt: null, publishedByUserId: null }, reviewRevision: 0 }`).
         - Delete `application_submissions` & `application_status_transitions` by `applicationId: { $in: appIds }`.
         - Delete `applications` by `evaluationCycleId: { $in: affectedCycleIds }`.
         - Delete isolated unreferenced `student_achievements` (`_id: { $in: isolatedAchievementIds }`).
      6. Deactivate rule set & version for edit (`$set: { isActive: false }` on rule set, `$set: { isActive: false, editingForActiveCycles: true }` on version).
      7. Record `ScoringAudit` entries (`UNLOCK_FOR_ACTIVE_EDIT` on version + `CYCLE_RESET_FOR_RULE_SET_EDIT` per cycle).
    - After commit (best-effort async): dispatch `CYCLE_RESET_FOR_RULE_SET_EDIT` notifications using `this.notificationsService.createNotification(...)` and `NotificationTemplates.cycleResetForRuleSetEdit(cycleName, ruleSet.name)`.
  - `completeActiveEdit(user, versionId, dto)`:
    - Verifies ownership (`requireOwnedVersion`).
    - Validate criteria & form via `assertVersionCriteriaAndFormReady(...)`.
    - Inside MongoDB transaction:
      1. Atomically lock/check version (`_id: versionId, editingForActiveCycles: true`, optional `expectedUpdatedAt` -> else `409 Conflict`), set `status: 'PUBLISHED', isActive: true, editingForActiveCycles: false, publishedAt: version.publishedAt ?? now, updatedAt: now`, and set `ruleSet.isActive = true`.
      2. Load all non-deleted cycles with `pausedForRuleSetEditVersionId: versionId` and `deletedAt: null`.
      3. Build fresh `snapshot = buildCycleScoringSnapshot(ruleSet, freshVersion)`.
      4. For each paused cycle:
         - Re-verify `cycleAccess.canManageProgram(user, program)`.
         - Update `scoringRuleSetSnapshot: snapshot`, `applicationFormTemplate: snapshot.applicationFormTemplate ?? cycle.applicationFormTemplate`, `pausedForRuleSetEditVersionId: null`, and if `cycle.status === 'DRAFT'`, set `intakePaused: false` (while keeping `intakePaused: true` on `IN_PROGRESS` cycles until reopened via step 5 or manually).
         - If `cycle.status === 'IN_PROGRESS'` and (`cycle.type === 'PROMOTION' || cycle.type === 'COMPLETION'`), re-seed mandatory `DRAFT` roster applications via `seedMandatoryRosterForCycle(cycle, models, session)` (passing `applicationModel`, `enrollmentModel`, `programModel`, `cycleModel`).
      5. Audit `COMPLETE_ACTIVE_EDIT` on version and `CYCLE_SYNCED_AFTER_RULE_SET_EDIT` per cycle.
    - Return `{ version: mapVersion(updatedVersion), syncedCycleCount, pausedCycles }` where each `pausedCycles` item has `{ cycleId, cycleName, cycleType, cycleStatus, intakePaused, wasInProgress, canReopen: cycleStatus === 'IN_PROGRESS' && applicationEndAt > now, cannotReopenReason }`.
  - `reopenPausedCycles(user, versionId, dto)`:
    - Inside transaction: for each `cycleId` in `dto.cycleIds`, require cycle exists (`deletedAt: null`), check `cycleAccess.canManageProgram`, require `status === 'IN_PROGRESS'`, `pausedForRuleSetEditVersionId === null`, `applicationEndAt > now` (else throw `ConflictException({ code: 'CYCLE_CANNOT_REOPEN' })`), `updateOne({ _id: cycleId, status: 'IN_PROGRESS', intakePaused: true, pausedForRuleSetEditVersionId: null }, { $set: { intakePaused: false } })`, audit `REOPEN_AFTER_RULE_SET_EDIT`.

- [ ] **Step 5: Write integration unit test suite (`backend/src/scoring/scoring-active-edit.spec.ts`)**
  - Test all 6 hard blockers (`APPROVED_PROPOSAL`, `PUBLISHED_PROPOSAL`, `CLASS_ASSIGNED_APPLICATION`, `OUTCOME_RECORDED`, `PROGRAM_ENROLLMENT_EXISTS`, `CYCLE_PERMISSION_DENIED`).
  - Test transactional unlock: pauses cycles, deletes apps/submissions/transitions, resets proposal to `DRAFT` + `reviewRevision: 0`, keeps `inWarehouse: true` intact, deletes isolated `inWarehouse: false` declarations UNLESS referenced elsewhere, sets `editingForActiveCycles: true`, audits, and notifies affected students post-commit; verify rollback leaves cycles/apps unchanged on error.
  - Test `completeActiveEdit`: validates >= 1 criterion & zero orphan codes, updates snapshots + form template, re-seeds `PROMOTION`/`COMPLETION` `IN_PROGRESS` roster via `seedMandatoryRosterForCycle`, resets `DRAFT.intakePaused = false`, keeps `IN_PROGRESS.intakePaused = true`, returns `canReopen` flags.
  - Test `reopenPausedCycles`: rejects expired deadline or `pausedForRuleSetEditVersionId != null`, resumes valid `IN_PROGRESS` cycles cleanly.
  - Target test command: `cd backend && npx jest src/scoring/scoring-active-edit.spec.ts`

---

### Task 5: Backend Cycle Lifecycle Lock (`pausedForRuleSetEditVersionId`)

**Files:**
- Modify: `backend/src/cycles/services/cycle-lifecycle.ts` (keep `<= 500` lines using `cycle-roster-seeding.util.ts` extracted in Task 4!)
- Modify: `backend/src/cycles/services/cycle-criteria-scope.ts` (if additional checks needed for open)
- Modify: `backend/src/cycles/program-cycles.service.spec.ts`

**Interfaces:**
- Consumes: `seedMandatoryRosterForCycle` (Task 4), `EvaluationCycleEntity.pausedForRuleSetEditVersionId` (Task 1).
- Produces: Locked `updateIntakePaused` & `updateStatus(DRAFT -> IN_PROGRESS)` throwing `409 Conflict` with `code: 'CYCLE_PAUSED_FOR_RULE_SET_EDIT'`.

- [ ] **Step 1: Replace duplicate roster seeding in `CycleLifecycle` with `seedMandatoryRosterForCycle`**
  - Refactor `CycleLifecycle.ensureMandatoryRoster` in `backend/src/cycles/services/cycle-lifecycle.ts` to delegate directly to `seedMandatoryRosterForCycle(...)` from `cycle-roster-seeding.util.ts`, freeing ~70 lines to keep the file well under the 500-line ceiling.

- [ ] **Step 2: Enforce `pausedForRuleSetEditVersionId` resume & open locks**
  - In `updateIntakePaused(user, cycleId, intakePaused)`:
    - Before `findOneAndUpdate`, check `if (!intakePaused && cycle.pausedForRuleSetEditVersionId)` -> throw `new ConflictException({ code: 'CYCLE_PAUSED_FOR_RULE_SET_EDIT', versionId: cycle.pausedForRuleSetEditVersionId, message: 'Đợt đang tạm dừng để chỉnh sửa bộ tiêu chí. Hãy hoàn tất chỉnh sửa bộ tiêu chí trước khi mở lại.' })`.
    - Add `...(intakePaused ? {} : { pausedForRuleSetEditVersionId: null })` to the atomic `findOneAndUpdate` filter so concurrent unlocks cannot race with a resume request.
  - In `updateStatus(user, cycleId, dto)` (`applyStatusTransitionWithEffects`):
    - When `initialStatus === 'DRAFT' && requestedStatus === 'IN_PROGRESS'`:
      - Throw `ConflictException({ code: 'CYCLE_PAUSED_FOR_RULE_SET_EDIT', ... })` if `cycle.pausedForRuleSetEditVersionId != null`.
      - Include `pausedForRuleSetEditVersionId: null` in the atomic status update filter (`_id`, `status: 'DRAFT'`, `pausedForRuleSetEditVersionId: null`).

- [ ] **Step 3: Add unit tests to `backend/src/cycles/program-cycles.service.spec.ts`**
  - Verify `updateIntakePaused(..., false)` throws `CYCLE_PAUSED_FOR_RULE_SET_EDIT` when `pausedForRuleSetEditVersionId` is set.
  - Verify `updateStatus(..., { status: 'IN_PROGRESS' })` throws `CYCLE_PAUSED_FOR_RULE_SET_EDIT` when `pausedForRuleSetEditVersionId` is set.
  - Target test command: `cd backend && npx jest src/cycles/program-cycles.service.spec.ts`

---

### Task 6: Frontend Types, Labels & Active-Edit API Client

**Files:**
- Modify: `frontend/src/features/scoring/types/scoring-usage.types.ts`
- Modify: `frontend/src/features/scoring/types/scoring.types.ts`
- Create: `frontend/src/features/scoring/api/scoring-active-edit.api.ts`
- Modify: `frontend/src/features/scoring/api/scoring.api.ts`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/views/ui/scoring-criteria-labels.ts`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/views/rule-set-detail/rule-set-detail.types.ts`
- Modify: `frontend/src/features/admission-cycles/types/admission-cycle.types.ts`
- Create: `frontend/src/features/scoring/scoring-active-edit.test.ts`

**Interfaces:**
- Consumes: Task 1, Task 4, Task 5 backend payloads.
- Produces: Frontend TS contracts, `isVersionEditableInPlace(version)`, `getRuleSetCardStatus(ruleSet)`, `versionStatusLabel(version)`, and `scoring-active-edit.api.ts` functions.

- [ ] **Step 1: Extend scoring & admission-cycle frontend TypeScript types**
  - In `frontend/src/features/scoring/types/scoring.types.ts`:
    - Add `activeCycleCount?: number; endedCycleCount?: number; pausedForEditCycleCount?: number;` to `RuleSetVersionUsage`.
    - Add `editingForActiveCycles?: boolean;` to `RuleSetVersion`.
    - Update `isVersionEditableInPlace(version)`: return `true` when `version.status === 'DRAFT'` OR `version.editingForActiveCycles === true` OR (`version.status === 'PUBLISHED' && (version.usage?.activeCycleCount ?? (version.usage?.isInUse ? 1 : 0)) === 0 && version.isActive !== false`).
    - Export `scoring-active-edit` types from `scoring-usage.types.ts` (or dedicated section <= 450 lines): `ActiveEditHardBlockerCode`, `ActiveEditBlockerReason`, `ActiveEditCycleImpact`, `ActiveEditImpactResponse`, `UnlockActiveEditResponse`, `PausedCycleReopenCandidate`, `CompleteActiveEditResponse`, `ReopenPausedCyclesResponse`.
  - In `frontend/src/features/admission-cycles/types/admission-cycle.types.ts`:
    - Add `pausedForRuleSetEditVersionId?: string | null;` to `AdmissionCycle`.

- [ ] **Step 2: Create `scoring-active-edit.api.ts` & export from `scoring.api.ts`**
  - Functions:
    - `getActiveEditImpact(versionId: string): Promise<ActiveEditImpactResponse>`
    - `unlockForActiveEdit(versionId: string, input: { confirmed: true; expectedUpdatedAt?: string }): Promise<UnlockActiveEditResponse>`
    - `completeActiveEdit(versionId: string, input?: { expectedUpdatedAt?: string }): Promise<CompleteActiveEditResponse>`
    - `reopenPausedCycles(versionId: string, cycleIds: string[]): Promise<ReopenPausedCyclesResponse>`
  - Re-export via `export * from './scoring-active-edit.api';` at bottom of `scoring.api.ts`.

- [ ] **Step 3: Update status labels & badges for `'EDITING_FOR_CYCLE'`**
  - In `scoring-criteria-labels.ts`: add `'EDITING_FOR_CYCLE'` to `RuleSetCardStatus`, prioritize `latestVersion?.editingForActiveCycles` -> `'EDITING_FOR_CYCLE'` (`'Đang tạm khóa để sửa'`, amber dot `bg-amber-500`) ahead of `'INACTIVE'`.
  - In `rule-set-detail.types.ts`: update `versionStatusLabel` and `versionStatusTone` to return `'Đang tạm khóa để sửa'` + amber badge/dot when `version.editingForActiveCycles === true`.

- [ ] **Step 4: Add frontend unit tests (`frontend/src/features/scoring/scoring-active-edit.test.ts`)**
  - Test `isVersionEditableInPlace` across `DRAFT`, `PUBLISHED + activeCycleCount === 0` (even when `isActive: true`), `PUBLISHED + activeCycleCount > 0`, and `editingForActiveCycles: true`.
  - Test `getRuleSetCardStatus` & `versionStatusLabel` returning `'EDITING_FOR_CYCLE'` / `'Đang tạm khóa để sửa'`.
  - Target test command: `cd frontend && npx vitest run src/features/scoring/scoring-active-edit.test.ts`

---

### Task 7: Frontend Rule-Set List, Detail Edit/Delete & Active-Edit Modals (`frontend/src/features/scoring`)

**Files:**
- Create: `frontend/src/features/scoring/hooks/use-rule-set-active-edit.ts`
- Create: `frontend/src/features/scoring/components/scoring-criteria/dialogs/active-edit-unlock-modal.tsx`
- Create: `frontend/src/features/scoring/components/scoring-criteria/dialogs/active-edit-complete-modal.tsx`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/views/ui/rule-set-row-actions.tsx`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/views/ui/scoring-criteria-list-table.tsx`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/views/ui/scoring-criteria-grid-mode.tsx`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/views/ui/use-scoring-manager-list.ts` (keep `<= 500` lines!)
- Modify: `frontend/src/features/scoring/components/scoring-criteria/views/ui/rule-set-manager-modals.tsx`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/views/scoring-criteria-subviews.tsx`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/views/rule-set-detail/use-rule-set-detail-actions.ts`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/views/rule-set-detail/rule-set-detail-view.tsx`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/views/rule-set-detail/rule-set-detail-header.tsx`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/views/rule-set-detail/rule-set-detail-dock.tsx`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/views/rule-set-detail/rule-set-detail-modals.tsx`

**Interfaces:**
- Consumes: `scoring-active-edit.api.ts`, updated `isVersionEditableInPlace`, `RuleSetCardStatus` (Task 6).
- Produces: `useRuleSetActiveEdit`, `ActiveEditUnlockModal`, `ActiveEditCompleteModal`, direct edit/delete flows, and sticky edit-mode banner + complete CTA in detail view.

- [ ] **Step 1: Build shared `useRuleSetActiveEdit` hook & two modals (`<= 280` lines each)**
  - `useRuleSetActiveEdit(options?: { onUnlocked?: (ruleSetId: string, versionId: string) => void; onCloneFallback?: (ruleSetId: string, versionId?: string) => void })`:
    - Tracks `unlockTarget: { ruleSetId: string; ruleSetName: string; version: RuleSetVersion } | null`.
    - Queries `getActiveEditImpact(unlockTarget.version.id)` via `useQuery` (`enabled: Boolean(unlockTarget)`).
    - Exposes `unlockMutation` (`unlockForActiveEdit`), `completeMutation` (`completeActiveEdit`), `reopenMutation` (`reopenPausedCycles`), and `reopenModalState: { versionId: string; ruleSetName: string; pausedCycles: PausedCycleReopenCandidate[] } | null`.
    - Invalidates `scoringQueryKeys.all` & `['admission-cycles']` query keys on unlock, complete, and reopen success; shows clear toast notifications (`notification.success` / `notifyApiError`).
  - `ActiveEditUnlockModal`:
    - Displays loading skeleton while `impactQuery.isLoading`.
    - When `!impact.canUnlock`: warning header, list of blocking cycles with specific Vietnamese reasons (`Đã duyệt BGH`, `Đã công bố kết quả`, `Đã có hồ sơ xếp lớp`, `Đã chốt kết quả`, `Chưa được phân quyền quản lý đợt`), hides/disables destructive unlock, shows fallback button `"Tạo phiên bản mới để chỉnh sửa"` -> opens clone confirmation.
    - When `impact.canUnlock`: red Danger modal listing affected active cycles (`cycleName`, `cycleStatus`, `submittedApplicationCount` hồ sơ đã nộp), bold consequence summary (cycles paused, applications deleted, proposals reset to `DRAFT`, students notified, rule set temporarily disabled until completed), required checkbox (`"Tôi hiểu và đồng ý xóa toàn bộ hồ sơ của các đợt bị ảnh hưởng để chỉnh sửa"`), confirm `"Mở khóa để chỉnh sửa"`.
  - `ActiveEditCompleteModal`:
    - Displays after `completeActiveEdit` finishes when `pausedCycles.length > 0`.
    - Checkboxes (pre-checked) for `IN_PROGRESS` cycles where `canReopen === true`; disabled badge with `cannotReopenReason` (`Đã quá hạn nộp hồ sơ`) for expired ones; ready badge for `DRAFT` cycles whose `intakePaused` reset automatically.
    - Actions: `"Mở lại các đợt đã chọn"` (`reopenPausedCycles`) and `"Để sau (giữ tạm dừng)"`.

- [ ] **Step 2: Wire direct edit/delete & active-edit unlock into List/Grid Views**
  - In `rule-set-row-actions.tsx`:
    - When `latestVersion` is `DRAFT` or `isVersionEditableInPlace(latestVersion)` (`activeCycleCount === 0` or `editingForActiveCycles === true`):
      - Pencil icon / `"Chỉnh sửa"` navigates straight to `onManage(ruleSet.id, latestVersion?.id)` without cloning.
    - When `PUBLISHED` with `activeCycleCount > 0` (`!editingForActiveCycles`):
      - Pencil icon / `"Chỉnh sửa"` opens `onUnlockActiveEdit(ruleSet, latestVersion)` (and dropdown menu retains `"Tạo phiên bản mới"` as a safe alternative!).
    - Trash icon / `"Xóa vĩnh viễn"` calls `onDeleteVersion(ruleSet, latestVersion)` directly without intermediate deactivation prompt when `activeCycleCount === 0`!
  - In `use-scoring-manager-list.ts` (`<= 495` lines): update `requestDeleteVersion` so it ONLY opens `ScoringDeleteBlockedModal` when `activeCycleCount > 0` (i.e., `version.usage?.isInUse`), ignoring `isActive`! Attach `useRuleSetActiveEdit` inside `ScoringCriteriaManagerList` (`scoring-criteria-subviews.tsx`) and pass handlers cleanly to `ScoringCriteriaListTable` / `RuleSetManagerModals` (do NOT overflow `use-scoring-manager-list.ts`).
  - Update delete confirmation modal descriptions in `rule-set-manager-modals.tsx` and `rule-set-detail-modals.tsx`: clarify when `endedCycleCount > 0` that past `ENDED` cycles already snapshot historical criteria safely.

- [ ] **Step 3: Wire direct edit/delete & `"Hoàn tất chỉnh sửa"` banner/dock in Detail View**
  - Update `use-rule-set-detail-actions.ts`:
    - In `requestDeleteSelectedVersion`: remove `if (selectedVersion.status === 'PUBLISHED' && selectedVersion.isActive !== false) { setDeactivateConfirmIntent('delete'); return; }` — delete directly whenever `(selectedVersion.usage?.activeCycleCount ?? (selectedVersion.usage?.isInUse ? 1 : 0)) === 0`.
  - Keep `use-rule-set-detail.ts` untouched or strictly `<= 499` lines! Mount `useRuleSetActiveEdit` inside `rule-set-detail-view.tsx`:
    - Pass `activeEdit` down to `RuleSetDetailHeader`, `RuleSetDetailDock`, and `RuleSetDetailModals`.
    - When `vm.selectedVersion?.editingForActiveCycles === true`:
      - Render prominent amber banner under `RuleSetDetailHeader`: shows paused cycle count, warns cycles are paused until completed, validates `criteria.length > 0 && formSync.orphanedCodes.length === 0` (redirecting to `'form'` on orphan like `requestPublish`), and renders primary CTA `"Hoàn tất chỉnh sửa & kích hoạt lại"`.
      - Update `RuleSetDetailDock` right-side CTA when `selectedVersion?.editingForActiveCycles` is true to trigger `"Hoàn tất chỉnh sửa"` instead of `"Tạo phiên bản mới"`.
    - When `vm.selectedVersion?.status === 'PUBLISHED' && !vm.selectedVersion.editingForActiveCycles && (vm.selectedVersion.usage?.activeCycleCount ?? 0) > 0`:
      - Offer `"Chỉnh sửa (ảnh hưởng đợt đang chạy)"` (opens `ActiveEditUnlockModal`) alongside `"Tạo phiên bản mới"` in detail dock/actions.
    - When `vm.selectedVersion?.status === 'PUBLISHED' && activeCycleCount === 0`: detail view already allows direct editing via `isPublishedAndEditable`! Verify criteria/form/info edit controls remain enabled cleanly without requiring `"Dừng hoạt động"`.
    - Verify `RuleSetCreateWizard` (`wizard-actions.ts`, `wizard-floating-dock.tsx`): mid-creation save/exit keeps `DRAFT` rule set intact and finishing publishes to `ACTIVE` (`PUBLISHED`, `isActive: true`) immediately with clear Vietnamese button/banner copy.

- [ ] **Step 4: Add frontend Vitest tests for active-edit gating & detail/row actions**
  - Verify `use-rule-set-active-edit.test.ts` (or extend `rule-set-detail-view.test.tsx` / `scoring-criteria-view.test.tsx`) checks:
    - Unlock modal blocks on `canUnlock: false`, enables confirm only when checkbox is checked on `canUnlock: true`.
    - Complete edit opens `ActiveEditCompleteModal` with preselected openable cycles.
    - Delete on `isActive: true` + `activeCycleCount: 0` bypasses deactivate dialog.
  - Target test command: `cd frontend && npx vitest run src/features/scoring`

---

### Task 8: Frontend Cycle Pause Lock UI (`pausedForRuleSetEditVersionId`)

**Files:**
- Modify: `frontend/src/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-hero.tsx`
- Modify: `frontend/src/features/admission-cycles/components/admission-cycle-detail/ui/cycle-status-selector.tsx`
- Modify: `frontend/src/features/admission-cycles/components/admission-cycles-view/ui/admission-cycles-list-mode.tsx`
- Modify: `frontend/src/features/admission-cycles/components/admission-cycles-view/ui/admission-cycles-action-menu.tsx`

**Interfaces:**
- Consumes: `AdmissionCycle.pausedForRuleSetEditVersionId`, `cycle.scoringRuleSetId`, `cycle.scoringRuleSetVersionId` (Task 6).
- Produces: Explanatory pause banner on cycle detail + disabled resume/start actions across detail & list/grid menus while `pausedForRuleSetEditVersionId != null`.

- [ ] **Step 1: Add explanatory banner below `CycleDetailHero`**
  - In `frontend/src/features/admission-cycles/components/admission-cycle-detail/ui/cycle-detail-hero.tsx`:
    - When `Boolean(cycle.pausedForRuleSetEditVersionId)`: render an amber alert banner explaining that the cycle is paused because its scoring rule set is currently being edited and prior submissions were reset, linking to `/dashboard/scoring?action=manage${cycle.scoringRuleSetId ? `&ruleSetId=${cycle.scoringRuleSetId}` : ''}&versionId=${cycle.pausedForRuleSetEditVersionId}` (when `CRITERIA_READ` permission is present).

- [ ] **Step 2: Lock resume & draft-start transitions across detail & cycles table/grid menus**
  - In `cycle-status-selector.tsx`:
    - Compute `const isLockedForRuleSetEdit = Boolean(cycle.pausedForRuleSetEditVersionId);`.
    - In `isDraft` menu: disable `"Đang diễn ra"` row (`disabled={statusPending || isLockedForRuleSetEdit}`) with description `"Đang tạm khóa để sửa bộ tiêu chí"` when locked.
    - In `isInProgress` menu: disable `"Đang diễn ra"` (resume) row when `isPaused && isLockedForRuleSetEdit`, updating description to `"Chờ hoàn tất chỉnh sửa bộ tiêu chí"`.
  - In `admission-cycles-list-mode.tsx` (lines 354-400) & `admission-cycles-action-menu.tsx` (lines 109-178):
    - Disable `"Bắt đầu đợt (Đang diễn ra)"` and `"Tiếp tục nhận hồ sơ"` when `Boolean(cycle.pausedForRuleSetEditVersionId)` (`cycle.intakePaused && Boolean(cycle.pausedForRuleSetEditVersionId)`), updating tooltip/label cue to explain `"Đợt đang tạm dừng do bộ tiêu chí đang được chỉnh sửa"`.
    - Keep `"Kết thúc đợt"` enabled cleanly so admins can still end a paused cycle if desired.

- [ ] **Step 3: Verify admission cycle UI tests**
  - Run `admission-cycle-detail-view.test.ts` and `admission-cycle-status-badge.test.ts` (extending assertions if appropriate for paused-for-edit lock display).
  - Target test command: `cd frontend && npx vitest run src/features/admission-cycles`

---

## Plan Verification Checklist (Final Integration)

When the user asks to execute & verify the complete implementation:
1. Run targeted backend suite:
   `cd backend && npx jest src/scoring/scoring-version-usage.spec.ts src/scoring/cycle-snapshot.util.spec.ts src/scoring/scoring-snapshot-backfill.spec.ts src/scoring/scoring-active-edit.spec.ts src/scoring/scoring.published-edit.spec.ts src/cycles/program-cycles.service.spec.ts`
2. Run targeted frontend suite & TypeScript check:
   `cd frontend && npx vitest run src/features/scoring src/features/admission-cycles && npx tsc --noEmit`
3. Verify line-count compliance (`<= 500` lines per modified/created code file) across all changed `.ts` / `.tsx` files before finalizing.
