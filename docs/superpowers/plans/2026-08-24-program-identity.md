# Program Identity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Program identity UUIDv7-based and unique by Major plus Entry Cohort Code.

**Architecture:** Entry Cohort Code belongs to Program, not ProgramVersion. The server normalizes `K18`, derives entry year 2022, and persists UUIDv7 string relations throughout the Programs bounded context.

**Tech Stack:** NestJS 11, Mongoose 9, MongoDB, class-validator, uuid v7, Jest.

**Spec:** `docs/superpowers/specs/2026-08-24-program-data-loading-design.md`

## Global Constraints

- The user resets disposable Program-scoped data before deployment; implementation code performs no destructive reset.
- Keep audit logs and system scoring templates.
- Program code is never a foreign key.
- New indexes are installed by an explicit idempotent migration.
- Before each commit, stage only the exact paths listed in that Task's `Files` block.

---

### Task 1: Entry Cohort Code domain rule

**Files:**
- Create: `backend/src/programs/program-cohort.ts`
- Test: `backend/src/programs/program-cohort.spec.ts`

**Interfaces:**
- Produces: `parseEntryCohortCode(value: string): { entryCohortCode: string; entryYear: number }`

- [ ] **Step 1: Write failing normalization tests**

```ts
expect(parseEntryCohortCode(' k18 ')).toEqual({ entryCohortCode: 'K18', entryYear: 2022 });
expect(() => parseEntryCohortCode('2022')).toThrow('ENTRY_COHORT_CODE_INVALID');
expect(() => parseEntryCohortCode('K0')).toThrow('ENTRY_COHORT_CODE_INVALID');
```

- [ ] **Step 2: Run the focused test and verify RED**

Run from `backend`: `pnpm test -- program-cohort.spec.ts --runInBand`

- [ ] **Step 3: Implement the minimal parser**

```ts
export function parseEntryCohortCode(value: string) {
  const entryCohortCode = value.trim().toUpperCase();
  const match = /^K([1-9][0-9]*)$/.exec(entryCohortCode);
  if (!match) throw new Error('ENTRY_COHORT_CODE_INVALID');
  return { entryCohortCode, entryYear: 2004 + Number(match[1]) };
}
```

- [ ] **Step 4: Run the focused test and verify GREEN**

Run: `pnpm test -- program-cohort.spec.ts --runInBand`

- [ ] **Step 5: Commit**

`git commit -m "feat(programs): define entry cohort identity"`

### Task 2: UUIDv7 Program persistence

**Files:**
- Modify: `backend/src/programs/schemas/program.schema.ts`
- Modify: `backend/src/programs/schemas/program-version.schema.ts`
- Modify: `backend/src/programs/dto/create-program.dto.ts`
- Modify: `backend/src/programs/programs.repository.ts`
- Modify: `backend/src/programs/programs.service.ts`
- Test: `backend/src/programs/programs.service.spec.ts`

**Interfaces:**
- Consumes: `parseEntryCohortCode`
- Produces: Program `_id: string`, `entryCohortCode: string`, `entryYear: number`; ProgramVersion `_id: string`, `programId: string`

- [ ] **Step 1: Write failing create-service tests**

Cover normalized `K18`, derived 2022, UUID string IDs, and duplicate `{ majorCode, entryCohortCode }` mapped to `409 Conflict`.

```ts
await service.createProgram({ ...input, entryCohortCode: 'k18' }, majorHead);
expect(repository.createProgram).toHaveBeenCalledWith(
  expect.objectContaining({ entryCohortCode: 'K18', entryYear: 2022 }),
);
```

- [ ] **Step 2: Run the service test and verify RED**

Run: `pnpm test -- programs.service.spec.ts --runInBand`

- [ ] **Step 3: Change schemas and DTO**

Use `@Prop({ default: uuidv7, type: String }) _id!: string` on both entities. Replace CreateProgramDto `cohortYear` with normalized `entryCohortCode`. Remove `cohortYear` from new ProgramVersion writes.

- [ ] **Step 4: Update repository relations**

Replace `Types.ObjectId` Program parameters with string IDs. Simplify cycle lookup to `{ programId }`; do not query by Program code.

- [ ] **Step 5: Run the service test and verify GREEN**

Run: `pnpm test -- programs.service.spec.ts --runInBand`

- [ ] **Step 6: Run backend typecheck**

Run: `pnpm exec tsc --noEmit`

- [ ] **Step 7: Commit**

`git commit -m "refactor(programs): use canonical cohort and uuid identity"`

### Task 3: Program identity indexes

**Files:**
- Create: `backend/src/migrations/create-program-identity-indexes.ts`
- Modify: `backend/package.json`

**Interfaces:**
- Produces: unique `programs_major_cohort_unique` index on `{ majorCode: 1, entryCohortCode: 1 }`

- [ ] **Step 1: Implement an idempotent migration**

The migration connects using `MONGODB_URI`, verifies no duplicate pair exists, creates the named unique index, and exits non-zero with the duplicate keys when preflight fails. It does not delete or merge records.

- [ ] **Step 2: Add the package script**

```json
"migrate:program-identity-indexes": "tsx src/migrations/create-program-identity-indexes.ts"
```

- [ ] **Step 3: Run required backend verification**

Run: `pnpm exec tsc --noEmit`

Run: `pnpm build`

- [ ] **Step 4: Commit**

`git commit -m "chore(programs): add identity index migration"`
