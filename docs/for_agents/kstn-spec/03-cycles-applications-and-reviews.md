# KSTN Program Management - Cycles, applications, and reviews

> Part of the normative KSTN agent specification. Return to [the specification index](../KSTN_Agent_Spec_EN.md) for the reading order.

## 6. Evaluation Cycle Model

A unified cycle model is used for admission, promotion, and completion reviews.

There is no KSTN academic-year concept: a review never advances a year, changes a
class, or changes the entry cohort. The `sourceKstnYear` and `targetKstnYear`
fields remain on historical documents only and must not be read or written by new
business logic.

Recommended fields:

```text
id
programId
majorId
academicYear
cohortCode
cycleType
name
eligibleUniversityYear   # admission cycles only
quota                    # admission cycles only
minimumRequiredScore
applicationStartAt
applicationEndAt
reviewStartAt
reviewEndAt
status
criteriaSetVersionId
rosterLockKey            # programId while a promotion/completion cycle is running
createdByUserId
createdAt
updatedAt
publishedAt
```

### 6.1 Cycle type semantics

#### ADMISSION

Students register themselves; paper submissions stay supported.

```text
eligibleUniversityYear = configured value, e.g. 2
cohortCode = the entry cohort being considered, e.g. K18
```

#### PROMOTION and COMPLETION

The applicant list is not built by students. When the cycle is first moved to
`OPEN`, the system creates one application per `ACTIVE` enrollment of the program,
in the same transaction, and that list is then frozen: closing and reopening the
cycle does not rebuild it, and students enrolled afterwards are not added.

A program may have at most one promotion or completion cycle in `OPEN`, `CLOSED`,
`UNDER_REVIEW`, or `RESULT_READY` at a time, enforced by a partial unique index on
`rosterLockKey`. Several drafts may be prepared in parallel.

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
- A cycle must reference one immutable scoring rule-set version. The version must be
  published, still available, non-empty, of the cycle's own `templateKind`, and inside
  the program's entry cohort and publication scope. It does not need to be attached to
  the program: programs no longer carry criteria.
- A cycle must not be opened if no Major Head and no Program Coordinator are assigned to the program.
- A promotion or completion cycle must not be opened when the program has no `ACTIVE` students.

---

## 7. Application Model

### 7.1 Application statuses

```text
DRAFT                 # admission only, private to the student
AWAITING_SUBMISSION   # roster row created when a promotion/completion cycle opens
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

Reviewers see `AWAITING_SUBMISSION` rows of the cycles assigned to them; admission
drafts stay private. An application that has not been submitted cannot be approved,
but it can be asked for supplements or concluded as not passing, with a reason.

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
- Only eligible students may create an application in an admission cycle.
- In a promotion or completion cycle a student may only open and submit the
  application created for their own enrollment when the roster was frozen. Paper
  submissions update that row instead of adding a new one.
- A reviewer decision is normalized on the server per cycle type:
  approved is `ADMITTED` / `PROMOTED` / `COMPLETED`, not approved is `NOT_ADMITTED`
  for admission and `REMOVED` for promotion and completion. `PROMOTED` is kept for
  compatibility and now reads as "eligible to continue studying".
- A promotion or completion cycle cannot reach `RESULT_READY` while any application
  has no final decision; nothing is auto-failed on that path.
- Publishing applies the decisions to the exact enrollments captured in the roster,
  writes history and audit in one transaction, and never changes the class or the
  entry cohort. Publishing again has no further effect.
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
criteriaSetVersionId
submittedAt
```

Do not calculate historical results from the student's current mutable profile.

---

## 8. Achievement Review Inside an Application

Review must occur against the application achievement snapshot, not only the reusable base achievement.

Both the Major Head and a delegated KSTN Program Coordinator may perform reviews. The system must record the reviewer's role for each decision.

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
reviewerRole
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
- The `reviewerRole` field must distinguish between Major Head and Program Coordinator reviews in the audit trail.

---

