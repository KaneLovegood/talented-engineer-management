# KSTN Program Management - Data model and service boundaries

> Part of the normative KSTN agent specification. Return to [the specification index](../KSTN_Agent_Spec_EN.md) for the reading order.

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
CriteriaProfile
CriteriaProfileVersion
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

### 13.1 Role code reference

The following role codes correspond to the eight actors in the use case diagram:

```text
STUDENT
SCHOOL_LEADERSHIP
ACADEMIC_AFFAIRS_REPRESENTATIVE
KSTN_PROGRAM_COORDINATOR
MAJOR_HEAD
FACULTY_LEADERSHIP_REPRESENTATIVE
FACULTY_ADMINISTRATOR
SYSTEM_ADMINISTRATOR
```

Use these codes in `RoleAssignment.roleCode`. Authorization middleware must resolve permissions from these codes, not from raw user input.

---

## 14. Recommended Relations

```text
User
  â”œâ”€â”€ StudentProfile
  â”œâ”€â”€ StaffProfile
  â”œâ”€â”€ RoleAssignment
  â”œâ”€â”€ AuthSession
  â””â”€â”€ EmailVerificationToken

StudentProfile
  â”œâ”€â”€ StudentAchievement
  â”œâ”€â”€ Application
  â””â”€â”€ ProgramEnrollment

Program
  â”œâ”€â”€ ProgramVersion
  â”œâ”€â”€ CriteriaProfileVersion (selected immutable version)
  â”œâ”€â”€ EvaluationCycle
  â””â”€â”€ ProgramEnrollment

EvaluationCycle
  â”œâ”€â”€ EvaluationCriterion
  â”œâ”€â”€ ScoringRuleSetVersion
  â””â”€â”€ Application

Application
  â”œâ”€â”€ ApplicationAchievement
  â”œâ”€â”€ AchievementReview
  â”œâ”€â”€ ApplicationScore
  â”œâ”€â”€ ApplicationDecision
  â””â”€â”€ ApplicationStatusHistory

ProgramEnrollment
  â””â”€â”€ EnrollmentProgressionHistory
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
CriteriaProfileVersion(criteriaProfileId, versionNumber)
RoleAssignment(userId, roleCode, scopeId, status)
```

Recommended indexes:

```text
EvaluationCycle(rosterLockKey) UNIQUE WHERE rosterLockKey IS A STRING
Application(evaluationCycleId, enrollmentId)
Application(evaluationCycleId, status)
Application(evaluationCycleId, totalScore)
Application(studentId, createdAt)
AchievementReview(reviewerUserId, decision)
RoleAssignment(userId, roleCode, status)
Notification(userId, isRead, createdAt)
AuditLog(entityType, entityId, createdAt)
AuditLog(actorUserId, createdAt)
EmailVerificationToken(userId, expiresAt, usedAt)
```

Recommended checks:

```text
quota IS NULL OR quota > 0
minimumRequiredScore IS NULL OR minimumRequiredScore >= 0
applicationStartAt < applicationEndAt
reviewStartAt <= reviewEndAt
sourceKstnYear IS NULL OR sourceKstnYear > 0   # historical data only
targetKstnYear IS NULL OR targetKstnYear > 0   # historical data only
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

### 16.5 OrganizationsModule responsibilities

- Faculty and major management.
- Faculty-scoped faculty-information management and role assignment: a Faculty
  Administrator manages the assigned faculty and assigns Major Heads and Program
  Coordinators within it.
- Major-scoped program and criteria CRUD, versioning, publishing, and archival.
  Criteria are no longer attached to a program: a rule set is classified by
  `templateKind` and publication scope, and each review cycle picks its own version.
  A program can therefore be created before any rule set exists.
- Program Coordinator CRUD for an assigned program and its criteria; only the
  Major Head may publish a criteria-profile version.
- A Major Head assigns Program Coordinators only within that Major Head's major.
- Scope validation for criteria inheritance and all Faculty Administrator or Major
  Head operations.

---

