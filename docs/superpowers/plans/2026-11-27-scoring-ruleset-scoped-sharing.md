# Scoring Rule-Set Scoped Sharing & Collaborative Roles Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Align scoring rule-set sharing and access enforcement with publication scopes (`SECTOR`, `DEPARTMENT`, `SCHOOL_WIDE`), limiting collaboration (`COMMENTER`, `EDITOR`) to `MAJOR_HEAD` and `KSTN_PROGRAM_COORDINATOR` with default in-scope commenting on newly created rule sets.

**Architecture:** Extract a pure publication-scope helper (`scoring-publication-scope.ts`) shared by `ScoringAccessScope`, `ScoringSharingService`, and `ScoringCommentsService`, and make `evaluateRuleSetPermissions` the single backend source of truth exposed via `currentUserPermissions` on `GET/PUT /scoring/rule-sets/:id/sharing`. Redesign `ScoringRuleSetShareModal` into a Drive M3 scoped-sharing dialog backed by a dedicated hook (`use-rule-set-share-modal.ts`) and wire `RuleSetDetailView` + `RequestAccessDialog` to read backend-evaluated permissions.

**Tech Stack:** NestJS, Mongoose, Jest (backend); Next.js App Router, React, TanStack Query, Tailwind CSS, Vitest (frontend).

**Spec:** [`docs/superpowers/specs/2026-11-27-scoring-ruleset-scoped-sharing-design.md`](../specs/2026-11-27-scoring-ruleset-scoped-sharing-design.md)

## Global Constraints

- Every `.ts` / `.tsx` file MUST stay strictly under 500 lines (`frontend/AGENTS.md`, `AGENTS.md`).
- Preserve all pre-existing uncommitted worktree changes; do NOT commit unless the user explicitly asks.
- Follow `frontend/DESIGN.md` and `docs/google-drive-material3-ui-guide.md` (Drive M3 tokens, pill buttons, full Light/Dark mode, keyboard accessibility, responsive 390px–1440px).
- Per `.agents/PROJECT_MAP.md`, do NOT run tests/lint/typecheck/builds automatically after coding unless explicitly requested by the user; verification commands in tasks are for explicit user-approved test runs.
- Collaborative roles are strictly `COLLABORATIVE_SCORING_ROLES = ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR']` (plus `SYSTEM_ADMINISTRATOR` and rule-set Owner). Read-only oversight roles (`SCHOOL_LEADERSHIP`, `ACADEMIC_AFFAIRS_REPRESENTATIVE`, `FACULTY_LEADERSHIP_REPRESENTATIVE`, `FACULTY_ADMINISTRATOR`) MUST NEVER receive comment/edit/request-access rights.

## Review Focus

1. **Out-of-scope collaborative user on default-comment rule set:** A `MAJOR_HEAD` from Faculty B tries to list or comment on a `DEPARTMENT` rule set in Faculty A with default `canAnyoneComment: true` → MUST NOT see it in `getRuleSetScopeFilter` and MUST receive `403 ForbiddenException` on `createComment` / `replyComment` / `toggleResolveComment` (pinned in Task 1, Task 2, Task 3).
2. **Legacy DB data containing `viewerCodes` or read-only user codes:** A `FACULTY_ADMINISTRATOR` or `SCHOOL_LEADERSHIP` whose code exists in legacy `editorCodes`/`commenterCodes`, or a legacy `viewerCodes` entry → `evaluateRuleSetPermissions` MUST return all `false`, `getSharing` MUST exclude `VIEWER` rows, and next `updateSharing` clears `viewerCodes = []` (pinned in Task 1, Task 3).
3. **Owner self-code & duplicate editor/commenter codes on `updateSharing`:** Owner submits their own code or puts the same code in both `editorCodes` and `commenterCodes` → owner code is stripped without failing role validation (even if owner is `SYSTEM_ADMINISTRATOR`), and `EDITOR` takes precedence over `COMMENTER` (pinned in Task 3).
4. **General access toggle invariant in Share Modal:** Switching from `Chỉ người được thêm` to `Tất cả mọi người trong phạm vi` MUST default the role dropdown to `COMMENTER` (`Bình luận`), and saving `EDITOR` (`Chỉnh sửa`) MUST persist both `canAnyoneEdit: true` AND `canAnyoneComment: true` (pinned in Task 3, Task 4).
5. **Removing an out-of-scope invited collaborator:** An out-of-scope `MAJOR_HEAD` invited via email sees and interacts while listed in `editorCodes`/`commenterCodes`; removing them immediately revokes visibility and collaboration rights (pinned in Task 1, Task 2, Task 4).

## File Structure

