# Program Read Models Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Provide secure, paginated Management and Stakeholder Program read APIs with exact filters, counts, cycle summaries, and scoped coordinator details.

**Architecture:** Controllers select explicit read models. Services derive authorization scope; repositories execute one faceted aggregation per list request and enrich only the 20 paged rows.

**Tech Stack:** NestJS, Mongoose aggregation, class-validator, Jest.

**Spec:** `docs/superpowers/specs/2026-08-24-program-data-loading-design.md`

## Global Constraints

- Depends on Program Identity. Enrollment count fields additionally depend on Enrollment Publication.
- Page size is exactly 20 and is not client-configurable.
- Client filters narrow an `$and` containing server-derived scope.
- Stakeholder responses contain Active aggregate data only.
- Before each commit, stage only the exact paths listed in that Task's `Files` block.

---

### Task 1: Query and response contracts

**Files:**
- Create: `backend/src/programs/dto/list-programs-query.dto.ts`
- Create: `backend/src/programs/programs.types.ts`
- Test: `backend/src/programs/dto/list-programs-query.dto.spec.ts`

**Interfaces:**
- Produces: `ListProgramsQueryDto { page?: number; q?: string; status?: 'ALL' | ProgramStatus; facultyCode?: string }`
- Produces: `ProgramManagementListResponse`, `ProgramOverviewListResponse`, `ProgramFilterOptionsResponse`

- [ ] **Step 1: Write RED DTO tests**

Cover page coercion/minimum, known status values, uppercase faculty normalization, trimmed q, q maximum length 100, rejected unknown query fields, and absence of a public limit field.

- [ ] **Step 2: Run and verify RED**

Run from `backend`: `pnpm test -- list-programs-query.dto.spec.ts --runInBand`

- [ ] **Step 3: Implement DTO and exact response types**

Use `@Type(() => Number)`, `@Min(1)`, string transforms, and existing Program status constants. Management items include coordinator `{ id, name }[]`; Overview items include no contact data.

- [ ] **Step 4: Run and verify GREEN**

Run: `pnpm test -- list-programs-query.dto.spec.ts --runInBand`

- [ ] **Step 5: Commit**

`git commit -m "feat(programs): define paginated read contracts"`

### Task 2: Authorization-safe Management aggregation

**Files:**
- Modify: `backend/src/programs/programs.repository.ts`
- Modify: `backend/src/programs/programs.service.ts`
- Test: `backend/src/programs/programs.service.spec.ts`
- Test: `backend/src/programs/programs.repository.spec.ts`

**Interfaces:**
- Produces: `listManagementPrograms(user, query): Promise<ProgramManagementListResponse>`

- [ ] **Step 1: Write RED scope and facet tests**

Test System all-scope, Faculty Admin faculty scope, Major Head major scope, Coordinator assigned Program scope, and rejection for stakeholder/student roles. Include attempts to override Active-only or faculty scope with client status/faculty. Assert status counts apply base filters but omit selected status.

- [ ] **Step 2: Run and verify RED**

Run: `pnpm test -- programs.service.spec.ts programs.repository.spec.ts --runInBand`

- [ ] **Step 3: Implement base and selected filters**

```ts
const baseFilter = { $and: [scopeFilter, facultyFilter, searchFilter].filter(Boolean) };
const selectedFilter = status === 'ALL' ? baseFilter : { $and: [baseFilter, { status }] };
```

Escape q before regex creation. Match Program name/code and joined Faculty/Major names. Never spread client filters over scope fields.

- [ ] **Step 4: Implement one `$facet` aggregation**

The items branch applies selected status, deterministic sort, skip, limit 20, then joins current ProgramVersion and coordinator names. The total branch counts selected results. The status branch groups the base filter. Project only response fields.

- [ ] **Step 5: Run and verify GREEN**

Run: `pnpm test -- programs.service.spec.ts programs.repository.spec.ts --runInBand`

- [ ] **Step 6: Commit**

`git commit -m "feat(programs): paginate scoped management list"`

### Task 3: Stakeholder Overview and cycle selection

**Files:**
- Create: `backend/src/programs/program-cycle-summary.ts`
- Test: `backend/src/programs/program-cycle-summary.spec.ts`
- Modify: `backend/src/programs/programs.repository.ts`
- Modify: `backend/src/programs/programs.service.ts`
- Test: `backend/src/programs/programs.service.spec.ts`

