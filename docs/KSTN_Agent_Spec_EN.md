# KSTN PROGRAM MANAGEMENT — AGENT IMPLEMENTATION SPECIFICATION

**Version:** 1.0  
**Audience:** AI coding agents, software architects, backend developers, frontend developers, QA agents, database designers  
**Language:** English  
**System:** Talented Engineer Program Management System  
**Domain abbreviation:** KSTN

---

## 1. Purpose

This document is the machine-oriented implementation specification for the KSTN program.

The system must support:

1. Student account registration using an IUH student ID and EDU email.
2. Email verification through a confirmation link.
3. Student authentication using either student ID or EDU email.
4. Reusable student achievement records with supporting evidence.
5. Achievement review by the Major Head.
6. Configurable score conversion rules.
7. Admission into the KSTN program.
8. Annual promotion to the next KSTN year.
9. Ranking and quota-based selection.
10. Immutable historical results and complete auditability.

This specification is normative unless a requirement is explicitly marked as an open business question.

---

## 2. Core Domain Concepts

### 2.1 University year

The student's current year in the normal university curriculum.

Examples:

```text
1, 2, 3, 4
```

### 2.2 KSTN year

The student's current year inside the KSTN program.

Examples:

```text
1, 2, 3
```

`universityYear` and `kstnYear` are different domain values and must never be merged into one field.

Example:

```text
University year 2 + admission success -> KSTN year 1
University year 3 + promotion success -> KSTN year 2
```

### 2.3 Evaluation cycle

A configurable period during which students submit applications and are evaluated.

Supported cycle types:

```text
ADMISSION
PROMOTION
COMPLETION
```

### 2.4 Achievement

A reusable student-owned item representing an academic or professional accomplishment.

Examples:

```text
GPA
FOREIGN_LANGUAGE_CERTIFICATE
SCIENTIFIC_PUBLICATION
RESEARCH_PROJECT
ACADEMIC_AWARD
COMPETITION_AWARD
OTHER
```

### 2.5 Application

A cycle-specific submission created by a student. An application contains snapshots of selected achievements and all scoring outputs relevant to that cycle.

### 2.6 Scoring rule

A versioned configuration that converts an achievement value or category into points.

---

## 3. Actors and Permissions

### 3.1 Student

A student may:

- Register using student ID and IUH EDU email.
- Confirm the EDU email by opening a verification link.
- Log in using student ID or EDU email.
- Create, edit, and delete draft achievements.
- Upload evidence files.
- Submit achievements for review.
- Create one application per evaluation cycle.
- Select achievements for an application.
- Submit or resubmit an application.
- View review status, score breakdown, ranking when published, and final result.
- Submit an annual promotion application when eligible.

### 3.2 Major Head

The Major Head may:

- Create and configure evaluation cycles within the authorized scope.
- Configure quota, eligibility, dates, scoring criteria, and scoring rules.
- Review achievement snapshots submitted in an application.
- Approve, reject, or request supplementation.
- View calculated scores and rankings.
- Approve admission results.
- Approve promotion results.
- Publish final results.
- Override a calculated score or recommendation only with a mandatory reason.
- View audit history.

### 3.3 Administrator or Faculty Administrator

Depending on deployment scope, an administrator may:

- Manage organizational structures.
- Manage programs and majors.
- Assign roles.
- Resolve account issues.
- View audit logs.
- Configure system-wide settings.

---

## 4. Student Account Registration

### 4.1 Input

```text
studentId
institutionalEmail
password
passwordConfirmation
```

Example:

```text
studentId: 23456712
institutionalEmail: 23456712.name@student.iuh.edu.vn
```

### 4.2 Validation rules

The backend must validate all of the following:

1. `studentId` matches the configured IUH student ID format.
2. `institutionalEmail` uses the exact domain `student.iuh.edu.vn`.
3. The email local part begins with the exact `studentId`, followed by a dot.
4. `studentId` is unique.
5. `institutionalEmail` is unique after lowercase normalization.
6. Password satisfies the configured security policy.
7. The client must not be allowed to choose privileged roles.