| File | Responsibility | Action |
| :--- | :--- | :--- |
| `backend/src/scoring/services/scoring-publication-scope.ts` | Shared `UserOrganizationScope`, `resolveUserOrganizationScope`, `isUserWithinPublicationScope` | Create |
| `backend/src/scoring/services/scoring-access.ts` | `COLLABORATIVE_SCORING_ROLES`, `READ_ONLY_SCORING_ROLES`, `isCollaborativeScoringUser`, scope-aware `evaluateRuleSetPermissions` & assertions | Modify |
| `backend/src/scoring/schemas/scoring-set.schema.ts` | Set `canAnyoneComment` default to `true`, document scoped semantics | Modify |
| `backend/src/scoring/services/scoring-rule-sets-write.ts` | Explicitly persist `canAnyoneComment: true, canAnyoneEdit: false` on `createRuleSet` | Modify |
| `backend/src/scoring/services/scoring-access-scope.ts` | Remove `canAnyone*` from `getRuleSetScopeFilter`; remove implicit same-major/program edit; delegate manage/collab checks to `evaluateRuleSetPermissions` + `isUserWithinPublicationScope` | Modify |
| `backend/src/scoring/services/scoring-rule-sets-read.ts` | Compute `userOrgScope` once per read and pass to `canManageRuleSet` / `canCollaborateRuleSet` / `resolveAccessScope` | Modify |
| `backend/src/scoring/services/scoring-versions.ts` | Pass `userOrgScope` when checking `canCollaborateRuleSet` for draft visibility | Modify |
| `backend/src/users/users.service.ts` | Restrict `searchShareUsers` to `MAJOR_HEAD` and `KSTN_PROGRAM_COORDINATOR` | Modify |
| `backend/src/scoring/services/scoring-sharing.service.ts` | Return scope metadata & `currentUserPermissions`, filter `VIEWER`, validate collaborative roles & reject `VIEWER` in `updateSharing`, block read-only roles in `createAccessRequest` | Modify |
| `backend/src/scoring/services/scoring-comments.service.ts` | Enforce `isUserWithinPublicationScope` on comment mutations and visibility on `listComments` | Modify |
| `frontend/src/features/scoring/types/scoring-sharing.types.ts` | Narrow `CollaboratorRole` to `'EDITOR' \| 'COMMENTER'`, add `CurrentUserRuleSetPermissions` & scope metadata on `RuleSetSharingInfo` | Modify |
| `frontend/src/features/scoring/components/scoring-criteria/dialogs/use-rule-set-share-modal.ts` | State, search, optimistic update, and save/copy handlers extracted from `ScoringRuleSetShareModal` (`< 260` lines) | Create |
| `frontend/src/features/scoring/components/scoring-criteria/dialogs/scoring-rule-set-share-modal.tsx` | Drive M3 scoped share dialog (`< 260` lines), scope pill header, no fake Settings view | Modify |
| `frontend/src/features/scoring/components/scoring-criteria/dialogs/scoring-rule-set-share-sections.tsx` | 2-role collaborator dropdown (`Bình luận` / `Chỉnh sửa` / `Xóa quyền`) + `Quyền chung trong phạm vi` section | Modify |
| `frontend/src/features/scoring/components/scoring-criteria/dialogs/scoring-rule-set-share-add-view.tsx` | 2-role add view (default `COMMENTER`), show role badges in dropdown, remove Settings button | Modify |
| `frontend/src/features/scoring/components/scoring-criteria/dialogs/scoring-rule-set-share-help-modal.tsx` | Updated help copy reflecting scoped sharing & collaborative roles | Modify |
| `frontend/src/features/scoring/components/scoring-criteria/dialogs/request-access-dialog.tsx` | Accept `alreadyCanComment?: boolean` to restrict request type to `EDIT` when user already has comment permission | Modify |
| `frontend/src/features/scoring/components/scoring-criteria/views/rule-set-detail/use-rule-set-detail.ts` | Consume `sharingInfo.currentUserPermissions` with role-safe fallback, expose `canRequestAccess` | Modify |
| `frontend/src/features/scoring/components/scoring-criteria/views/rule-set-detail/rule-set-detail-header.tsx` | Gate request-access pill on `canRequestAccess`, show `"Yêu cầu quyền chỉnh sửa"` when `canCommentRuleSet` is true | Modify |
| `frontend/src/features/scoring/components/scoring-criteria/views/rule-set-detail/rule-set-detail-view.tsx` | Hide request-access info banner for read-only roles (`!canRequestAccess`) | Modify |
| `frontend/src/features/scoring/components/scoring-criteria/views/rule-set-detail/rule-set-detail-modals.tsx` | Pass `alreadyCanComment={canCommentRuleSet}` to `RequestAccessDialog` | Modify |

---

### Task 1: Backend Publication-Scope Helper & Core Permission Engine

**Files:**
- Create: `backend/src/scoring/services/scoring-publication-scope.ts`
- Modify: `backend/src/scoring/services/scoring-access.ts:1-186`
- Test: `backend/src/scoring/services/scoring-access.spec.ts`