**Interfaces:**
- Produces: `selectCycleSummary(cycles, now)` and `listProgramOverview(user, query)`

- [ ] **Step 1: Write RED cycle-selection tests**

For each type, Open wins over Scheduled; nearest Scheduled wins over ended; most recently ended wins otherwise; Cancelled is ignored; missing type returns null.

- [ ] **Step 2: Run and verify RED**

Run: `pnpm test -- program-cycle-summary.spec.ts --runInBand`

- [ ] **Step 3: Implement the pure selector and verify GREEN**

Run: `pnpm test -- program-cycle-summary.spec.ts --runInBand`

- [ ] **Step 4: Write RED Overview scope tests**

School Leadership and Academic Affairs see Active institution data; Faculty Leadership sees Active assigned-faculty data; management roles and Students cannot call Overview. Assert no draft/status counts/contact/student fields are projected.

- [ ] **Step 5: Add paginated Overview aggregation**

Join cycles only for 20 page IDs. When Enrollment Publication exists, group ProgramEnrollment by those IDs and return `{ active, totalAdmitted }`; before that dependency is integrated, omit `enrollmentCounts` from the response type rather than returning null or zero.

- [ ] **Step 6: Run and verify GREEN**

Run: `pnpm test -- programs.service.spec.ts programs.repository.spec.ts --runInBand`

- [ ] **Step 7: Commit**

`git commit -m "feat(programs): add stakeholder program overview"`

### Task 4: Controllers, filters, and coordinator detail

**Files:**
- Modify: `backend/src/programs/programs.controller.ts`
- Modify: `backend/src/programs/programs.service.ts`
- Modify: `backend/src/programs/programs.repository.ts`
- Test: `backend/src/programs/programs.controller.spec.ts`

**Interfaces:**
- Produces: `GET /programs`, `GET /programs/overview`, `GET /programs/filter-options`, `GET /programs/:id`

- [ ] **Step 1: Write RED route/role tests**

Verify route-specific role lists, scoped faculty options, Management/Overview separation, and coordinator email redaction for all non-authorized viewers.

- [ ] **Step 2: Run and verify RED**

Run: `pnpm test -- programs.controller.spec.ts --runInBand`

- [ ] **Step 3: Implement routes and detail projection**

Place static `overview` and `filter-options` routes before `:id`. Derive contact access from server-side Program, faculty, major, and coordinator assignments.

- [ ] **Step 4: Replace creation-options full Program load**

Add a projected/distinct code query for creation validation. The list page does not call creation-options.

- [ ] **Step 5: Run and verify GREEN**

Run: `pnpm test -- programs.controller.spec.ts programs.service.spec.ts --runInBand`

- [ ] **Step 6: Run required backend verification**

Run: `pnpm exec tsc --noEmit`

Run: `pnpm build`

- [ ] **Step 7: Commit**

`git commit -m "feat(programs): expose secure program read models"`

### Task 5: Query indexes

**Files:**
- Create: `backend/src/migrations/create-program-read-indexes.ts`
- Create: `backend/src/migrations/seed-program-read-benchmark.ts`
- Modify: `backend/package.json`
- Create: `docs/reference/program-read-query-plans.md`

**Interfaces:**
- Consumes: recorded `explain('executionStats')` evidence for global, faculty, major, and status query shapes

- [ ] **Step 1: Seed 750 representative Program documents in a disposable benchmark database**

Use 15 faculties, five majors per faculty, and up to ten cohort Programs per major. Keep this seed script outside normal application startup.

- [ ] **Step 2: Capture explain evidence**

Record the benchmark data shape, command, examined keys/documents, execution time, and sort stages for global, faculty, major, coordinator, and status-filtered requests in `docs/reference/program-read-query-plans.md`.

- [ ] **Step 3: Implement the minimal named indexes supported by evidence**

The migration creates only indexes that remove a measured blocking sort or excessive scan. It is idempotent and never drops an existing index automatically.

- [ ] **Step 4: Run required backend verification**

Run: `pnpm exec tsc --noEmit`

Run: `pnpm build`

- [ ] **Step 5: Commit**

`git commit -m "perf(programs): add measured read indexes"`