Recommended email pattern:

```regex
^(\d{8})\.[a-z0-9._-]+@student\.iuh\.edu\.vn$
```

The configured student ID length may be changed later. Do not rely exclusively on a hard-coded eight-digit assumption unless approved by the business owner.

### 4.3 Registration state

A newly registered account must be created as:

```text
PENDING_VERIFICATION
```

### 4.4 Email confirmation

The system must:

1. Generate a cryptographically secure random token.
2. Send the raw token only in the email link.
3. Store only a hash of the token.
4. Associate the token with the user.
5. Set an expiration time.
6. Mark the token as used after successful verification.
7. Invalidate previous active verification tokens when a new link is generated.
8. Rate-limit resend requests.

Successful verification must set:

```text
user.status = ACTIVE
user.emailVerifiedAt = current timestamp
```

### 4.5 Authentication

The login request should use one identifier field:

```json
{
  "identifier": "23456712",
  "password": "secret"
}
```

or:

```json
{
  "identifier": "23456712.name@student.iuh.edu.vn",
  "password": "secret"
}
```

The backend must resolve the account by:

```text
institutionalCode == normalizedIdentifier
OR
institutionalEmail == lowercase(normalizedIdentifier)
```

Do not reveal whether a specific student ID or email exists. Use a generic authentication error.

---

## 5. Achievement Management

### 5.1 Achievement lifecycle

Supported statuses:

```text
DRAFT
PENDING
APPROVED
REJECTED
NEEDS_SUPPLEMENT
```

### 5.2 Minimum achievement fields

```text
id
studentId
achievementTypeId
title
issuer
issuedDate
numericValue
textValue
level
attributesJson
status
createdAt
updatedAt
```

The exact value fields depend on the achievement type.

Examples:

- GPA uses `numericValue`.
- Publication quality may use `level` or an attribute such as `publicationTier`.
- A certificate may use `numericValue`, `certificateType`, and `expiresAt`.

### 5.3 Evidence files

Files must not be stored as an array inside a string field.

Use a generic file entity and relation tables.

Recommended file fields:

```text
id
originalName
storageProvider
storageKey
url
mimeType
sizeBytes
checksum
uploadedByUserId
createdAt
deletedAt
```

Evidence relations should include:

```text
achievementId
fileId
documentType
verificationStatus
```

### 5.4 Editing rules

- A student may freely edit a `DRAFT` achievement.
- A student may edit an achievement in `NEEDS_SUPPLEMENT`.
- An achievement already referenced by a submitted application must not mutate the historical application data.
- The base achievement may change later, but prior application snapshots must remain unchanged.

---

## 6. Evaluation Cycle Model

A unified cycle model should be used for admission and annual promotion.

Recommended fields:

```text
id
programId
majorId
academicYear
cycleType
name
eligibleUniversityYear
sourceKstnYear
targetKstnYear
quota
minimumRequiredScore
applicationStartAt
applicationEndAt
reviewStartAt
reviewEndAt
status
scoringRuleSetVersionId
createdByUserId
createdAt
updatedAt
publishedAt
```

### 6.1 Cycle type semantics

#### ADMISSION

```text
sourceKstnYear = null
targetKstnYear = 1
eligibleUniversityYear = configured value, e.g. 2
```

#### PROMOTION

```text
sourceKstnYear = current KSTN year
targetKstnYear = current KSTN year + 1
```

#### COMPLETION

```text
sourceKstnYear = final configured KSTN year
targetKstnYear = null
```

### 6.2 Cycle status

Recommended values:

```text
DRAFT
SCHEDULED
OPEN
CLOSED
UNDER_REVIEW
RESULT_READY
PUBLISHED
CANCELLED
```

### 6.3 Configuration constraints

- `applicationStartAt < applicationEndAt`
- `reviewStartAt <= reviewEndAt`
- `quota > 0` when quota is used.
- A published cycle must be immutable except for explicitly authorized administrative corrections.
- A cycle must reference one immutable scoring rule-set version.

