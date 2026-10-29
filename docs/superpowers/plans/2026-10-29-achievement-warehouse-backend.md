# Achievement warehouse backend implementation plan

**Goal:** Preserve advance achievement storage, create isolated cycle-specific declarations, check compatibility, and cap each student's warehouse at 20 records.

**Architecture:** Existing achievements remain source records for evidence and submission snapshots. An explicit warehouse flag separates reusable storage from cycle declarations. Every warehouse addition uses the student transaction lock before counting. Compatibility is a read-only evaluation; declarations copy permitted data and owned file references, never edit the source or automatically submit an application.

**Constraints:** Backend only; preserve dirty frontend; no commits. Existing records without a warehouse flag count toward the quota. Preserve existing users above 20 but reject additions. Removing warehouse membership must not delete submitted snapshots or evidence. All role/ownership/cycle eligibility/deadline checks remain authoritative on the server. Each new code module remains under 500 lines.

## Backend

- [x] Add warehouse state, quota service and serialization tests; enforce on both existing creation entry points.
- [x] Add pure criterion compatibility/prefill engine with field-specific issues and evidence validation tests.
- [x] Add student-only compatibility and declaration APIs using current cycle criteria, owned source/file checks, immutable source copying and explicit opt-in storage.
- [x] Enforce declaration context and target-schema validation at application boundaries.
- [x] Wire providers/controllers and response metadata; verify existing API/test compatibility.
- [ ] Run from `backend`: `pnpm install --frozen-lockfile`, `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`.

## Frontend handoff

- [x] Document exact routes, DTOs, success/error shapes, migration semantics and the complete warehouse/declaration/selection workflow in Vietnamese.
- [x] Frontend implementation is intentionally delegated to a subsequent agent, not changed in this task.

Validation: 102 suites / 822 tests and format/lint/typecheck/build passed. Frozen install remains environment-blocked by pnpm module metadata mismatch and no TTY; no dependencies/lockfile recreated. See the handoff for exact limits.

## Review focus

Test cross-student sources/files, two concurrent warehouse additions at 19/20, legacy records above quota, invalid field values with matching types, wrong-cycle declarations, source immutability, existing submitted evidence after warehouse removal, and no hidden quota bypass through legacy endpoints.
