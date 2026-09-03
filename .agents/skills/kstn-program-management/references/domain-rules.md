# KSTN Domain Reference

The complete normative sources are:
- [`docs/CONTEXT.md`](../../../docs/CONTEXT.md)
- [`docs/adr/0002-standardize-criteria-and-program-cycles-naming.md`](../../../docs/adr/0002-standardize-criteria-and-program-cycles-naming.md)
- [`docs/for_agents/04-permission.md`](../../../docs/for_agents/04-permission.md)
- [`docs/for_agents/be-scoring-criteria-scope-guide.md`](../../../docs/for_agents/be-scoring-criteria-scope-guide.md)
- [`docs/PLAN.md`](../../../docs/PLAN.md)
- [`docs/for_agents/KSTN_Agent_Spec_EN.md`](../../../docs/for_agents/KSTN_Agent_Spec_EN.md)

## Core Model

- **Entities**: `UserEntity` (students/staff), `StudentProfileEntity` (`student_profiles`), `ProgramEntity` (`SE/K18`), `ScoringSetEntity` & `ScoringSetVersionEntity`, `ScoringCriterionEntity`, `ScoringRuleEntity`, `EvaluationCycleEntity` (stored in `program_cycles`), `StudentAchievementEntity` (reusable student-owned), `ApplicationEntity`, `ApplicationAchievementEntity` (frozen selections), `ProgramEnrollmentEntity`.
- **Application Form (Phụ lục 1)**: Prefilled from `StudentProfileEntity`, `UserEntity`, `ProgramEntity`, and `StudentAchievementEntity`; frozen as `studentProfileSnapshot` upon submission.
- **Program Cycles**: Supports multiple rounds per program and year (`roundNumber: 1, 2...`) for admission/supplementary intake, promotion, or completion. Linked to a `PUBLISHED` `ScoringSetVersion`.
- **Submission Methods**: `ONLINE` and `PAPER`.

## State & Effective-Date Rules

- **Account**: `PENDING_VERIFICATION` -> `ACTIVE` only after email verification.
- **Achievement**: `DRAFT`, `PENDING`, `APPROVED`, `REJECTED`, or `NEEDS_SUPPLEMENT`.
- **Application**: `DRAFT` -> `SUBMITTED` -> `UNDER_REVIEW` -> `SCORED` -> `APPROVED` / `REJECTED` -> `PUBLISHED`; `NEEDS_SUPPLEMENT` -> `RESUBMITTED`.
- **Cycle**: `DRAFT` -> `SCHEDULED` -> `OPEN` -> `CLOSED` -> `UNDER_REVIEW` -> `RESULT_READY` -> `PUBLISHED` (or `CANCELLED`).
- **Enrollment**: Admission/promotion is not effective until result publication, which creates/updates `ProgramEnrollment` in a transaction.

## Persistence & Integrity Guarantees

- **Unique Constraints**: Institutional code (`studentCode`), email, `{ programId, academicYear, type, roundNumber }` for cycles, `{ evaluationCycleId, studentId }` for applications, and single active enrollment per student/program.
- **Immutability**: Published criteria versions, submitted application snapshots (`studentProfileSnapshot`, `ApplicationAchievementEntity`), itemized scores, and progression history.
- **Audit Trails**: Privileged actions (role grants/revocations, cycle status changes, paper receipts, manual overrides, publication) must write to `audit_logs`.

## Security & Access Control

- **3-Layer Security Model**: Global JWT Authentication -> Controller `@Roles(...)` RBAC -> Database query ABAC scoping.
- **Admin Authority**: `SYSTEM_ADMINISTRATOR` has full highest authority across all operations and bypasses organizational scoping restrictions.
- **Scope Violation for Scoped Roles**: Return `404 Not Found` (never `403`) when a record is out of the user's assigned scope to prevent ID enumeration.
- **Hash & Rate Limit**: Single-use expiring tokens, bcrypt/argon2 hashing, rate limits on authentication and verification endpoints.