---

## 7. Application Model

### 7.1 Application statuses

```text
DRAFT
SUBMITTED
UNDER_REVIEW
NEEDS_SUPPLEMENT
RESUBMITTED
SCORED
APPROVED
REJECTED
PUBLISHED
CANCELLED
```

### 7.2 Main transition flow

```text
DRAFT
-> SUBMITTED
-> UNDER_REVIEW
-> SCORED
-> APPROVED or REJECTED
-> PUBLISHED
```

Supplement flow:

```text
UNDER_REVIEW
-> NEEDS_SUPPLEMENT
-> RESUBMITTED
-> UNDER_REVIEW
```

### 7.3 Invariants

- One student may have at most one application per cycle.
- Only eligible students may create an application.
- A published application result is immutable.
- An application must store snapshots of all relevant student and achievement data.
- Scores must be reproducible from the stored snapshots and rule-set version.
- A student must not be promoted or admitted until the cycle result is published.

Recommended unique constraint:

```text
UNIQUE(evaluationCycleId, studentId)
```

### 7.4 Application snapshot requirements

At submission time, store:

```text
studentProfileSnapshotJson
selectedAchievementSnapshots
evidenceSnapshotMetadata
scoringRuleSetVersionId
submittedAt
```

Do not calculate historical results from the student's current mutable profile.

---

## 8. Achievement Review Inside an Application

Review must occur against the application achievement snapshot, not only the reusable base achievement.

Recommended review decisions:

```text
PENDING
APPROVED
REJECTED
NEEDS_SUPPLEMENT
```

Recommended review fields:

```text
id
applicationAchievementId
reviewerUserId
decision
recognizedNumericValue
recognizedTextValue
comment
reviewedAt
```

Rules:

- Only approved application achievement snapshots may contribute to the application score.
- A rejection reason is mandatory for `REJECTED`.
- A supplementation instruction is mandatory for `NEEDS_SUPPLEMENT`.
- Every review change must be auditable.
- Resubmission creates a new snapshot version or revision record.

---

## 9. Scoring Engine

### 9.1 Mandatory design rule

Do not hard-code GPA ranges, publication scores, quota values, or maximum KSTN years in application code.

All scoring logic must be configuration-driven.

### 9.2 Rule-set versioning

Recommended entities:

```text
ScoringRuleSet
ScoringRuleSetVersion
ScoringCriterion
ScoringRule
```

A published cycle references an immutable `ScoringRuleSetVersion`.

### 9.3 Supported rule types

At minimum, support:

```text
NUMERIC_RANGE
CATEGORY_MATCH
EXACT_VALUE
```

Future-compatible types may include:

```text
COMPOSITE_CONDITION
FORMULA
COUNT_BASED
BEST_OF_CATEGORY
CAPPED_SUM
```

### 9.4 Numeric range rule

Recommended fields:

```text
metricCode
minimumValue
minimumInclusive
maximumValue
maximumInclusive
convertedScore
```

Example:

```json
{
  "metricCode": "GPA",
  "minimumValue": 3.2,
  "minimumInclusive": true,
  "maximumValue": 3.3,
  "maximumInclusive": true,
  "convertedScore": 5
}
```

### 9.5 Category rule

Recommended fields:

```text
metricCode
attributeCode
expectedValue
convertedScore
```

Example:

```json
{
  "metricCode": "SCIENTIFIC_PUBLICATION",
  "attributeCode": "publicationTier",
  "expectedValue": "SCOPUS_Q1",
  "convertedScore": 15
}
```

### 9.6 Rule validation

The system must detect invalid or ambiguous rule configurations, including:

- Overlapping numeric ranges for the same metric and priority.
- Gaps when coverage is required.
- Missing boundary behavior.
- Duplicate category rules.
- Negative scores when not explicitly allowed.
- Invalid maximum scores.
- Circular formula dependencies.

