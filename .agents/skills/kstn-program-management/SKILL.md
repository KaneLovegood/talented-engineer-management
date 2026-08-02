---
name: kstn-program-management
description: Implement, review, test, or design features for the KSTN Talented Engineer Program Management System. Use when working on student registration and verification, achievements and evidence, admission or promotion evaluation cycles, configurable scoring, ranking and quotas, enrollment progression, auditability, or related backend/frontend/database/API changes.
---

# KSTN Program Management

Use the repository's normative specification index at `docs/for_agents/KSTN_Agent_Spec_EN.md` as the source of truth. Before making domain changes, read the index, Part 1 (`kstn-spec/01-foundations-and-roles.md`), and every linked part relevant to the affected bounded context. Consult the confirmed business inputs in `docs/for_humans/` whenever an implementation depends on a business decision, and treat a confirmed human requirement as superseding an older conflicting statement in the agent specification.

## Execution workflow

1. Identify the affected bounded context: auth, achievements, evaluation cycles, applications, reviews, scoring, ranking, enrollments, notifications, or audit.
2. Trace the complete state transition and authorization boundary before editing code.
3. Map the change to the specification's business rules and acceptance criteria. Preserve existing behavior unless the requested change explicitly supersedes it.
4. Keep unresolved questions unresolved. Surface them in the implementation notes or tests; never invent tie-breakers, promotion-failure behavior, score boundaries, reuse rules, or approval levels.
5. Implement validation in the API/service layer and reinforce important invariants with database constraints.
6. Use transactions for application submission and result publication.
7. Add or update tests for the changed flow, including negative paths and authorization checks.
8. Verify that published cycles, application snapshots, score breakdowns, decisions, and progression history remain immutable.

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
- Preserve historical records; do not overwrite or delete published outcomes during normal operations.

## Domain-specific implementation guidance

Registration must normalize email to lowercase, verify the configured IUH EDU domain and student-ID prefix, create accounts as `PENDING_VERIFICATION`, and use single-use hashed expiring verification tokens. Authentication accepts either student ID or normalized EDU email without account enumeration.

Achievements are reusable student-owned records. Submitted applications use immutable snapshots, so later edits to a base achievement cannot alter historical applications. Evidence belongs in a generic file entity plus relation tables, not a serialized array field.

Reviews operate on application snapshots. Rejection requires a reason; supplementation requires instructions. Resubmission must create a revision or new snapshot version and remain auditable.

Scoring rules must validate overlaps, gaps, boundary inclusivity, duplicates, invalid scores, and formula dependencies before publication. Persist the matched rule, recognized value, and awarded points for every score item. If a rule set leaves a value such as GPA `3.5` uncovered, reject or mark the configuration invalid rather than choosing a silent default.

Ranking must be deterministic only according to confirmed business rules. Quota recommendations are recommendations until the Major Head approves and publishes the final result. Manual deviations require the original recommendation, final decision, actor, timestamp, reason, and audit event.

Admission publication creates exactly one active enrollment at KSTN year 1. Promotion publication advances the active enrollment and appends progression history; it must not overwrite prior progression events. All publication side effects belong in one transaction.

## Handling ambiguity

When a task depends on an open business question, state the dependency explicitly and implement an extensible/configurable boundary if possible. Do not finalize behavior for automatic tie-breaking, waitlists, promotion failure, achievement reuse, category caps, appeals, withdrawal/re-entry, GPA synchronization, or multi-level approval without confirmation.
