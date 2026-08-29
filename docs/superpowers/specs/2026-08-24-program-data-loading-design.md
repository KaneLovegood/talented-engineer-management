# Program Data Loading Design

## Goal

Replace the all-record Programs page load with role-scoped, server-filtered offset pagination that remains responsive during the annual start-of-year traffic peak. Establish the canonical Program identity and the Enrollment source required for accurate stakeholder aggregates.

## Domain decisions

- A KSTN Program is unique by `(majorCode, entryCohortCode)`. `SE/K18` and `CS/K18` are different Programs; a second `SE/K18` is invalid.
- `K18` maps to university entry year `2022`; the server derives `entryYear = 2004 + 18` from a normalized `entryCohortCode` matching `^K[1-9][0-9]*$`.
- Program and ProgramVersion primary keys are UUIDv7 strings. Every relation stores the canonical Program UUID; Program code is display/business data, never a foreign key.
- The ten-year figure is capacity planning only. It does not trigger automatic archival, status changes, or deletion.
- The existing Program data is disposable development data. The user owns the reset; implementation code must not delete it.

## Read models

### Program Management View

`GET /programs?page=1&q=&status=ALL&facultyCode=` returns 20 Programs per page.

- System Administrator: all statuses, institution scope.
- Faculty Administrator: all statuses, assigned faculty scope, read-only.
- Major Head: all statuses, assigned major scope.
- Coordinator: all statuses, assigned Program scope.
- School Leadership, Academic Affairs, Faculty Leadership, and Students do not consume this endpoint.

Response:

```ts
interface ProgramManagementListResponse {
  items: ProgramManagementSummary[];
  pagination: {
    page: number;
    limit: 20;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
  statusCounts: {
    ALL: number;
    DRAFT: number;
    ACTIVE: number;
    INACTIVE: number;
  };
}
```

`pagination.total` applies authorization scope, `q`, faculty, and selected status. `statusCounts` applies the same authorization scope, `q`, and faculty but omits the selected status. Client filters only narrow server-derived authorization scope and are combined with `$and`.

Each list item includes coordinator `{ id, name }` summaries only. `GET /programs/:id` may return coordinator email to a System Administrator, an in-scope Faculty Administrator, an in-scope Major Head, or the coordinator viewing their own contact record.

### Program Information View

`GET /programs/overview?page=1&q=&facultyCode=` returns Active Programs only, 20 per page.

- School Leadership and Academic Affairs: institution scope.
- Faculty Leadership: assigned faculty scope.

The item contains Program code/name, faculty, major, Entry Cohort Code, entry year, cycle summary, and, after the Enrollment prerequisite is complete, `enrollmentCounts.active` plus `enrollmentCounts.totalAdmitted`. It contains no student records, coordinator email, draft data, or mutation affordance.

For each Admission, Promotion, and Completion cycle, choose Open first, otherwise the nearest Scheduled cycle, otherwise the most recently ended non-Cancelled cycle. A missing type is `null`.

### Filter options

`GET /programs/filter-options` returns only faculties the authenticated user may use to narrow their current Program view. Institution-scoped roles may choose any returned faculty; users with one faculty see a fixed label; Major Heads and Coordinators rely on server scope and do not send `facultyCode`. The list page never calls creation-options.

## Query design

- Page size is server-owned and fixed at 20; the public DTO does not accept `limit`.
- Search preserves current semantics: escaped, case-insensitive, accent-sensitive substring matching across Program name/code and Faculty/Major name.
- Sort is deterministic: `createdAt DESC, _id DESC`.
- Use one aggregation with `$facet` for page items, exact total, and status counts. Put version/coordinator enrichment after `$skip/$limit` so at most 20 Programs are enriched.
- Use lean/projected read shapes. Add indexes only from the role/filter query matrix and verified `explain()` results; create production indexes through an explicit migration.
- An out-of-range page returns an empty `items` array and truthful pagination metadata. The frontend canonicalizes the URL to the last valid page.

## Frontend behavior

- `page`, `q`, `status`, and `faculty` are URL state managed by nuqs.
- Search is debounced for 300 ms. Changing search/status/faculty resets page to 1.
- React Query keys include normalized request parameters.
- Keep old cards only when page alone changes. A search/filter change displays a layout-matched skeleton; pagination is disabled while debouncing or fetching.
- Status/delete mutations invalidate list keys. Creation invalidates list and creation-option keys. A mutation that empties the last page canonicalizes the URL and refetches.

## Enrollment prerequisite

Applications are not Enrollment records. Accurate counts require `EnrollmentsModule`, ProgramEnrollment, append-only EnrollmentProgressionHistory, and an idempotent publication transaction. Admission publication creates one Active Enrollment; promotion updates its KSTN year and appends history; completion moves it to a terminal status and appends history. Application/cycle publication, Enrollment effects, audit, and notifications commit or roll back together.

`active` counts status `ACTIVE` only. `totalAdmitted` counts distinct students ever enrolled, including Active students. Suspended, Removed, Completed, and Withdrawn are excluded from `active`. Unconfirmed failure, withdrawal, and re-entry behavior remains outside this initiative.

The Overview cycle summary may ship before Enrollment. Enrollment count fields ship only after the publication prerequisite is complete; the API must not infer them from Applications or return placeholder zeroes.

## Peak-load requirements

- Capacity baseline: 300 authenticated users, five-minute ramp, fifteen-minute steady state, 90% reads and 10% mutations.
- Read p95 is at most 500 ms; p99 is at most one second; errors remain below 1%.
- MongoDB connection-pool exhaustion is a failure. Sustained CPU should remain below 70%, with stable memory.
- Authenticated APIs are rate-limited by user ID. Login and refresh protections remain IP/identifier based so a campus NAT does not merge staff into one quota.
- Do not add Redis before the load test shows a shared server cache is necessary.
- The user runs the load scenario against a production-like runtime and records the result; agents do not start application servers.

## Reset precondition

Before deploying the new Program identity in the disposable development database, the user resets Program-scoped data in dependency order: application snapshots/applications, evaluation cycles, program-linked scoring children, ProgramVersions/Programs, then stale `users.programCodes`. Faculty, Major, reusable Achievements/evidence, Auth/RBAC, audit logs, and system scoring templates remain.

## Verification

Focused backend and frontend tests are explicitly authorized. Every implementation plan also runs the repository-required TypeScript checks and builds. Capacity verification is complete only after the user-run peak-load scenario meets the SLO above.
