# Program talentedEngineerYear Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make a Program the single source of its current talented-engineer year, initially `1`, and allow authorized staff to advance it manually.

**Architecture:** `Program.talentedEngineerYear` is a live, shared value for its cohort. A no-body increment endpoint performs the atomic update and audit in the existing Programs repository; old enrollment year fields remain historical only. The Program detail page reuses its existing role/scope capability and query invalidation pattern.

**Tech Stack:** NestJS, Mongoose transactions, MongoDB, React, TanStack Query, TypeScript.

**Spec:** `docs/superpowers/specs/2026-09-08-program-talented-engineer-year-design.md`

## Global Constraints

- `talentedEngineerYear` is a Program-owned integer with minimum `1` and default `1`.
- The client never supplies an initial year or an arbitrary target year.
- The increment is the only supported advancement mechanism; no scheduler and no promotion-cycle side effect.
- Permit System Administrator globally, scoped Major Heads, and Program-assigned KSTN Program Coordinators.
- Preserve legacy KSTN-year values as historical data; do not delete or migrate their values.
- Preserve unrelated dirty work; use `pnpm.cmd` for checks and do not start servers or run broad test suites.

---

## File structure

| File | Responsibility |
| --- | --- |
| `backend/src/programs/schemas/program.schema.ts` | Persist the live Program year. |
| `backend/src/programs/programs.controller.ts` | Expose the increment route under existing `PROGRAM_UPDATE` authorization. |
| `backend/src/programs/programs.service.ts` | Enforce role and scope before delegation to persistence. |
| `backend/src/programs/programs.repository.ts` | Atomically increment and audit the Program year. |
| `backend/src/migrations/backfill-program-talented-engineer-year.ts` | Backfill absent Program values to `1`. |
| `backend/src/enrollments/*.ts`, `backend/src/cycles/program-cycles.service.ts` | Stop promotion publication from updating legacy enrollment years. |
| `frontend/src/features/programs/{types,api,hooks,components}/...` | Type, call, and display/update the Program year. |

### Task 1: Persist and expose the Program year

**Files:**
- Modify: `backend/src/programs/schemas/program.schema.ts`
- Modify: `backend/src/programs/programs.repository.ts`
- Modify: `backend/src/programs/programs.service.ts`
- Modify: `backend/src/programs/programs.controller.ts`
- Modify: `backend/src/programs/programs.repository.spec.ts`
- Modify: `backend/src/programs/programs.service.spec.ts`

**Interfaces:**
- Produces: `PATCH /programs/:id/talented-engineer-year/increment` protected by `PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR`.
- Produces: `ProgramsRepository.incrementTalentedEngineerYear(id, user)`.

- [ ] **Step 1: Write the repository regression test**

Add a test that mocks `findOneAndUpdate` to return `{ _id: programId, talentedEngineerYear: 2 }`, calls `incrementTalentedEngineerYear`, and asserts the repository writes:

```ts
{ $inc: { talentedEngineerYear: 1 } }
```

with `returnDocument: 'after'` and creates one `PROGRAM` audit record whose states are `{ talentedEngineerYear: 1 }` and `{ talentedEngineerYear: 2 }`.

- [ ] **Step 2: Run the focused test and verify it fails**

Run: `pnpm.cmd test -- programs/programs.repository.spec.ts --runInBand`

Expected: failure because `incrementTalentedEngineerYear` does not exist.

- [ ] **Step 3: Add the minimal backend implementation**

Add the schema property:

```ts
@Prop({ default: 1, min: 1, required: true, type: Number })
talentedEngineerYear!: number;
```

Implement the repository method inside its existing transaction. Use one `findOneAndUpdate` with `$inc`, derive the old value as `updated.talentedEngineerYear - 1`, and write the audit record in that transaction. Return the updated document. Add the controller route with `@RequirePermission('PROGRAM_UPDATE')`; no DTO is needed because the route has no body. In the service, load the Program, return `404` when absent or outside scope, allow System Administrator, an in-major Major Head, or an assigned coordinator, then return only `{ id, talentedEngineerYear }`.

- [ ] **Step 4: Add service authorization tests**

Extend `programs.service.spec.ts` to prove the scoped Major Head, assigned coordinator, and System Administrator call the repository; prove an unassigned coordinator is rejected and the repository is not called.

- [ ] **Step 5: Run focused backend tests**

Run: `pnpm.cmd test -- programs/programs.repository.spec.ts programs/programs.service.spec.ts --runInBand`

Expected: PASS.

### Task 2: Make Program the only live year source