### 9.7 Current GPA example

Business-provided rules:

```text
3.2 to 3.3 -> 5 points
greater than 3.3 and less than 3.5 -> 8 points
greater than 3.5 -> 10 points
```

Open issue:

```text
GPA == 3.5 is not covered.
```

Agents must not silently choose a value for GPA equal to 3.5. Treat the rule set as incomplete until the business owner confirms the boundary.

### 9.8 Score breakdown

The system must persist a reproducible score breakdown.

Example:

```json
{
  "items": [
    {
      "criterion": "GPA",
      "recognizedValue": 3.6,
      "ruleId": "rule-gpa-03",
      "score": 10
    },
    {
      "criterion": "Scientific publication",
      "recognizedValue": "INTERNATIONAL_CONFERENCE",
      "ruleId": "rule-pub-02",
      "score": 8
    }
  ],
  "totalScore": 18
}
```

Recommended score entities:

```text
ApplicationScore
ApplicationScoreItem
```

---

## 10. Ranking and Selection

### 10.1 Ranking

The default ranking order is:

```text
totalScore DESC
```

Tie-break rules are not yet confirmed.

Do not silently use submission time, GPA, student ID, or database order as a business tie-break rule.

### 10.2 Quota-based recommendation

When a cycle has a quota:

1. Calculate all eligible scores.
2. Sort by the approved ranking rules.
3. Assign ranks.
4. Mark the top `quota` records as system-recommended.
5. Allow the Major Head to approve the final list.

### 10.3 Manual override

If the Major Head chooses a final result different from the system recommendation:

- Require an override reason.
- Store the original recommendation.
- Store the final decision.
- Store the actor and timestamp.
- Add an audit log entry.

### 10.4 Suggested result values

Admission:

```text
ADMITTED
WAITLISTED
NOT_ADMITTED
DISQUALIFIED
```

Promotion:

```text
PROMOTED
RETAINED
REMOVED
COMPLETED
```

Common processing values:

```text
PENDING
NEEDS_SUPPLEMENT
```

`RETAINED`, `REMOVED`, and `WAITLISTED` must remain optional until confirmed by the business owner.

---

## 11. Program Enrollment and Progression

### 11.1 Enrollment creation

When an admission result is published as `ADMITTED`, create a program enrollment:

```text
studentId
programId
programVersionId
entryCycleId
currentKstnYear = 1
status = ACTIVE
admittedAt
```

### 11.2 Progression

When a promotion result is published as `PROMOTED`:

```text
currentKstnYear = targetKstnYear
```

Never overwrite progression history.

Recommended history entity:

```text
EnrollmentProgressionHistory
```

Fields:

```text
id
enrollmentId
evaluationCycleId
fromKstnYear
toKstnYear
decision
decisionReason
effectiveAt
decidedByUserId
createdAt
```

### 11.3 Enrollment status

Recommended values:

```text
ACTIVE
SUSPENDED
REMOVED
COMPLETED
WITHDRAWN
```

A student must not have two active enrollments in the same KSTN program.

---

## 12. Business Rules

### BR-001 — Unique institutional identity

`institutionalCode` and normalized `institutionalEmail` must be unique.

### BR-002 — Email ownership verification

A student account is not active until the email confirmation link is successfully processed.

### BR-003 — Dual login identifier

Authentication accepts either institutional code or institutional email.

### BR-004 — Single application per cycle

A student may have only one application per evaluation cycle.

### BR-005 — Eligibility

Only students matching the cycle's eligibility requirements may apply.

### BR-006 — Approved achievements only

Only approved application achievement snapshots contribute to scoring.

### BR-007 — Versioned scoring

Each evaluation cycle references exactly one scoring rule-set version.

### BR-008 — Historical immutability

New scoring rules must not change historical published results.

### BR-009 — Reproducible scoring

Each total score must have a persisted itemized breakdown.

### BR-010 — Publication controls official state

Admission or promotion becomes effective only after result publication.