**Interfaces:**
- Consumes: `AuthUser` (`backend/src/auth/auth.types.ts`), `PublicationScope` / `ScoringRuleSetEntity` (`backend/src/scoring/schemas/scoring-set.schema.ts`), `flattenFacultyMajors` (`backend/src/programs/schemas/faculty.schema.ts`).
- Produces:
  - `UserOrganizationScope`: `{ departmentNames: string[]; facultyCodes: string[]; majorCodes: string[] }`
  - `resolveUserOrganizationScope(user: AuthUser, programModel?: Pick<Model<ProgramDocument>, 'find'> | null, facultyModel?: Pick<Model<FacultyDocument>, 'find'> | null): Promise<UserOrganizationScope>`
  - `isUserWithinPublicationScope(scope: UserOrganizationScope, ruleSet: Pick<ScoringRuleSetEntity, 'publicationScope' | 'managingDepartment' | 'majorCode'>): boolean`
  - `COLLABORATIVE_SCORING_ROLES = ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR'] as const`
  - `READ_ONLY_SCORING_ROLES = ['SCHOOL_LEADERSHIP', 'ACADEMIC_AFFAIRS_REPRESENTATIVE', 'FACULTY_LEADERSHIP_REPRESENTATIVE', 'FACULTY_ADMINISTRATOR'] as const`
  - `isCollaborativeScoringUser(user: Pick<AuthUser, 'roleCodes'>): boolean`
  - `RuleSetPermissions`: `{ isOwner: boolean; canEdit: boolean; canComment: boolean; canManageSharing: boolean; canRequestAccess: boolean }`
  - `EvaluateRuleSetPermissionOptions`: `{ isWithinPublicationScope?: boolean }`
  - `evaluateRuleSetPermissions(user: AuthUser, ruleSet: Pick<ScoringRuleSetEntity, 'ownerMajorHeadId' | 'allowedCoordinatorIds' | 'editorCodes' | 'commenterCodes' | 'canAnyoneEdit' | 'canAnyoneComment'>, options?: EvaluateRuleSetPermissionOptions): RuleSetPermissions`
  - `ScoringAccess.evaluateRuleSetPermissions(user, ruleSet, options?)`, `ScoringAccess.assertRuleSetEditor(user, ruleSet, options?)`, `ScoringAccess.assertRuleSetCommenter(user, ruleSet, options?)`

- [ ] **Step 1: Create `backend/src/scoring/services/scoring-publication-scope.ts`**
  Implement `resolveUserOrganizationScope` (extracting the exact logic currently in `ScoringAccessScope.getUserOrganizationScope`, safely handling optional/mocked `programModel`/`facultyModel`) and pure `isUserWithinPublicationScope(scope, ruleSet)`:
  - `SCHOOL_WIDE` → `true`
  - `DEPARTMENT` → normalized uppercase/trimmed match of `ruleSet.managingDepartment` against `scope.facultyCodes` or `scope.departmentNames`, OR uppercase `ruleSet.majorCode` in `scope.majorCodes`
  - `SECTOR` → uppercase `ruleSet.majorCode` in `scope.majorCodes`
  - Otherwise → `false`.

- [ ] **Step 2: Update `backend/src/scoring/services/scoring-access.ts`**
  Export `COLLABORATIVE_SCORING_ROLES`, `READ_ONLY_SCORING_ROLES`, `isCollaborativeScoringUser`, and update `evaluateRuleSetPermissions` + `ScoringAccess` methods:
  - `STUDENT` → all `false`.
  - Owner → `{ isOwner: true, canEdit: true, canComment: true, canManageSharing: true, canRequestAccess: false }`.
  - `SYSTEM_ADMINISTRATOR` → `{ isOwner: false, canEdit: true, canComment: true, canManageSharing: true, canRequestAccess: false }`.
  - Non-collaborative roles (`!isCollaborativeScoringUser(user)`) → all `false` even if `canAnyoneEdit`/`canAnyoneComment` is `true` or their code appears in `editorCodes`/`commenterCodes`/`allowedCoordinatorIds`.
  - Collaborative roles:
    - Direct grants (`editorCodes`, `commenterCodes`, `allowedCoordinatorIds` role 3/2 or legacy string) apply regardless of `isWithinPublicationScope`.
    - General grants (`canAnyoneEdit`, `canAnyoneComment`) apply ONLY when `options?.isWithinPublicationScope === true`.
    - `canManageSharing: false`, `canRequestAccess: !canEdit`.

- [ ] **Step 3: Update & expand `backend/src/scoring/services/scoring-access.spec.ts`**
  Update existing tests for the new 5-field `RuleSetPermissions` shape and add tests pinning:
  - Read-only roles (`SCHOOL_LEADERSHIP`, `ACADEMIC_AFFAIRS_REPRESENTATIVE`, `FACULTY_LEADERSHIP_REPRESENTATIVE`, `FACULTY_ADMINISTRATOR`) always receive all `false` even with `canAnyoneEdit: true`, `canAnyoneComment: true`, or legacy `editorCodes`/`commenterCodes`.
  - `MAJOR_HEAD` / `KSTN_PROGRAM_COORDINATOR` with `canAnyoneComment: true` receives `{ canEdit: false, canComment: true, canRequestAccess: true }` when `isWithinPublicationScope: true`, and `{ canEdit: false, canComment: false, canRequestAccess: true }` when `isWithinPublicationScope: false`.
  - `MAJOR_HEAD` / `KSTN_PROGRAM_COORDINATOR` with `canAnyoneEdit: true` receives `{ canEdit: true, canComment: true, canManageSharing: false, canRequestAccess: false }` ONLY when `isWithinPublicationScope: true`.
  - Out-of-scope `MAJOR_HEAD` explicitly listed in `editorCodes` or `commenterCodes` gets edit/comment even when `isWithinPublicationScope: false`, and loses both once removed.
  - Unit tests for `isUserWithinPublicationScope` covering `SCHOOL_WIDE`, `DEPARTMENT` (by code, by Vietnamese faculty name, by majorCode), and `SECTOR`.

