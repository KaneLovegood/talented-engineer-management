# Program Data Loading Roadmap

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Execute the approved Program data-loading initiative in dependency order without mixing identity, Enrollment, read APIs, UI, and capacity review gates.

**Architecture:** Five independently reviewed plans form one dependency graph. Management pagination can proceed after Program Identity; stakeholder enrollment counts remain gated by Enrollment Publication.

**Tech Stack:** NestJS, MongoDB/Mongoose, Next.js, React Query, nuqs, Jest, Vitest, k6.

**Spec:** `docs/superpowers/specs/2026-08-24-program-data-loading-design.md`

## Global Constraints

- The user performs the disposable-data reset; agents never run the destructive reset.
- Focused tests, typechecks, and builds are authorized.
- The user runs application servers and the production-like k6 scenario.
- Each plan receives its own code review before its dependent plan starts.

---

### Task 1: Establish Program identity

**Plan:** `docs/superpowers/plans/2026-08-24-program-identity.md`

**Produces:** UUIDv7 Program relations, canonical Entry Cohort Code, unique Major/Cohort identity, and identity index migration.

- [ ] User confirms the disposable-data reset is complete.
- [ ] Execute every checkbox in the Program Identity plan.
- [ ] Review the diff against the spec and verify backend typecheck/build.

### Task 2: Build Enrollment publication prerequisite

**Plan:** `docs/superpowers/plans/2026-08-24-enrollment-publication.md`

**Consumes:** canonical Program UUIDs.

**Produces:** trustworthy ProgramEnrollment data, progression history, and publication transaction.

- [ ] Execute every checkbox in the Enrollment Publication plan.
- [ ] Confirm open failed-promotion/withdrawal behavior remains unimplemented.
- [ ] Review transaction, retry, authorization, and immutable-history tests.

### Task 3: Build backend Program read models

**Plan:** `docs/superpowers/plans/2026-08-24-program-read-models.md`

**Consumes:** Program identity; Enrollment data for count fields.

**Produces:** Management, Overview, filter-options, and detail APIs.

- [ ] Implement Management pagination after Task 1.
- [ ] Implement Overview cycle summary after Task 1.
- [ ] Integrate `active` and `totalAdmitted` only after Task 2.
- [ ] Review role/scope negative tests before exposing routes.

### Task 4: Build frontend Program views

**Plan:** `docs/superpowers/plans/2026-08-24-program-frontend-pagination.md`

**Consumes:** backend Program read contracts.

**Produces:** URL-driven Management pagination, stakeholder Overview, scoped filters, and on-demand contact details.

- [ ] Execute every checkbox in the frontend plan.
- [ ] Review loading transitions, URL reconciliation, mutation invalidation, and read-model separation.
- [ ] Verify frontend typecheck/build.

### Task 5: Verify annual peak capacity

**Plan:** `docs/superpowers/plans/2026-08-24-program-capacity-hardening.md`

**Consumes:** completed backend and frontend flows.

**Produces:** user-based throttling, configurable MongoDB pool, load scenario, and recorded SLO evidence.

- [ ] Execute static capacity-hardening tasks and review security behavior.
- [ ] User runs the production-like 300-user scenario.
- [ ] Record PASS evidence; on failure, create and review a failure-specific plan before applying a measured correction and rerunning the same scenario.