### BR-011 — Separate year dimensions

University year and KSTN year must use separate fields and semantics.

### BR-012 — Single active enrollment

A student may not have multiple active enrollments in the same program.

### BR-013 — Mandatory override reason

Manual score or result overrides require a non-empty reason.

### BR-014 — Auditability

All review decisions, score overrides, result changes, publications, and progression changes must be audited.

### BR-015 — No destructive historical updates

Prior application snapshots, score breakdowns, and published decisions must not be deleted or overwritten during normal operations.

### BR-016 — Configurable program duration

The total number of KSTN years must be configurable.

### BR-017 — Configurable quotas

Admission and promotion quotas must be configurable per cycle.

### BR-018 — Normalized email

Institutional email must be trimmed and lowercased before uniqueness checks and persistence.

### BR-019 — Secure verification tokens

Store only hashed verification tokens. Tokens must expire and be single-use.

### BR-020 — No client-controlled authorization

Role assignment and privileged scope must never be accepted from public registration input.

---

## 13. Recommended Core Entities

```text
User
StudentProfile
StaffProfile
Role
Permission
RoleAssignment

Program
ProgramVersion
ProgramEnrollment
EnrollmentProgressionHistory

EvaluationCycle
EvaluationCriterion
ScoringRuleSet
ScoringRuleSetVersion
ScoringRule

AchievementType
StudentAchievement
File
AchievementFile

Application
ApplicationAchievement
ApplicationAchievementRevision
AchievementReview
ApplicationScore
ApplicationScoreItem
ApplicationDecision
ApplicationStatusHistory

EmailVerificationToken
AuthSession
Notification
AuditLog
```

---

## 14. Recommended Relations

```text
User
  ├── StudentProfile
  ├── StaffProfile
  ├── RoleAssignment
  ├── AuthSession
  └── EmailVerificationToken

StudentProfile
  ├── StudentAchievement
  ├── Application
  └── ProgramEnrollment

Program
  ├── ProgramVersion
  ├── EvaluationCycle
  └── ProgramEnrollment

EvaluationCycle
  ├── EvaluationCriterion
  ├── ScoringRuleSetVersion
  └── Application

Application
  ├── ApplicationAchievement
  ├── AchievementReview
  ├── ApplicationScore
  ├── ApplicationDecision
  └── ApplicationStatusHistory

ProgramEnrollment
  └── EnrollmentProgressionHistory
```

---

## 15. Minimum Database Constraints

Recommended unique constraints:

```text
User(institutionalCode)
User(institutionalEmail)
StudentProfile(userId)
StaffProfile(userId)
Application(evaluationCycleId, studentId)
ApplicationAchievement(applicationId, achievementSnapshotId)
ProgramEnrollment(studentId, programId, activeMarker)
ScoringRuleSetVersion(ruleSetId, versionNumber)
```

Recommended indexes:

```text
Application(evaluationCycleId, status)
Application(evaluationCycleId, totalScore)
Application(studentId, createdAt)
AchievementReview(reviewerUserId, decision)
RoleAssignment(userId, roleCode, status)
Notification(userId, isRead, createdAt)
AuditLog(entityType, entityId, createdAt)
EmailVerificationToken(userId, expiresAt, usedAt)
```

Recommended checks:

```text
quota IS NULL OR quota > 0
minimumRequiredScore IS NULL OR minimumRequiredScore >= 0
applicationStartAt < applicationEndAt
reviewStartAt <= reviewEndAt
sourceKstnYear IS NULL OR sourceKstnYear > 0
targetKstnYear IS NULL OR targetKstnYear > 0
```

---

## 16. Service Boundaries

Recommended backend modules:

```text
AuthModule
UsersModule
OrganizationsModule
ProgramsModule
EvaluationCyclesModule
AchievementsModule
FilesModule
ApplicationsModule
ReviewsModule
ScoringModule
RankingModule
EnrollmentsModule
NotificationsModule
AuditModule
```

### 16.1 AuthModule responsibilities