- [ ] **Step 4: (When user requests verification) Run Jest on `scoring-access.spec.ts`**
  Run: `cd backend && npx jest src/scoring/services/scoring-access.spec.ts`
  Expected: PASS.

---

### Task 2: Backend Schema Default, Create Defaults & `ScoringAccessScope` Alignment

**Files:**
- Modify: `backend/src/scoring/schemas/scoring-set.schema.ts:222-227`
- Modify: `backend/src/scoring/services/scoring-rule-sets-write.ts:136-158`
- Modify: `backend/src/scoring/services/scoring-access-scope.ts:77-455`
- Modify: `backend/src/scoring/services/scoring-rule-sets-read.ts:106-255`
- Modify: `backend/src/scoring/services/scoring-versions.ts:49-65,280-345`
- Test: `backend/src/scoring/services/scoring-rule-sets-write.spec.ts`, `backend/src/scoring/scoring.program-authorization.spec.ts`

**Interfaces:**
- Consumes: `UserOrganizationScope`, `resolveUserOrganizationScope`, `isUserWithinPublicationScope` (Task 1); `evaluateRuleSetPermissions`, `isCollaborativeScoringUser` (Task 1).
- Produces:
  - `ScoringAccessScope.getUserOrganizationScope(user): Promise<UserOrganizationScope>` (delegates to `resolveUserOrganizationScope`)
  - `ScoringAccessScope.canManageRuleSet(user, ruleSet, userOrgScope?): boolean`
  - `ScoringAccessScope.canCollaborateRuleSet(user, ruleSet, userOrgScope?): boolean`
  - `ScoringAccessScope.isRuleSetManageableByUser(user, ruleSet, userOrgScope?): Promise<boolean>`
  - `ScoringAccessScope.resolveAccessScope(user, ruleSet, canManage, programLinkedRuleSetIds?, userOrgScope?)`

- [ ] **Step 1: Update schema & create defaults**
  - In `backend/src/scoring/schemas/scoring-set.schema.ts`, change `canAnyoneComment` default to `true` (`@Prop({ default: true, type: Boolean })`) and document that `canAnyoneComment`/`canAnyoneEdit` apply only to `MAJOR_HEAD` and `KSTN_PROGRAM_COORDINATOR` within `publicationScope`.
  - In `backend/src/scoring/services/scoring-rule-sets-write.ts` (`createRuleSet`), explicitly include `canAnyoneComment: true, canAnyoneEdit: false` in the `ruleSetModel.create(...)` document.

- [ ] **Step 2: Update `backend/src/scoring/services/scoring-access-scope.ts`**
  - Replace `getUserOrganizationScope` body with `resolveUserOrganizationScope(user, this.programModel, this.facultyModel)`.
  - In `getRuleSetScopeFilter(user)`: **remove** `{ canAnyoneEdit: true }` and `{ canAnyoneComment: true }` from `$or` so visibility strictly follows `publicationScope` + ownership + explicit collaborator invite (`editorCodes` / `commenterCodes` / `allowedCoordinatorIds`) + `programLinkedRuleSetIds`.
  - Update `canManageRuleSet(user, ruleSet, userOrgScope?)`: evaluate `evaluateRuleSetPermissions(user, ruleSet, { isWithinPublicationScope })` and return `perms.canEdit` (removing the old implicit same-major and program-linked manage bypasses).
  - Update `canCollaborateRuleSet(user, ruleSet, userOrgScope?)`: evaluate `evaluateRuleSetPermissions(user, ruleSet, { isWithinPublicationScope })` and return `perms.canComment`.
  - Update `isRuleSetManageableByUser(user, ruleSet, userOrgScope?)`: resolve `userOrgScope` if omitted (`await this.getUserOrganizationScope(user)` when needed for `canAnyoneEdit` on collaborative roles) and return `this.canManageRuleSet(user, ruleSet, resolvedScope)` (removing the old owner-same-faculty/major lookup bypass).
  - Update `resolveAccessScope`: return `'SYSTEM'` for admin, `'OWN'` for owner, `'DELEGATED'` when `canManage` is true, `'PROGRAM_ASSIGNED'` when not managing but `programLinkedRuleSetIds?.has(ruleSet._id)`, else `'VIEW_ONLY'`.

