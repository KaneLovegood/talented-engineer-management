# Per-Class Student Capacity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow every KSTN class to define and edit its own maximum student count from Program creation onward.

**Architecture:** Make `ProgramClass.capacity` the capacity used by creation, class management, admission assignment, manual class moves, and total-capacity calculations. Backfill existing classes from the legacy `Program.studentsPerClass` value and retain that value only as a temporary read fallback so deployment does not depend on migration timing.

**Tech Stack:** NestJS, Mongoose, class-validator, Jest, Next.js, React, TanStack Query, TypeScript.

**Spec:** `docs/for_agents/KSTN_Agent_Spec_EN.md` plus the user-confirmed rules in this conversation: capacity is configured per class during Program creation and class creation; reducing capacity below the active enrollment count is rejected.

## Global Constraints

- Preserve the current Program/Class permissions, organizational scoping, System Administrator reason requirement, and audit behavior.
- Use `capacity` as the single new field name in backend and frontend contracts.
- Capacity must be an integer greater than or equal to 1.
- Reject a capacity below the class's active `memberCount`; never remove or move students implicitly.
- Do not add a dependency or a parallel capacity service.
- Do not modify the unrelated dirty file `frontend/src/features/admission-cycles/components/admission-cycles-view.tsx`.
- Do not commit, push, or run a database-writing migration unless the user explicitly authorizes it.

---

## Backend

### Task 1: Move the capacity contract onto ProgramClass

**Files:**
- Modify: `backend/src/program-classes/schemas/program-class.schema.ts`
- Modify: `backend/src/programs/dto/create-program.dto.ts`
- Modify: `backend/src/program-classes/dto/create-program-class.dto.ts`
- Modify: `backend/src/program-classes/dto/update-program-class.dto.ts`
- Modify: `backend/src/programs/programs.service.ts`
- Modify: `backend/src/programs/programs.repository.ts`
- Modify: `backend/src/program-classes/program-classes.service.ts`
- Modify: `backend/src/program-classes/program-classes.repository.ts`
- Test: `backend/src/programs/programs.service.spec.ts`
- Test: `backend/src/programs/programs.repository.spec.ts`
- Test: `backend/src/program-classes/program-classes.service.spec.ts`

**Interfaces:**
- `CreateProgramDto.classes: Array<{ code: string; capacity: number }>`
- `CreateProgramClassDto.capacity: number`
- `UpdateProgramClassDto.capacity?: number`
- `ProgramClassRecord.capacity: number`
- `GET /programs/:programId/classes` returns `capacity` beside `memberCount`, resolving an unmigrated class from its parent Program's legacy `studentsPerClass`.

- [ ] **Step 1: Write failing DTO/service/repository tests**

Cover distinct capacities in one Program, required positive-integer validation, persistence on Program creation and class creation, audit before/after state, successful capacity update, and rejection below the class's active enrollment count:

```ts
classes: [
  { code: 'DHKTPM21AKSTN', capacity: 25 },
  { code: 'DHKTPM21BKSTN', capacity: 32 },
]
```

The rejection contract is:

```ts
{
  code: 'PROGRAM_CLASS_CAPACITY_BELOW_ENROLLMENT',
  memberCount: 26,
  requestedCapacity: 25,
}
```

- [ ] **Step 2: Run the focused tests and verify RED**

From `backend`:

```powershell
pnpm.cmd test -- programs.service.spec.ts programs.repository.spec.ts program-classes.service.spec.ts --runInBand
```

- [ ] **Step 3: Implement the minimum schema and DTO changes**

Add `capacity` to `ProgramClassEntity` with numeric integer/minimum validation. Move Program creation input from top-level `studentsPerClass` to each nested class. Require capacity when creating a standalone class and allow it in the existing class PATCH.

- [ ] **Step 4: Persist and expose the per-class value**

Pass each submitted `{ code, capacity }` through `ProgramsService.createProgram()` and the existing transactional `ProgramsRepository.createProgram()`. Extend class create/update/list records without adding a new endpoint. For an unmigrated class returned by the list endpoint only, resolve `capacity` from its parent Program's legacy `studentsPerClass`. Include `capacity` in existing audit snapshots.

