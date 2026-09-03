# Program Frontend Pagination Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Consume the paginated Program read APIs with URL filters, smooth page transitions, scoped filter options, and on-demand contact details.

**Architecture:** nuqs owns serializable list state; React Query caches normalized page/filter keys. Management and stakeholder views consume different DTOs and never reconstruct authorization with client filtering.

**Tech Stack:** Next.js 16, React 19, TanStack Query 5, nuqs, Axios, Vitest.

**Spec:** `docs/superpowers/specs/2026-08-24-program-data-loading-design.md`

## Global Constraints

- Depends on Program Read Models.
- Reuse `useDebounce`; add no second debounce hook.
- Use layout-matched skeletons and no generic spinner.
- Frontend role checks affect presentation only; backend scope remains authoritative.
- Before each commit, stage only the exact paths listed in that Task's `Files` block.

---

### Task 1: API types, adapters, and query keys

**Files:**
- Modify: `frontend/src/features/programs/types/programs.types.ts`
- Modify: `frontend/src/features/programs/api/programs.api.ts`
- Modify: `frontend/src/features/programs/hooks/programs.queries.ts`
- Test: `frontend/src/features/programs/api/programs.api.test.ts`
- Test: `frontend/src/features/programs/hooks/programs.queries.test.ts`

**Interfaces:**
- Produces: `ListProgramsQuery`, Management/Overview responses, `programQueryKeys.lists()`, `programQueryKeys.list(query)`

- [ ] **Step 1: Write RED adapter tests**

Assert normalized params contain `page`, trimmed `q`, non-ALL status, and selected faculty; assert no limit. Verify Management and Overview URLs differ.

- [ ] **Step 2: Run and verify RED**

Run from `frontend`: `pnpm exec vitest run --config vitest.auth.config.ts src/features/programs/api/programs.api.test.ts`

- [ ] **Step 3: Implement exact adapters and keys**

```ts
list: (query: ListProgramsQuery) => [...programQueryKeys.lists(), query] as const
```

Use a canonical object property order before placing query in the key.

- [ ] **Step 4: Run and verify GREEN**

Run the two focused Vitest files with `vitest.auth.config.ts`.

- [ ] **Step 5: Commit**

`git commit -m "feat(programs): consume paginated read APIs"`

### Task 2: Pure URL/page reconciliation

**Files:**
- Create: `frontend/src/features/programs/lib/program-list-state.ts`
- Test: `frontend/src/features/programs/lib/program-list-state.test.ts`

**Interfaces:**
- Produces: `normalizeProgramPage`, `nextProgramFilters`, `reconcileProgramPage`

- [ ] **Step 1: Write RED state tests**

Cover page below one, filter/search/faculty reset to one, page-only preservation, empty result totalPages zero, and current page above the last page.

- [ ] **Step 2: Run and verify RED**

Run: `pnpm exec vitest run --config vitest.auth.config.ts src/features/programs/lib/program-list-state.test.ts`

- [ ] **Step 3: Implement minimal pure functions**

Keep URL decisions outside the component so mutation and response reconciliation share one rule.

- [ ] **Step 4: Run and verify GREEN**

Run the same focused test.

- [ ] **Step 5: Commit**

`git commit -m "test(programs): define pagination state rules"`

### Task 3: Program creation cohort identity

**Files:**
- Modify: `frontend/src/features/programs/components/program-create-view.tsx`
- Modify: `frontend/src/features/programs/types/programs.types.ts`

**Interfaces:**
- Consumes: `entryCohortCode` create contract; produces values such as `K18` while displaying the derived entry year 2022

- [ ] **Step 1: Replace `cohortYear` form state and payload**

Store normalized Entry Cohort Code input, generate Program code from the code without adding a second `K`, and submit `entryCohortCode`. Display the derived entry year next to the field; reject invalid K codes before submit.

- [ ] **Step 2: Update create response and Program summary types**

Replace frontend `cohortYear` fields with `entryCohortCode` and `entryYear` consistently.

- [ ] **Step 3: Run frontend typecheck**

Run: `pnpm exec tsc --noEmit`

- [ ] **Step 4: Commit**

`git commit -m "refactor(programs): use entry cohort code in create flow"`

### Task 4: Management list UI

**Files:**
- Modify: `frontend/src/features/programs/components/programs-view.tsx`
- Modify: `frontend/src/features/programs/hooks/programs.queries.ts`

**Interfaces:**
- Consumes: paginated Management response and filter-options response

- [ ] **Step 1: Replace client filtering with URL request state**

Parse `page` with nuqs, debounce q by 300 ms, reset page on q/status/faculty changes, and render `response.items` directly. Remove `visiblePrograms` and local status statistics.

- [ ] **Step 2: Implement scoped faculty controls**

Institution-scoped managers select from filter-options. Single-faculty users see a fixed label. Major Heads and Coordinators send no faculty parameter.

- [ ] **Step 3: Implement loading and pagination**

Keep previous data only for page-only changes. Search/filter changes use CardGridSkeleton. Disable Previous/Next during debounce/fetch. Render `Trang X/Y` and total records with accessible nav labels.

- [ ] **Step 4: Narrow mutation invalidation**

Status/delete invalidate `programQueryKeys.lists()`. Create invalidates lists and creation options. Reconcile an emptied last page for both status changes and deletion.

- [ ] **Step 5: Run frontend typecheck**

Run: `pnpm exec tsc --noEmit`

- [ ] **Step 6: Commit**

`git commit -m "feat(programs): add server-driven management pagination"`

### Task 5: On-demand Program detail contact

**Files:**
- Modify: `frontend/src/features/programs/components/programs-view.tsx`
- Modify: `frontend/src/features/programs/api/programs.api.ts`
- Modify: `frontend/src/features/programs/hooks/programs.queries.ts`

**Interfaces:**
- Consumes: list coordinator `{ id, name }`; detail coordinator `{ id, name, email?: string }`

- [ ] **Step 1: Add an enabled-on-open detail query**

The modal fetches by selected Program ID only while open. Render email only when present; absence means server redaction, not a UI error.

- [ ] **Step 2: Remove unconditional coordinators list query from ProgramsView**

Keep coordinatorsQueryOptions only in screens that manage coordinator assignments.

- [ ] **Step 3: Run frontend typecheck**

Run: `pnpm exec tsc --noEmit`

- [ ] **Step 4: Commit**

`git commit -m "perf(programs): load coordinator contacts on demand"`

### Task 6: Stakeholder Overview UI

**Files:**
- Create: `frontend/src/features/programs/components/program-overview-view.tsx`
- Modify: `frontend/src/app/(dashboard)/dashboard/programs/page.tsx`

**Interfaces:**
- Consumes: Program Overview response; produces a read-only Active Program view

- [ ] **Step 1: Route management and stakeholder roles to explicit views**

Use authenticated role codes to select the correct component. Students use their curriculum route and do not render either management or stakeholder screen.

- [ ] **Step 2: Render aggregate cards**

Show Program/faculty/major/cohort, Admission/Promotion/Completion summary, and enrollment counts only when the response contract includes them. Render missing cycle entries as “Chưa có đợt”.

- [ ] **Step 3: Add Overview pagination/search/faculty behavior**

Reuse the same pure page rules; omit status controls and all mutations/contact data.

- [ ] **Step 4: Run required frontend verification**

Run: `pnpm exec tsc --noEmit`

Run: `pnpm build`

- [ ] **Step 5: Commit**

`git commit -m "feat(programs): add stakeholder program overview"`