- [ ] **Step 3: Thread `userOrgScope` through `RuleSetsRead` and `ScoringVersions`**
  - In `backend/src/scoring/services/scoring-rule-sets-read.ts` (`listRuleSets` and `getRuleSet`): call `const userOrgScope = await this.accessScope.getUserOrganizationScope(user)` once and pass `userOrgScope` into `canManageRuleSet`, `canCollaborateRuleSet`, `isRuleSetManageableByUser`, and `resolveAccessScope`. Ensure `listRuleSets` projects `publicationScope` (already projected).
  - In `backend/src/scoring/services/scoring-versions.ts` (`listVersions`, `listCriteria`, `getVersionUsage` — wherever `canCollaborateRuleSet` / `isRuleSetManageableByUser` is called): resolve `userOrgScope` once and pass it to both helpers so draft visibility accurately reflects scoped commenting/editing.
  - Check `backend/src/scoring/scoring.service.ts:388-397`: update the private `canManageRuleSet` passthrough signature if needed so types compile cleanly.

- [ ] **Step 4: Update backend tests for Task 2**
  - In `backend/src/scoring/services/scoring-rule-sets-write.spec.ts`: add a `createRuleSet` test asserting `ruleSetModel.create` receives `canAnyoneComment: true` and `canAnyoneEdit: false`.
  - In `backend/src/scoring/scoring.program-authorization.spec.ts`: update the second test to assert that a `KSTN_PROGRAM_COORDINATOR` linked only via `programIds` (not owner, not editor, `canAnyoneEdit: false`) gets `canManageRuleSet === false`, while `getProgramLinkedRuleSetIds` still returns `rule-set-1` for visibility; also assert an editor or in-scope `canAnyoneEdit: true` coordinator gets `canManageRuleSet === true`, and `getRuleSetScopeFilter` omits `{ canAnyoneComment: true }` / `{ canAnyoneEdit: true }`.

- [ ] **Step 5: (When user requests verification) Run Jest on Task 2 specs**
  Run: `cd backend && npx jest src/scoring/services/scoring-rule-sets-write.spec.ts src/scoring/scoring.program-authorization.spec.ts`
  Expected: PASS.

---

### Task 3: Backend Sharing, Comments & Share-User Search Enforcement

**Files:**
- Modify: `backend/src/users/users.service.ts:1334-1378`
- Modify: `backend/src/scoring/services/scoring-sharing.service.ts:1-409`
- Modify: `backend/src/scoring/services/scoring-comments.service.ts:1-230`
- Test: `backend/src/users/users.service.spec.ts`, `backend/src/scoring/services/scoring-sharing.service.spec.ts`, `backend/src/scoring/services/scoring-sharing-collaborators.spec.ts`

**Interfaces:**
- Consumes: `COLLABORATIVE_SCORING_ROLES`, `isCollaborativeScoringUser`, `evaluateRuleSetPermissions`, `RuleSetPermissions` (Task 1); `resolveUserOrganizationScope`, `isUserWithinPublicationScope` (Task 1).
- Produces:
  - `RuleSetCollaborator`: `{ id: string; institutionalCode: string; name: string; email: string; role: 'EDITOR' | 'COMMENTER' }`
  - `RuleSetSharingResponse`: adds `publicationScope: PublicationScope`, `managingDepartment?: string`, `majorCode?: string`, `majorName?: string`, `currentUserPermissions: RuleSetPermissions`
  - `GET /users/search-share` restricted to `role: { $in: ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR'] }`

- [ ] **Step 1: Restrict `UsersService.searchShareUsers` in `backend/src/users/users.service.ts`**
  Change query filter from `role: { $ne: 'STUDENT' }` to `role: { $in: ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR'] }`.