- [ ] **Step 5: Guard capacity reductions**

In `ProgramClassesService.updateClass()`, reuse `countEnrollmentsInClass(classId)` when `capacity` is supplied. Throw the 409 contract above before updating if the requested value is smaller. Keep code/name-only updates unchanged.

- [ ] **Step 6: Run the focused tests and verify GREEN**

Run the Step 2 command again.

### Task 2: Backfill existing ProgramClass records safely

**Files:**
- Create: `backend/src/migrations/backfill-program-class-capacities.ts`
- Modify: `backend/package.json`

**Interfaces:**
- Produces script: `pnpm migrate:program-class-capacities`
- Reads legacy `programs.studentsPerClass` only for classes whose `capacity` is absent.

- [ ] **Step 1: Implement an idempotent preflight-first migration**

Load classes missing `capacity`, match each to its Program, and validate every fallback before writing. If any Program is missing or has no positive integer `studentsPerClass`, print the affected IDs and exit non-zero without updating records.

- [ ] **Step 2: Backfill with one bulk update after preflight passes**

Set each missing `ProgramClass.capacity` to its parent Program's legacy value. Existing per-class capacities must never be overwritten. Print scanned, updated, and skipped counts.

- [ ] **Step 3: Register but do not execute the migration**

Add:

```json
"migrate:program-class-capacities": "tsx src/migrations/backfill-program-class-capacities.ts"
```

Execution requires separate user authorization because it writes production data.

### Task 3: Use per-class capacity in admission and class moves

**Files:**
- Modify: `backend/src/enrollments/enrollments.repository.ts`
- Modify: `backend/src/enrollments/enrollments.service.ts`
- Modify: `backend/src/enrollments/enrollments.service.spec.ts`
- Modify: `backend/src/program-classes/program-classes.service.ts`
- Modify: `backend/src/program-classes/program-classes.service.spec.ts`

**Interfaces:**
- `findAdmissionClass()` returns `classes: Array<{ classId: string; capacity: number; memberCount: number }>`.
- Full target classes and admission shortages use existing error code `PROGRAM_CLASS_CAPACITY_EXCEEDED`.

- [ ] **Step 1: Write failing enrollment tests for unequal capacities**

Cover code-sorted assignment skipping a full smaller class, assignment into the next class, and summed availability:

```ts
classes: [
  { classId: 'class-a', capacity: 1, memberCount: 1 },
  { classId: 'class-b', capacity: 3, memberCount: 1 },
]
```

Expected available seats are `2`, not `classes.length * one shared limit`.

- [ ] **Step 2: Write failing move tests**

Cover moving into a class with an available seat, rejecting a full target class, removing an enrollment from a class, and preserving the existing stale `expectedClassId` conflict behavior.

- [ ] **Step 3: Run and verify RED**

From `backend`:

```powershell
pnpm.cmd test -- enrollments.service.spec.ts program-classes.service.spec.ts --runInBand
```

- [ ] **Step 4: Replace shared-limit calculations**

Select `capacity` with each class in `EnrollmentsRepository.findAdmissionClass()`. During the transition, resolve a missing class value from the parent Program's legacy `studentsPerClass`; return `PROGRAM_CLASS_NOT_CONFIGURED` if neither is valid. Update assignment and available-seat sums to use each item's capacity.

- [ ] **Step 5: Enforce capacity before a manual move**

When `input.classId` targets another class, load its `capacity` and active enrollment count before calling the existing conditional move. Reject a full target with:

```ts
{ code: 'PROGRAM_CLASS_CAPACITY_EXCEEDED', availableSeats: 0, requiredSeats: 1 }
```

Do not capacity-check removal to `null`.

- [ ] **Step 6: Run and verify GREEN**

Run the Step 3 command again.

### Task 4: Derive admission-cycle quota suggestions from total class capacity