**Files:**
- Modify: `backend/src/enrollments/enrollments.service.ts`
- Modify: `backend/src/enrollments/enrollments.repository.ts`
- Modify: `backend/src/cycles/program-cycles.service.ts`
- Modify: `backend/src/enrollments/enrollments.service.spec.ts`

**Interfaces:**
- Consumes: Program year from Task 1.
- Produces: Promotion publication changes enrollment status/history only; it never changes `currentKstnYear`.

- [ ] **Step 1: Write the failing promotion regression**

Change the existing promotion test so publishing a `PROMOTED` result asserts the enrollment remains at its original `currentKstnYear` and `advanceEnrollment` is never called.

- [ ] **Step 2: Run the focused test and verify it fails**

Run: `pnpm.cmd test -- enrollments/enrollments.service.spec.ts --runInBand`

Expected: failure because promotion currently calls `advanceEnrollment`.

- [ ] **Step 3: Remove the live enrollment-year mutation**

Remove `targetKstnYear` from the promotion outcome passed to `EnrollmentsService`, delete the `advanceEnrollment` call and repository method, and record `null` for legacy progression-year values. Keep the schema fields and existing stored values untouched.

- [ ] **Step 4: Run the focused test and typecheck**

Run: `pnpm.cmd test -- enrollments/enrollments.service.spec.ts --runInBand`

Run: `pnpm.cmd exec tsc --noEmit`

Expected: PASS for the focused test and no TypeScript errors.

### Task 3: Backfill only missing Program values

**Files:**
- Create: `backend/src/migrations/backfill-program-talented-engineer-year.ts`
- Modify: `backend/package.json`

**Interfaces:**
- Consumes: MongoDB `programs` documents.
- Produces: A named migration command that writes `{ talentedEngineerYear: 1 }` only where the field is absent.

- [ ] **Step 1: Implement the idempotent migration**

Follow the repository's existing standalone migration connection pattern. Run:

```ts
await db.collection('programs').updateMany(
  { talentedEngineerYear: { $exists: false } },
  { $set: { talentedEngineerYear: 1 } },
);
```

Register it as `migrate:program-talented-engineer-year` in `backend/package.json`. Print only matched and modified counts; never print the database URI.

- [ ] **Step 2: Verify migration compilation without running it against MongoDB**

Run: `pnpm.cmd exec tsc --noEmit`

Expected: PASS. Do not execute the migration without an explicitly selected target database and backup confirmation.

### Task 4: Surface the Program year in the UI

**Files:**
- Modify: `frontend/src/features/programs/types/programs.types.ts`
- Modify: `frontend/src/features/programs/api/programs.api.ts`
- Modify: `frontend/src/features/programs/components/program-detail-view.tsx`
- Modify: `frontend/src/features/programs/components/programs-view.tsx`

**Interfaces:**
- Consumes: `PATCH /programs/:id/talented-engineer-year/increment`.
- Produces: management-facing Program views with `talentedEngineerYear` and an authorized increment action.

- [ ] **Step 1: Extend the frontend Program contract and API**

Add `talentedEngineerYear: number` to `ProgramSummary` and `CreatedProgram`. Add:

```ts
export async function incrementTalentedEngineerYear(programId: string) {
  return (await apiClient.patch<{ id: string; talentedEngineerYear: number }>(
    `/programs/${programId}/talented-engineer-year/increment`,
  )).data;
}
```

- [ ] **Step 2: Add the smallest management UI action**

In `program-detail-view.tsx`, reuse the existing `canManageClasses` capability because it already expresses the three approved roles and scopes. Add a mutation that calls the new API, invalidates `programQueryKeys.detail(programId)` and `programQueryKeys.all`, and uses existing success/error notification helpers. Render the current `Năm Kỹ sư tài năng` and a confirmation-protected increment button only when that capability is true.

- [ ] **Step 3: Display the field in the Program list**

Add the same read-only year label to `programs-view.tsx`; no new filter, state, or configuration form is needed.

- [ ] **Step 4: Verify the frontend contract**

Run: `pnpm.cmd exec tsc --noEmit` from `frontend`

Expected: PASS and no create request contains a KSTN-duration field.

### Task 5: Final integration verification

**Files:**
- Modify: only files required by Tasks 1-4.

- [ ] **Step 1: Review the final diff**

Confirm every changed line implements the approved Program-owned-year flow; remove unused imports, old live enrollment-year calls, and any duplicated role check.

- [ ] **Step 2: Run repository checks**

Run: `pnpm.cmd exec tsc --noEmit` and `pnpm.cmd build` from `backend`; run `pnpm.cmd exec tsc --noEmit` and `pnpm.cmd build` from `frontend`; then run `git diff --check`.

Expected: all commands succeed. Report the migration as intentionally unrun unless an authorized target database was supplied.