- Registration.
- Email verification.
- Login.
- Refresh session.
- Logout.
- Password reset.
- Account lockout.

### 16.2 ScoringModule responsibilities

- Rule validation.
- Score calculation.
- Score breakdown generation.
- Recalculation before publication.
- Prevention of recalculation for immutable published cycles.

### 16.3 RankingModule responsibilities

- Deterministic ordering using confirmed tie-break rules.
- Rank assignment.
- Quota recommendation.
- Rank snapshot persistence.

### 16.4 EnrollmentsModule responsibilities

- Admission enrollment creation.
- Promotion state changes.
- Completion.
- Progression history.

---

## 17. API Behavior Requirements

### 17.1 Registration

```text
POST /auth/student/register
```

Must not activate the account immediately.

### 17.2 Email verification

```text
GET or POST /auth/verify-email
```

The raw token is accepted once and checked against a stored hash.

### 17.3 Login

```text
POST /auth/login
```

Input:

```json
{
  "identifier": "student ID or EDU email",
  "password": "..."
}
```

### 17.4 Application submission

Submission must be transactional:

1. Validate eligibility.
2. Validate cycle is open.
3. Validate selected achievements belong to the student.
4. Create immutable snapshots.
5. Persist the application status transition.
6. Persist the submission timestamp.
7. Commit all changes together.

### 17.5 Publishing results

Publication must be transactional:

1. Validate all required reviews are complete.
2. Validate score calculation is current.
3. Freeze ranking and decision snapshots.
4. Apply enrollment or progression changes.
5. Mark cycle and results as published.
6. Create notifications.
7. Create audit logs.
8. Commit all changes together.

---

## 18. Security Requirements

- Hash passwords using a modern password hashing algorithm.
- Use HttpOnly secure cookies for refresh tokens when web architecture permits.
- Keep access tokens short-lived.
- Rate-limit registration, login, verification resend, and verification endpoints.
- Prevent account enumeration.
- Validate file type, size, and ownership.
- Use authorization checks based on role and scope.
- Do not trust client-provided score values.
- Do not trust client-provided role values.
- Do not expose raw storage keys when unnecessary.
- Sanitize filenames and user-provided text.
- Log privileged actions.

---

## 19. Acceptance Criteria

### AC-001 — Registration validation

Given a student ID `23456712`, registration succeeds only when the EDU email begins with `23456712.` and uses the configured IUH student domain.

### AC-002 — Verification required

A newly registered student cannot log in until the email confirmation link is successfully processed.

### AC-003 — Dual login

An active student can log in with either the student ID or the normalized EDU email using the same password.

### AC-004 — One application

The API rejects creation of a second application for the same student and cycle.

### AC-005 — Snapshot immutability

After application submission, editing the reusable base achievement does not alter the submitted application snapshot.

### AC-006 — Approved-only scoring

A rejected or pending achievement contributes zero points and does not appear as an approved score item.

### AC-007 — GPA boundary validation

A scoring rule set with an uncovered required boundary, such as GPA exactly equal to `3.5`, is rejected or marked invalid until corrected.

### AC-008 — Score breakdown

Every calculated total score includes itemized criterion values, matched rules, and awarded points.

### AC-009 — Quota recommendation

For a quota of 20, the system recommends at most 20 students according to the configured ranking rules.

### AC-010 — Manual override audit

A Major Head cannot override a recommendation without entering a reason. The override appears in the audit log.

### AC-011 — Admission enrollment

Publishing an `ADMITTED` result creates exactly one active enrollment with `currentKstnYear = 1`.

### AC-012 — Promotion history

Publishing a `PROMOTED` result updates the active enrollment and creates an immutable progression history record.

### AC-013 — Published rule immutability

Editing a new scoring rule version does not change scores or decisions in previously published cycles.

### AC-014 — Transactional publication

If enrollment creation or progression update fails, the cycle must not be partially marked as published.

---

## 20. Non-Goals Unless Confirmed

