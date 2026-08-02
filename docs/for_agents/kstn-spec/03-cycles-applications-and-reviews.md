# KSTN Program Management - Cycles, applications, and reviews

> Part of the normative KSTN agent specification. Return to [the specification index](../KSTN_Agent_Spec_EN.md) for the reading order.

## 6. Evaluation Cycle Model

A unified cycle model should be used for admission and annual promotion.

Recommended fields:

```text
id
programId
majorId
academicYear
cohortCode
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
cohortCode = the entry cohort being considered, e.g. K18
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
- A cycle must not be opened if no Major Head and no Program Coordinator are assigned to the program.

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

