# Enrollment Publication Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Establish the official Enrollment write model and transactional publication effects required for accurate Program counts.

**Architecture:** Enrollments are created only by published outcomes. Progression history is append-only; publication, Enrollment effects, application/cycle state, and audit commit in one MongoDB transaction.

**Tech Stack:** NestJS, Mongoose sessions, MongoDB, UUIDv7, Jest.

**Spec:** `docs/superpowers/specs/2026-08-24-program-data-loading-design.md`

## Global Constraints

- Depends on `2026-08-24-program-identity.md`.
- Use canonical UUID string Program IDs.
- Do not infer failed-promotion, withdrawal, re-entry, retained, or removal behavior.
- Published records and progression history are immutable.
- Before each commit, stage only the exact paths listed in that Task's `Files` block.

---

### Task 1: Enrollment schemas and indexes

**Files:**
- Create: `backend/src/enrollments/schemas/program-enrollment.schema.ts`
- Create: `backend/src/enrollments/schemas/enrollment-progression-history.schema.ts`
- Create: `backend/src/enrollments/enrollments.types.ts`
- Create: `backend/src/enrollments/enrollments.module.ts`
- Modify: `backend/src/app.module.ts`
- Test: `backend/src/enrollments/enrollments.service.spec.ts`

**Interfaces:**
- Produces: `ProgramEnrollmentStatus = 'ACTIVE' | 'SUSPENDED' | 'REMOVED' | 'COMPLETED' | 'WITHDRAWN'`

- [ ] **Step 1: Write failing schema/service contract tests**

Assert UUID IDs, canonical string relations, required admission fields, and rejection of a second Active Enrollment for the same student and Program.

- [ ] **Step 2: Run and verify RED**

Run: `pnpm test -- enrollments.service.spec.ts --runInBand`

- [ ] **Step 3: Add ProgramEnrollment**

Persist `_id`, `studentId`, `programId`, `programVersionId`, `entryCycleId`, `currentKstnYear`, `status`, and `admittedAt`. Add `{ programId: 1, status: 1 }` for counts and a partial unique index on `{ studentId: 1, programId: 1 }` where `status: 'ACTIVE'`.

- [ ] **Step 4: Add append-only progression history**

Persist `_id`, `enrollmentId`, `evaluationCycleId`, `fromKstnYear`, `toKstnYear`, `decision`, `decisionReason`, `effectiveAt`, `decidedByUserId`, and `createdAt`.

- [ ] **Step 5: Run and verify GREEN**

Run: `pnpm test -- enrollments.service.spec.ts --runInBand`

- [ ] **Step 6: Commit**

`git commit -m "feat(enrollments): add enrollment write model"`

### Task 2: Idempotent positive publication effects

**Files:**
- Create: `backend/src/enrollments/enrollments.repository.ts`
- Create: `backend/src/enrollments/enrollments.service.ts`
- Test: `backend/src/enrollments/enrollments.service.spec.ts`

**Interfaces:**
- Produces: `applyPublishedOutcome(input, session): Promise<void>` for `ADMITTED`, `PROMOTED`, and `COMPLETED`

- [ ] **Step 1: Write RED tests for admission, retry, promotion, completion, and rollback**

```ts
await service.applyPublishedOutcome(admitted, session);
await service.applyPublishedOutcome(admitted, session);
expect(repository.createActiveEnrollment).toHaveBeenCalledTimes(1);
```

Promotion must update the Active Enrollment and append exactly one history row. Completion must set `COMPLETED` and append exactly one history row. An unsupported outcome must make no Enrollment change.

- [ ] **Step 2: Run and verify RED**

Run: `pnpm test -- enrollments.service.spec.ts --runInBand`

- [ ] **Step 3: Implement minimal outcome effects**

Use deterministic uniqueness predicates for retry safety. Never upsert progression history without a unique `(enrollmentId, evaluationCycleId, decision)` guard.

- [ ] **Step 4: Run and verify GREEN**

Run: `pnpm test -- enrollments.service.spec.ts --runInBand`

- [ ] **Step 5: Commit**

`git commit -m "feat(enrollments): apply published outcomes idempotently"`

### Task 3: Publication transaction boundary

**Files:**
- Create: `backend/src/enrollments/dto/publish-cycle-results.dto.ts`
- Create: `backend/src/enrollments/result-publication.controller.ts`
- Create: `backend/src/enrollments/result-publication.service.ts`
- Modify: `backend/src/enrollments/enrollments.module.ts`
- Test: `backend/src/enrollments/result-publication.service.spec.ts`

**Interfaces:**
- Produces: `POST /evaluation-cycles/:id/publish-results`

- [ ] **Step 1: Write RED authorization and transaction tests**

Cover Major Head in-scope success, Coordinator/System/Faculty Admin rejection, cycle not `RESULT_READY`, incomplete review/scoring state, pending application results, retry, audit failure rollback, and Enrollment failure rollback. Reject publication containing `WAITLISTED`, `RETAINED`, `REMOVED`, or another outcome whose Enrollment effect is not confirmed.

- [ ] **Step 2: Run and verify RED**

Run: `pnpm test -- result-publication.service.spec.ts --runInBand`

- [ ] **Step 3: Implement the transaction**

Within one session: re-read and lock the eligible cycle state, validate final application results, apply supported Enrollment effects, mark applications/cycle Published, write audit records, and commit. The DTO accepts no client-provided score, rank, role, scope, or Enrollment status.

- [ ] **Step 4: Run and verify GREEN**

Run: `pnpm test -- result-publication.service.spec.ts --runInBand`

- [ ] **Step 5: Run required backend verification**

Run: `pnpm exec tsc --noEmit`

Run: `pnpm build`

- [ ] **Step 6: Commit**

`git commit -m "feat(enrollments): publish results transactionally"`