Do not implement the following as final business behavior without explicit confirmation:

- Automatic tie-breaking by submission time.
- Automatic removal from KSTN after a failed promotion.
- Reuse of previously approved achievements without re-review.
- Unlimited reuse of the same achievement across cycles.
- Unlimited accumulation of multiple achievements in one category.
- Appeal or complaint workflow.
- Multi-stage approval beyond the Major Head.
- Digital signatures.
- External integration with IUH academic systems.
- Automatic GPA synchronization.
- Waiting-list behavior.
- Student withdrawal and re-entry rules.

Interfaces may remain extensible for these features, but the agent must not invent final rules.

---

## 21. Open Business Questions

1. What score should GPA exactly equal to `3.5` receive?
2. Does GPA below `3.2` result in zero points or ineligibility?
3. What are the tie-break rules?
4. Can an achievement used in one year be reused in later years?
5. Must an already approved achievement be reviewed again for each cycle?
6. Are all publications accumulated or only the highest-valued publication?
7. Is there a per-category maximum score?
8. Is there an overall maximum score?
9. Does promotion use a quota or only a minimum score?
10. What happens after promotion failure?
11. Is retaining the same KSTN year allowed?
12. Can a removed student apply again?
13. How many supplementation rounds are allowed?
14. May the Major Head manually change calculated points?
15. Who is authorized to publish the final result?
16. How many KSTN years exist?
17. Can students withdraw submitted applications?
18. What achievement date range is valid?
19. What file formats and maximum sizes are accepted?
20. Is GPA manually entered, imported, or synchronized?
21. Are rank and score visible before publication?
22. Is a waiting list required?
23. Are multiple approval levels required?
24. Is a formal appeal process required?

---

## 22. Agent Execution Directives

All AI agents working on this system must follow these directives:

```text
1. Do not hard-code scoring thresholds, quotas, or program duration.
2. Keep universityYear and kstnYear separate.
3. Use one evaluation-cycle abstraction for admission, promotion, and completion.
4. Version every scoring rule set.
5. Snapshot application data at submission time.
6. Store itemized score calculations.
7. Preserve all historical decisions and progression events.
8. Require reasons for manual score or result overrides.
9. Treat the Major Head as the final decision-maker only where confirmed.
10. Never infer unresolved business rules.
11. Design achievement types to be extensible.
12. Validate rule overlaps and uncovered boundaries.
13. Use transactions for submission and result publication.
14. Apply role-and-scope authorization on every privileged operation.
15. Keep audit logs for every sensitive state transition.
16. Do not mutate published cycles or historical application results.
17. Do not trust client-provided score, rank, role, or decision values.
18. Prefer explicit domain enums and state transitions over arbitrary strings.
19. Use database constraints in addition to service-level validation.
20. Surface unresolved questions instead of silently choosing defaults.
```

---

## 23. Reference Scenario

### Cycle configuration

```text
Cycle type: ADMISSION
Academic year: 2026-2027
Eligible university year: 2
Target KSTN year: 1
Quota: 20
```

### Example scoring rules

```text
GPA 3.20 to 3.30 -> 5
GPA greater than 3.30 and less than 3.50 -> 8
GPA 3.50 or greater -> 10

National publication -> 5
International publication -> 8
Scopus Q1/Q2 publication -> 15
```

The `GPA >= 3.50` rule above is only an example of a corrected configuration. It must not be treated as confirmed until the business owner approves it.

### Student application

```text
Student ID: 23456712
GPA: 3.60
International publication count: 1
```

Approved scoring result:

```text
GPA -> 10
International publication -> 8
Total -> 18
```

Ranking:

```text
12 of 50
```

For a quota of 20, the system recommends the student.

After publication:

```text
Decision: ADMITTED
University year: 2
KSTN year: 1
```

At the next promotion cycle:

```text
Previous KSTN year: 1
Target KSTN year: 2
Decision: PROMOTED
University year: 3
```

The original admission and KSTN-year-1 evaluation records remain immutable.