**Files:**
- Modify: `backend/src/cycles/program-cycles.service.ts`
- Modify: `backend/src/cycles/program-cycles.service.spec.ts`
- Modify: `backend/src/programs/programs.repository.ts`
- Modify: `backend/src/programs/programs.service.ts`
- Modify: `backend/src/programs/programs.service.spec.ts`

**Interfaces:**
- Cycle creation option `targetStudentCount` equals `sum(ProgramClass.capacity)`.
- Program summaries expose `totalClassCapacity: number` for existing dashboard consumers.
- Remove `studentsPerClass` from the cycle creation option after the frontend consumer is updated.

- [ ] **Step 1: Write the failing aggregate test**

For class capacities `25` and `32`, assert `targetStudentCount === 57`.

- [ ] **Step 2: Run and verify RED**

From `backend`:

```powershell
pnpm.cmd test -- program-cycles.service.spec.ts programs.service.spec.ts --runInBand
```

- [ ] **Step 3: Aggregate capacities by Program**

Replace the current class-count multiplication with a `program_classes` aggregation that sums each class capacity. Use the Program legacy value only for unmigrated class records so rolling deployment remains readable.

- [ ] **Step 4: Expose the same total in Program summaries**

Add one repository query that returns class capacities grouped by `programId`, then let `ProgramsService.listPrograms()` expose `totalClassCapacity`. For an unmigrated class only, substitute its parent Program's legacy `studentsPerClass` before summing; do not multiply one shared value across classes that already have capacities.

- [ ] **Step 5: Run and verify GREEN**

Run the Step 2 command again.

---

## Frontend

### Task 5: Carry capacity through Program and class API types

**Files:**
- Modify: `frontend/src/features/programs/types/programs.types.ts`
- Modify: `frontend/src/features/programs/api/programs.api.ts`
- Modify: `frontend/src/features/admission-cycles/types/admission-cycle.types.ts`

**Interfaces:**
- `ProgramClass.capacity: number`
- `ProgramSummary.totalClassCapacity: number`
- `CreateProgramInput.classes: Array<{ code: string; capacity: number }>`
- `CreateProgramClassInput.capacity: number`
- `UpdateProgramClassInput.capacity?: number`
- Cycle creation uses `targetStudentCount` and no longer falls back to a shared `studentsPerClass`.

- [ ] **Step 1: Update the existing types and API payloads only**

Do not add a new client function: the current create/update class endpoints already carry the extended payload.

- [ ] **Step 2: Run frontend typecheck and record expected compile failures in consumers**

From `frontend`:

```powershell
pnpm.cmd typecheck
```

Expected before Tasks 6-7: callers that still submit code-only class objects or read `ProgramSummary.studentsPerClass` fail.

### Task 6: Configure capacity during Program creation and class creation

**Files:**
- Modify: `frontend/src/features/programs/components/program-create-view.tsx`
- Modify: `frontend/src/features/programs/components/program-detail-view.tsx`

- [ ] **Step 1: Change generated class form state to include capacity**

Represent each generated row as `{ code, capacity }`. Seed new rows with the current UI default of `30`, but keep every capacity input independently editable before submission.

- [ ] **Step 2: Add native numeric inputs and validation**

Use `<input type="number" min="1" step="1">`. Block submission and show the existing inline error style if any class has an empty, non-integer, or non-positive capacity.

- [ ] **Step 3: Send all class capacities on Program creation**

Submit:

```ts
classes: targetClasses.map(({ code, capacity }) => ({
  code: code.trim().toUpperCase(),
  capacity: Number(capacity),
}))
```

Remove the top-level `studentsPerClass` payload and the assumption that all generated classes share one final value.

- [ ] **Step 4: Require capacity in the existing Add Class modal**

Add one numeric field labeled `SĨ SỐ TỐI ĐA`, default it to `30`, validate it, and include `capacity` in `createProgramClass()`. Reset it with the existing code state after success.

### Task 7: Edit and display each class's capacity

