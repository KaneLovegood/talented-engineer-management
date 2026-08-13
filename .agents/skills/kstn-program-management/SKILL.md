---
name: kstn-program-management
description: Implement, review, test, or design features for the KSTN Talented Engineer Program Management System. Use when working on student registration and verification, achievements and evidence, KSTN program/course management, evaluation cycles, criteria publication scopes, configurable scoring, ranking and quotas, enrollment progression, auditability, or related backend/frontend/database/API changes.
---

# KSTN Program Management

Use the repository's normative specification index at `docs/for_agents/KSTN_Agent_Spec_EN.md` as the source of truth. Before making domain changes, read the index, Part 1 (`kstn-spec/01-foundations-and-roles.md`), and every linked part relevant to the affected bounded context. Consult confirmed business inputs in `docs/for_humans/`; a newer confirmed human requirement or an explicit user instruction supersedes an older conflicting statement in the agent specification.

## Execution workflow

1. Identify the affected bounded context: auth, achievements, evaluation cycles, applications, reviews, scoring, ranking, enrollments, notifications, or audit.
2. Trace the complete state transition and authorization boundary before editing code.
3. Map the change to the specification's business rules and acceptance criteria. Preserve existing behavior unless the requested change explicitly supersedes it.
4. Keep unresolved questions unresolved. Surface them in the implementation notes or tests; never invent tie-breakers, promotion-failure behavior, score boundaries, reuse rules, or approval levels.
5. Implement validation in the API/service layer and reinforce important invariants with database constraints.
6. Use transactions for application submission and result publication.
7. Add or update tests for the changed flow, including negative paths and authorization checks.
8. Verify that published cycles, application snapshots, score breakdowns, decisions, and progression history remain immutable.

## Current authority model

Apply this model when it conflicts with older role tables or governance documents:

- **Faculty Administrator** may assign, replace, or revoke Major Heads and KSTN Program Coordinators only within the assigned faculty. The role is read-only for programs/courses and criteria; it must not create, edit, publish, archive, attach, or delete either resource.
- **Major Head** may CRUD programs/courses and criteria for the assigned major, and may assign, replace, or revoke KSTN Program Coordinators within that major. The Major Head controls criteria publication scope and is the only business role that may publish a criteria version.
- **KSTN Program Coordinator** may CRUD only the programs/courses and criteria explicitly assigned to that coordinator. The role may not assign staff or publish criteria, cycle results, or other final business outcomes.
- **System Administrator** retains technical administration but must not bypass business authorization or publication rules; privileged mutations require a reason and audit record.
- **School Leadership, Academic Affairs, Faculty Leadership, and Students** remain read-only within their authorized data scope. Do not grant mutation access through UI-only checks.

Enforce this authority model at controller/guard and service layers. Derive faculty, major, program/course, and assignment scope from authenticated server-side records; never trust client-provided scope, role, publication level, or assignment identifiers. Audit every role assignment, revocation, criteria mutation, program/course mutation, and criteria publication.

## Criteria publication scopes

The Major Head selects the publication scope for a criteria set or immutable published criteria version:

- `SECTOR`: visible and reusable only by the target major/sector.
- `DEPARTMENT`: visible and reusable by every major/sector in the managing faculty/department.
- `SCHOOL_WIDE`: visible and reusable across the institution.

Persist the normalized managing faculty/department and target major identifiers with the criteria set. Resolve them from server-side organizational records and validate that a non-system actor owns the relevant faculty, major, or assigned program/course. A `SECTOR` publication requires a target major; a `DEPARTMENT` publication requires a managing faculty/department. School-wide visibility never grants edit, assignment, or publication authority.

Only the Major Head may publish a criteria version and choose or change its publication scope before publication. Published versions, their scope, source owner, and source timestamp are immutable. Reuse only published versions unless the requester is authorized to manage the source draft.

## Non-negotiable domain rules

- Keep `universityYear` and `kstnYear` as separate fields with separate semantics.
- Model admission, promotion, and completion through one configurable evaluation-cycle abstraction.
- Never hard-code scoring thresholds, quotas, or program duration.
- Pin every cycle to an immutable scoring-rule-set version.
- Snapshot student, achievement, evidence metadata, and scoring inputs at application submission.
- Score only approved application achievement snapshots and persist itemized score results.
- Enforce one application per student per cycle.
- Make publication the point at which admission or promotion becomes effective.
- Require a reason and audit record for manual score or result overrides.
- Do not trust client-provided roles, scores, ranks, or decisions.
- Apply role-and-scope authorization to every privileged operation.
- Keep criteria authoring, criteria publication, and criteria reuse as separate permissions.
- Preserve historical records; do not overwrite or delete published outcomes during normal operations.

## Domain-specific implementation guidance

Registration must normalize email to lowercase, verify the configured IUH EDU domain and student-ID prefix, create accounts as `PENDING_VERIFICATION`, and use single-use hashed expiring verification tokens. Authentication accepts either student ID or normalized EDU email without account enumeration.

Achievements are reusable student-owned records. Submitted applications use immutable snapshots, so later edits to a base achievement cannot alter historical applications. Evidence belongs in a generic file entity plus relation tables, not a serialized array field.

Reviews operate on application snapshots. Rejection requires a reason; supplementation requires instructions. Resubmission must create a revision or new snapshot version and remain auditable.

Scoring rules must validate overlaps, gaps, boundary inclusivity, duplicates, invalid scores, and formula dependencies before publication. Persist the matched rule, recognized value, and awarded points for every score item. If a rule set leaves a value such as GPA `3.5` uncovered, reject or mark the configuration invalid rather than choosing a silent default.

Ranking must be deterministic only according to confirmed business rules. Quota recommendations are recommendations until the Major Head approves and publishes the final result. Manual deviations require the original recommendation, final decision, actor, timestamp, reason, and audit event.

Admission publication creates exactly one active enrollment at KSTN year 1. Promotion publication advances the active enrollment and appends progression history; it must not overwrite prior progression events. All publication side effects belong in one transaction.

For program/course and criteria operations, return 403 for any Faculty Administrator mutation attempt, coordinator action outside an explicit assignment, or Major Head action outside the assigned major. Do not reveal out-of-scope records through list, detail, reuse, version, or attachment endpoints.

## Handling ambiguity

When a task depends on an open business question, state the dependency explicitly and implement an extensible/configurable boundary if possible. Do not finalize behavior for automatic tie-breaking, waitlists, promotion failure, achievement reuse, category caps, appeals, withdrawal/re-entry, GPA synchronization, or multi-level approval without confirmation.
