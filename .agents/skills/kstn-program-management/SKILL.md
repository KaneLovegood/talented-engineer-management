---
name: kstn-program-management
description: Implement, review, test, or design features for the KSTN Talented Engineer Program Management System. Use when working on student registration and verification, achievements and evidence, AI intake, KSTN programs and cohorts, multi-round program cycles, criteria publication scopes, scoring sets and versions, student applications (online and paper), review and itemized scoring, ranking and quotas, enrollment progression, 3-layer authorization (RBAC/ABAC), auditability, or related backend/frontend/database/API changes.
---

# KSTN Program Management

Use the repository's normative specifications and architecture records as sources of truth:
- Context Dictionary: `docs/CONTEXT.md`
- Naming Standardization: `docs/adr/0002-standardize-criteria-and-program-cycles-naming.md`
- Authorization & Scoping Guide: `docs/for_agents/04-permission.md`
- Criteria Scopes: `docs/for_agents/be-scoring-criteria-scope-guide.md`
- Admission Cycles & Application Plan: `docs/PLAN.md`
- Normative Agent Spec: `docs/for_agents/KSTN_Agent_Spec_EN.md`

Consult confirmed business inputs in `docs/` and `docs/for_humans/`; a newer confirmed requirement or explicit user instruction supersedes older conflicting statements.

## 1. Domain Vocabulary (ADR-0002 & Pure Naming Standard)

Always use the standardized domain names across entities, collections, DTOs, API endpoints, and UI:

- **`ProgramCohort` / `EntryCohortCode`**: Immutable `K` cohort code (e.g. `K18` for 2022 entry cohort).
- **`Program` (`programs`)**: KSTN program bound to one Major and one Entry Cohort Code (e.g. `SE/K18`).
- **`ProgramCycle` (`program_cycles`)**: Operational execution window for admission, promotion, or completion (replaces legacy `evaluation_cycles`). Supports multiple rounds (`roundNumber: 1, 2...`) per program/year.
- **`ScoringSet` (`scoring_sets`)**: Root rubric package definition owned by a major or institution-wide (replaces `scoring_rule_sets`/`criteria_sets`).
- **`ScoringSetVersion` (`scoring_set_versions`)**: Draft or immutable published version snapshot of a scoring set.
- **`ScoringCriterion` (`scoring_criteria`)**: Single evaluation dimension within a scoring set version.
- **`ScoringRule` (`scoring_rules`)**: Concrete score conversion/mapping rule for a criterion.
- **`Achievement` (`student_achievements`)**: Reusable, student-owned submitted record.
- **`EvidenceFile` (`files` / `achievement_files`)**: Immutable file uploaded by a student to substantiate an achievement.
- **`AchievementIntakeBatch` & `ExtractionJob`**: Temporary AI intake processing state via RabbitMQ/polling (ADR-0001).
- **`ProgramEnrollment` (`program_enrollments`)**: Official student enrollment created exclusively upon cycle result publication.

> [!IMPORTANT]
> **No `StudentProfile` Entity:** Student information for applications is dynamically prefilled from `users`, `programs`, and `student_achievements` into `applicationForm` (Phụ lục 1) and frozen into `studentProfileSnapshot` at submission time. Do not introduce a standalone `StudentProfile` table.

---

## 2. 3-Layer Authorization & Access Control

Strictly enforce the 3-layer security model across all NestJS endpoints:

### Layer 1: Authentication
Global `JwtAuthGuard` validates the JWT token and populates `AuthUser` in context.

### Layer 2: Role-Based Access Control (RBAC)
- **Mandatory `@Roles(...)`**: Every endpoint in `@Controller()` must specify permitted roles (or `@Public()` for public endpoints).
- **System Administrator Mutation Ban**: `SYSTEM_ADMINISTRATOR` has read/monitoring access (`GET`), but is **strictly forbidden** from write operations (`POST`, `PUT`, `PATCH`, `DELETE`) on business domain resources (scoring sets, criteria, cycles, applications, reviews, achievements).
- **Role Authority Matrix**:
  - **Major Head (`MAJOR_HEAD`)**: Full CRUD for assigned major programs, cycles, and scoring sets; controls publication scope; only role authorized to publish scoring versions and final cycle outcomes.
  - **KSTN Program Coordinator (`KSTN_PROGRAM_COORDINATOR`)**: Operational management within explicitly assigned major/programs and cycles; cannot publish criteria versions or cycle results.
  - **Faculty Administrator (`FACULTY_ADMINISTRATOR`)**: Manages staff role assignments (Major Heads, Coordinators) within assigned faculty; read-only for programs and criteria; can record paper applications.
  - **Faculty Leadership / Academic Affairs / School Leadership**: Read-only aggregate monitoring within their respective organizational scopes.
  - **Student (`STUDENT`)**: Submits achievements and applies to open cycles within eligible major/program.