**Files:**
- Modify: `frontend/src/features/programs/components/class-edit-modal.tsx`
- Modify: `frontend/src/features/programs/components/program-detail-view.tsx`
- Modify: `frontend/src/features/programs/components/program-class-detail-view.tsx`
- Modify: `frontend/src/features/admission-cycles/components/admission-cycle-create-view.tsx`
- Modify: `frontend/src/features/dashboard/components/dashboard-view.tsx`

- [ ] **Step 1: Extend the existing class edit modal**

Add `editCapacity`, initialize it from `classItem.capacity`, and render `SĨ SỐ TỐI ĐA` below the class code. Set `min={Math.max(1, classItem.memberCount)}` and explain that capacity cannot be below the current active count. Submit code/name/capacity through the existing mutation and keep the System Administrator reason field unchanged.

- [ ] **Step 2: Replace shared-capacity displays**

Render each class as `memberCount/capacity SV`. Compute Program totals as:

```ts
const totalCapacity = classes.reduce((sum, item) => sum + item.capacity, 0);
```

Remove the Program-level capacity editor and its `updateProgramClassCapacity` mutation because it no longer represents the domain.

- [ ] **Step 3: Make manual class moves understandable**

Show each destination as `Hiện có memberCount/capacity SV` and disable full options. Backend validation remains authoritative for stale/concurrent data.

- [ ] **Step 4: Update downstream quota consumers**

Admission-cycle creation must use `targetStudentCount` only. Dashboard progress must use `ProgramSummary.totalClassCapacity`; when the total is zero, render zero progress instead of dividing by a fabricated fallback. Do not keep `studentsPerClass || 30`.

- [ ] **Step 5: Verify the frontend type contract**

From `frontend`:

```powershell
pnpm.cmd typecheck
```

Expected: PASS.

---

## Verification and cleanup

### Task 8: Remove the obsolete shared-capacity mutation and run all gates

**Files:**
- Delete: `backend/src/programs/dto/update-class-capacity.dto.ts`
- Modify: `backend/src/programs/programs.controller.ts`
- Modify: `backend/src/programs/programs.service.ts`
- Modify: `backend/src/programs/programs.repository.ts`
- Modify: `frontend/src/features/programs/api/programs.api.ts`
- Modify: affected tests from Tasks 1-4

- [ ] **Step 1: Remove the obsolete endpoint path**

Delete `PATCH /programs/:id/class-capacity`, `updateClassCapacity()`, `findLargestClassSize()`, and their client wrapper after every UI caller uses class-level capacity. Keep the legacy Program field only for migration/fallback reads; do not expose it as editable business state.

- [ ] **Step 2: Run the complete focused backend regression set**

From `backend`:

```powershell
pnpm.cmd test -- programs.service.spec.ts programs.repository.spec.ts program-classes.service.spec.ts enrollments.service.spec.ts program-cycles.service.spec.ts --runInBand
```

- [ ] **Step 3: Run exact backend CI gates**

From `backend`, sequentially:

```powershell
pnpm.cmd format:check
pnpm.cmd lint
pnpm.cmd typecheck
pnpm.cmd test
pnpm.cmd build
```

- [ ] **Step 4: Run exact frontend CI gates**

From `frontend`, sequentially:

```powershell
pnpm.cmd format:check
pnpm.cmd lint
pnpm.cmd typecheck
pnpm.cmd build
```

- [ ] **Step 5: Perform the business smoke test**

Verify in the UI/API:

1. Create one Program with two classes of capacities `25` and `32`.
2. Add a third class with capacity `20`.
3. Edit the second class to capacity `35`.
4. Confirm each card and class detail displays its own count/limit.
5. Confirm lowering capacity below `memberCount` returns the named 409 error and the UI keeps the modal open with that message.
6. Confirm moving a student into a full class fails, while moving into a class with a seat succeeds.
7. Confirm admission assignment skips a full class and the cycle's suggested target is the sum of class capacities.

- [ ] **Step 6: Review the final diff**

Run from the repository root:

```powershell
rtk git diff --check
rtk git status --short
```

Confirm every changed line belongs to this feature and the pre-existing admission-cycle file remains untouched.