- [ ] **Step 2: Upgrade `ScoringSharingService` in `backend/src/scoring/services/scoring-sharing.service.ts`**
  - Add optional-friendly `@InjectModel(ProgramEntity.name)` and `@InjectModel(FacultyEntity.name)` constructor params (placed after `access` as optional parameters with `?` so existing unit tests or mocks without those models stay clean while NestJS injects both via `ScoringModule`!).
  - In `getSharing(ruleSetId, user)`:
    - Compute `orgScope = await resolveUserOrganizationScope(user, this.programModel, this.facultyModel)` and `isWithinPublicationScope = isUserWithinPublicationScope(orgScope, ruleSet)`.
    - Compute `currentUserPermissions = this.access.evaluateRuleSetPermissions(user, ruleSet, { isWithinPublicationScope })`.
    - Return only `EDITOR` and `COMMENTER` in `collaborators` (omit `VIEWER` rows and `viewerCodes: []`).
    - Include `publicationScope: ruleSet.publicationScope ?? PublicationScope.DEPARTMENT`, `managingDepartment: ruleSet.managingDepartment`, `majorCode: ruleSet.majorCode`, `majorName: ruleSet.majorName`, and `currentUserPermissions` in the returned `RuleSetSharingResponse`.
  - In `updateSharing(ruleSetId, dto, user)`:
    - Reject with `BadRequestException('Bộ tiêu chí chỉ hỗ trợ cấp quyền Bình luận hoặc Chỉnh sửa; quyền xem được quy định theo phạm vi công bố.')` if `dto.collaborators?.some((c) => c.role === 1)` or `(dto.viewerCodes?.length ?? 0) > 0`.
    - Normalize target editor & commenter codes (trim, drop empty, drop owner's `institutionalCode` if present, deduplicate with `EDITOR` taking precedence over `COMMENTER`).
    - When `editorCodes` / `commenterCodes` / `collaborators` is provided and non-empty, query `this.authUserModel.find({ institutionalCode: { $in: allTargetCodes } })` and assert every target code exists and has `role` in `COLLABORATIVE_SCORING_ROLES`; otherwise throw `BadRequestException('Chỉ có thể chia sẻ quyền Bình luận hoặc Chỉnh sửa cho Chủ nhiệm ngành và Người phụ trách chương trình.')`.
    - Always persist `viewerCodes = []` and `allowedCoordinatorIds` with only roles `3` and `2`.
    - Normalize `canAnyoneEdit` / `canAnyoneComment`: if `ruleSet.canAnyoneEdit === true`, force `ruleSet.canAnyoneComment = true`.
  - In `createAccessRequest(ruleSetId, dto, user)`:
    - Keep `STUDENT` check; add check rejecting any non-admin user where `!isCollaborativeScoringUser(user)` with `ForbiddenException('Chỉ Chủ nhiệm ngành và Người phụ trách chương trình mới có thể yêu cầu quyền bình luận hoặc chỉnh sửa.')`.

- [ ] **Step 3: Enforce scope in `ScoringCommentsService` (`backend/src/scoring/services/scoring-comments.service.ts`)**
  - Inject `@InjectModel(ProgramEntity.name)` and `@InjectModel(FacultyEntity.name)` (optional trailing constructor params for backward-compatible unit instantiation).
  - Add helper `assertCanCommentWithScope(user, ruleSet)` calling `resolveUserOrganizationScope` + `isUserWithinPublicationScope` and passing `{ isWithinPublicationScope }` to `this.access.assertRuleSetCommenter(user, ruleSet, { isWithinPublicationScope })`; invoke in `createComment`, `replyComment`, and `toggleResolveComment`.
  - In `listComments`: after `assertRuleSetViewer(user)`, verify the user is either `SYSTEM_ADMINISTRATOR` / `SCHOOL_LEADERSHIP` / Owner / explicitly listed in `editorCodes` / `commenterCodes` / `allowedCoordinatorIds` OR `isUserWithinPublicationScope(orgScope, ruleSet)` (otherwise throw `NotFoundException('Bộ tiêu chí không tồn tại trong phạm vi của bạn.')`).

- [ ] **Step 4: Update Task 3 backend unit tests**
  - `backend/src/users/users.service.spec.ts`: update `searchShareUsers` expectation to assert `role: { $in: ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR'] }`.
  - `backend/src/scoring/services/scoring-sharing.service.spec.ts` & `scoring-sharing-collaborators.spec.ts`:
    - Add `role: 'MAJOR_HEAD'` / `'KSTN_PROGRAM_COORDINATOR'` to mocked collaborator users.
    - Assert `getSharing` returns `publicationScope`, `managingDepartment`, `majorCode`, `majorName`, `currentUserPermissions`, and excludes legacy `VIEWER` entries.
    - Assert `updateSharing` rejects `role: 1` / non-empty `viewerCodes` and rejects read-only roles (e.g., `FACULTY_ADMINISTRATOR`, `SCHOOL_LEADERSHIP`) with `BadRequestException`.
    - Assert `updateSharing` strips owner code, deduplicates editor > commenter, and forces `canAnyoneComment = true` when `canAnyoneEdit = true`.
    - Assert `createAccessRequest` rejects read-only roles (`FACULTY_ADMINISTRATOR`, `SCHOOL_LEADERSHIP`) with `ForbiddenException`.

- [ ] **Step 5: (When user requests verification) Run Jest on Task 3 specs**
  Run: `cd backend && npx jest src/users/users.service.spec.ts src/scoring/services/scoring-sharing.service.spec.ts src/scoring/services/scoring-sharing-collaborators.spec.ts`
  Expected: PASS.

---

### Task 4: Frontend Scoped Share Modal Remake (Drive M3 + Dark Mode + `< 500` lines)

**Files:**
- Modify: `frontend/src/features/scoring/types/scoring-sharing.types.ts:1-75`
- Create: `frontend/src/features/scoring/components/scoring-criteria/dialogs/use-rule-set-share-modal.ts`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/dialogs/scoring-rule-set-share-modal.tsx`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/dialogs/scoring-rule-set-share-sections.tsx`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/dialogs/scoring-rule-set-share-add-view.tsx`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/dialogs/scoring-rule-set-share-help-modal.tsx`
- Test: `frontend/src/features/scoring/components/scoring-criteria/dialogs/scoring-rule-set-share-modal.test.tsx`

**Interfaces:**
- Consumes: Backend `RuleSetSharingResponse` (Task 3), `Button` (`@/components/ui/button`), `AnchoredFloatingPortal`, `DriveDropdown`.
- Produces:
  - `CollaboratorRole = 'EDITOR' | 'COMMENTER'`
  - `CurrentUserRuleSetPermissions` interface on `RuleSetSharingInfo`
  - `ScopeGeneralAccessMode = 'RESTRICTED' | 'IN_SCOPE'`
  - `ScoringRuleSetShareModal` (same external props: `{ ruleSetId, isOpen, onClose, canManageSharing }`, strictly `< 280` lines)

- [ ] **Step 1: Update `frontend/src/features/scoring/types/scoring-sharing.types.ts`**
  - Export `CollaboratorRole = 'EDITOR' | 'COMMENTER'`, `CurrentUserRuleSetPermissions`, and `ScopeGeneralAccessMode = 'RESTRICTED' | 'IN_SCOPE'`.
  - Update `CollaboratorItem.role` to `CollaboratorRole`.
  - Add `publicationScope?: PublicationScope`, `managingDepartment?: string`, `majorCode?: string`, `majorName?: string`, and `currentUserPermissions?: CurrentUserRuleSetPermissions` to `RuleSetSharingInfo`.
  - Update `CollaboratorPermissionItem.role` to `2 | 3` and omit `viewerCodes` from active usage (keep optional only if needed by existing tests, or remove cleanly).

- [ ] **Step 2: Create `use-rule-set-share-modal.ts` hook (`< 260` lines)**
  Extract all state, debounced `searchShareUsers` (filtering out owner and existing collaborators), Escape-key + body-scroll lock, `handleSelectUser`, `handleAddCollaborators(users, role: CollaboratorRole, message?, notify?)`, `handleRoleChange(code, role: CollaboratorRole | 'REMOVE')`, `handleGeneralAccessModeChange(mode)` (switching to `'IN_SCOPE'` defaults `generalRole` to `'COMMENTER'`), `handleCopyLink`, `handleSaveAndClose` (computes `canAnyoneEdit = mode === 'IN_SCOPE' && generalRole === 'EDITOR'`, `canAnyoneComment = mode === 'IN_SCOPE'`), and `handleReviewRequest`. Also compute human-readable `scopeDisplayLabel` (e.g., `"Ngành Kỹ thuật Phần mềm"`, `"Khoa Công nghệ Thông tin"`, `"Toàn trường"`).

- [ ] **Step 3: Remake `scoring-rule-set-share-modal.tsx`, `scoring-rule-set-share-sections.tsx`, `scoring-rule-set-share-add-view.tsx`, and `scoring-rule-set-share-help-modal.tsx`**
  - **`scoring-rule-set-share-modal.tsx`:** Keep `< 260` lines; Drive M3 rounded-3xl container with full `dark:*` tokens; remove dead `SETTINGS` icon button & `ScoringRuleSetShareSettingsView` wiring; display concise `Phạm vi hiển thị: ...` pill under the rule-set title; show role label (`Chủ nhiệm ngành` / `Người phụ trách`) inside search autocomplete rows; use Drive M3 `Button` (`variant="drive-outline"` / `"drive-primary"`, `shape="pill"`).
  - **`scoring-rule-set-share-sections.tsx`:**
    - `ShareCollaboratorsList`: heading `"Những người có quyền tương tác"`; dropdown options strictly `['COMMENTER' ("Người bình luận"), 'EDITOR' ("Người chỉnh sửa"), 'REMOVE' ("Xóa quyền")]` (no `'VIEWER'`).
    - `ShareGeneralAccessSection`: heading `"Quyền chung trong phạm vi"`; mode dropdown has `'RESTRICTED'` (`"Chỉ người được thêm"`, `Lock` icon) and `'IN_SCOPE'` (`"Tất cả mọi người trong phạm vi"`, `Users` icon); when `'IN_SCOPE'`, right dropdown has strictly `'COMMENTER'` (`"Bình luận"`) and `'EDITOR'` (`"Chỉnh sửa"`); dynamic description explains exact `scopeDisplayLabel` and notes that read-only roles (BGH, PĐT, Lãnh đạo/Giáo vụ Khoa) remain view-only.
  - **`scoring-rule-set-share-add-view.tsx`:** Default `role` to `'COMMENTER'`; dropdown options strictly `['COMMENTER' ("Người bình luận"), 'EDITOR' ("Người chỉnh sửa")]`; remove Settings icon button; full `dark:*` tokens; show role badge in search results.
  - **`scoring-rule-set-share-help-modal.tsx`:** Rewrite help text to explain (1) Visibility by `publicationScope`, (2) Direct sharing with `MAJOR_HEAD` / `KSTN_PROGRAM_COORDINATOR` (including outside scope), (3) General in-scope permission defaulting to `Bình luận` and excluding read-only roles.

- [ ] **Step 4: Update `scoring-rule-set-share-modal.test.tsx`**
  Update existing test suite and add cases asserting:
  - Displays publication scope pill (`Cấp Khoa / Viện · Khoa Công nghệ Thông tin`).
  - Does NOT render `"Người xem"` or the Settings button.
  - Displays `"Quyền chung trong phạm vi"` and `"Tất cả mọi người trong phạm vi"` when `canAnyoneComment: true`.
  - Switching mode from `"Chỉ người được thêm"` → `"Tất cả mọi người trong phạm vi"` defaults to `COMMENTER`, and switching to `EDITOR` saves `{ canAnyoneEdit: true, canAnyoneComment: true }`.
  - Removing a collaborator omits them from `editorCodes` / `commenterCodes` on save.

- [ ] **Step 5: (When user requests verification) Run Vitest on Share Modal test**
  Run: `cd frontend && npx vitest run src/features/scoring/components/scoring-criteria/dialogs/scoring-rule-set-share-modal.test.tsx`
  Expected: PASS.

---

### Task 5: Frontend Detail View & Request-Access Permission Wiring

**Files:**
- Modify: `frontend/src/features/scoring/components/scoring-criteria/dialogs/request-access-dialog.tsx`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/views/rule-set-detail/use-rule-set-detail.ts`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/views/rule-set-detail/rule-set-detail-header.tsx`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/views/rule-set-detail/rule-set-detail-view.tsx`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/views/rule-set-detail/rule-set-detail-modals.tsx`
- Test: `frontend/src/features/scoring/components/scoring-criteria/views/scoring-criteria-view.test.tsx`, `frontend/src/features/scoring/components/scoring-criteria/views/rule-set-detail/rule-set-detail-view.test.tsx`

**Interfaces:**
- Consumes: `CurrentUserRuleSetPermissions` on `RuleSetSharingInfo` (Task 4).
- Produces:
  - `RequestAccessDialogProps`: adds optional `alreadyCanComment?: boolean`
  - `RuleSetDetailVM`: exposes `canRequestAccess` and `canManageSharing` derived from `sharingInfo.currentUserPermissions`

- [ ] **Step 1: Update `RequestAccessDialog` (`request-access-dialog.tsx`)**
  Add `alreadyCanComment?: boolean` prop: when `true`, default `requestType` to `'EDIT'`, display only the `Người chỉnh sửa` option (or clearly show the user already has comment access and is requesting edit access), and style cleanly with Drive M3 pill buttons + dark mode tokens.

- [ ] **Step 2: Wire `currentUserPermissions` in `use-rule-set-detail.ts`**
  - Define `isCollaborativeRole = Boolean(user?.roleCodes?.some((r) => r === 'MAJOR_HEAD' || r === 'KSTN_PROGRAM_COORDINATOR'))`.
  - When `sharingInfo?.currentUserPermissions` is present (all real API calls), derive `isOwner`, `canEditRuleSet`, `canCommentRuleSet`, `canManageSharing`, and `canRequestAccess` directly from `sharingInfo.currentUserPermissions`.
  - When `sharingInfo` exists without `currentUserPermissions` (legacy test mocks), compute fallback strictly respecting `isCollaborativeRole` (so read-only roles NEVER get `canEdit`, `canComment`, or `canRequestAccess`).
  - Keep `canShareRuleSet` true for Owner, Admin, or explicit Editors (`canManageSharing` remains `Owner || Admin`, matching backend `assertOwnerOrAdmin`).

- [ ] **Step 3: Update `rule-set-detail-header.tsx`, `rule-set-detail-view.tsx`, and `rule-set-detail-modals.tsx`**
  - `rule-set-detail-header.tsx`: show the amber request-access pill ONLY when `!isSystemTemplate && selectedRuleSet && !canShareRuleSet && canRequestAccess`; label it `"Yêu cầu quyền chỉnh sửa"` (mobile `"Xin quyền sửa"`) when `canCommentRuleSet` is true, else `"Yêu cầu quyền truy cập"`.
  - `rule-set-detail-view.tsx`: for read-only roles (`!canEditRuleSet && !canCommentRuleSet && !canRequestAccess`), show a concise neutral/subtle read-only notice (`"Bạn đang xem bộ tiêu chí theo phạm vi công bố (chỉ xem)."`) without suggesting they request edit/comment permissions.
  - `rule-set-detail-modals.tsx`: pass `canManageSharing={canManageSharing}` to `ScoringRuleSetShareModal` and `alreadyCanComment={canCommentRuleSet}` to `RequestAccessDialog`.

- [ ] **Step 4: Update `scoring-criteria-view.test.tsx` & `rule-set-detail-view.test.tsx`**
  - Keep both files strictly under 500 lines.
  - Add tests in `rule-set-detail-view.test.tsx` verifying:
    1. A `SCHOOL_LEADERSHIP` / `FACULTY_ADMINISTRATOR` user with `currentUserPermissions: { isOwner: false, canEdit: false, canComment: false, canManageSharing: false, canRequestAccess: false }` sees neither `Chỉnh sửa` nor `Yêu cầu quyền truy cập`.
    2. A `MAJOR_HEAD` in-scope commenter with `{ isOwner: false, canEdit: false, canComment: true, canManageSharing: false, canRequestAccess: true }` sees `"Yêu cầu quyền chỉnh sửa"` and the comment-mode banner.

- [ ] **Step 5: (When user requests verification) Run Vitest on Detail View tests**
  Run: `cd frontend && npx vitest run src/features/scoring/components/scoring-criteria/views/scoring-criteria-view.test.tsx src/features/scoring/components/scoring-criteria/views/rule-set-detail/rule-set-detail-view.test.tsx`
  Expected: PASS.