### Layer 3: Data Scoping & Ownership (ABAC)
- **DB-Level Filtering**: Inject scope filters directly into database queries (`facultyCodes`, `majorCodes`, `programCodes`, or `user.id` for students). Never fetch all records and filter in-memory.
- **Mandatory `404 Not Found`**: Return `404 Not Found` (instead of `403 Forbidden`) when accessing an existing record outside the caller's authorized scope to prevent resource and ID enumeration.

---

## 3. Criteria & Scoring Publication Scopes

When creating and publishing scoring sets (`ScoringSetEntity`), define:
- `publicationScope`:
  - `SECTOR`: Restricted to target major/sector (`majorCode` / `majorName`).
  - `DEPARTMENT`: Visible and inheritable by all majors within the managing faculty/department (`managingDepartment`).
  - `SCHOOL_WIDE`: Visible and reusable across the entire institution.
- Published versions (`status: 'PUBLISHED'`), their scope, source owner, and timestamp are **immutable**.
- Program cycles must link only to a **PUBLISHED** version that is linked in the program's `program_versions.scoringRuleSetVersionIds`.

---

## 4. Program Cycles & Application Lifecycle

### Multi-Round Program Cycles
- A program can run multiple cycles/rounds in the same academic year (e.g. `roundNumber = 1` for regular admission, `roundNumber = 2` for supplementary intake).
- Unique index: `{ programId, academicYear, type, roundNumber }`.
- `roundNumber` is auto-calculated server-side (`max(roundNumber) + 1`) inside a database transaction.
- State Machine: `DRAFT` -> `SCHEDULED` -> `OPEN` -> `CLOSED` -> `UNDER_REVIEW` -> `RESULT_READY` -> `PUBLISHED` (or `CANCELLED`).
  - Mutating cycle fields is allowed only when `DRAFT` / `SCHEDULED`. Once `OPEN`, only `applicationEndAt` extension, `quota`, and `description` can be adjusted.
  - Deletion is blocked (`409 CYCLE_DELETE_BLOCKED`) if applications exist.

### Student Applications & Phụ lục 1
- **Application Form**: Binds Phụ lục 1 fields (`fullName`, `studentCode`, `className`, `cohortCode`, `majorName`, `facultyName`, `phone`, `academicResult`, `conductResult`, `languageCertificate`, `academicAchievements`, `commitmentAccepted`).
- **Submission Methods**:
  - `ONLINE`: Student selects achievements + evidence files and submits online.
  - `PAPER`: For paper-based submissions at the faculty desk (`allowPaperSubmission: true`). Upfront digital evidence is optional; faculty records or confirms receipt via `paperReceivedAt`, `paperFormFileId`, and `recordedByUserId`.
- **Invariants**:
  - One active application per student per program (cannot apply to multiple rounds of the same program unless a previous application was rejected/cancelled).
  - Application submission freezes `studentProfileSnapshot` and creates immutable `ApplicationAchievement` snapshots.
  - Transitions to `SUBMITTED` also transition selected achievements to `PENDING` within a single database transaction.

---

## 5. Scoring, Ranking & Enrollment Progression

1. **Scoring Invariants**:
   - Score only approved achievement snapshots.
   - Validate scoring rules against overlapping ranges, gaps, boundary inclusivity, and unsupported formulas prior to version publication.
   - Store itemized score breakdown (`matchedRule`, `recognizedValue`, `awardedPoints`) and total score.
2. **Ranking & Quotas**:
   - Quota cut-offs are recommendations until approved and published by the Major Head.
   - Manual score/rank overrides require actor ID, timestamp, reason, and audit log entries.
3. **Enrollment Progression**:
   - Admission cycle publication creates one active `ProgramEnrollment` record at `kstnYear: 1`.
   - Promotion cycle publication advances `kstnYear` and appends progression history without overwriting prior records.
   - Distinct semantics: `universityYear` (academic year in university) vs `kstnYear` (year in KSTN program).
   - All publication side-effects must execute in a single database transaction.

---

## 6. Execution & Verification Checklist

When implementing or modifying features:
1. **Identify Context & Scope**: Determine affected bounded context (Auth, Achievements, Programs, Cycles, Scoring, Applications, Enrollments, Audit).
2. **Verify Authorization**: Attach `@Roles(...)` with admin write restrictions; enforce DB-level scoping and 404 responses for out-of-scope queries.
3. **Use Transactions**: Wrap multi-entity mutations (application submission, cycle creation, result publication, enrollment generation) in `session.withTransaction`.
4. **Audit Privilege Operations**: Create `AuditLogEntity` entries for cycle status changes, manual overrides, paper application records, and publications.
5. **Preserve Immutability**: Never overwrite historical progression, frozen snapshots, or published version rubrics.
6. **Empirical Verification**: Run unit/integration tests and type checks (`pnpm test`, `pnpm exec tsc --noEmit`) to verify zero regressions.
