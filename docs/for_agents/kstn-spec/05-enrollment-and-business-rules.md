# KSTN Program Management - Enrollment and business rules

> Part of the normative KSTN agent specification. Return to [the specification index](../KSTN_Agent_Spec_EN.md) for the reading order.

## 11. Program Enrollment and Progression

### 11.1 Enrollment creation

When an admission result is published as `ADMITTED`, create a program enrollment:

```text
studentId
programId
programVersionId
entryCycleId
currentKstnYear = 1   # historical field, no longer advanced by reviews
status = ACTIVE
admittedAt
```

### 11.2 Progression

When a promotion result is published as `PROMOTED`:

```text
currentKstnYear stays unchanged   # promotion keeps the student ACTIVE only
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

### BR-001 â€” Unique institutional identity

`institutionalCode` and normalized `institutionalEmail` must be unique.

### BR-002 â€” Email ownership verification

A student account is not active until the email confirmation link is successfully processed.

### BR-003 â€” Dual login identifier

Authentication accepts either institutional code or institutional email.

### BR-004 â€” Single application per cycle

A student may have only one application per evaluation cycle.

### BR-005 â€” Eligibility

Only students matching the cycle's eligibility requirements may apply.

### BR-006 â€” Approved achievements only

Only approved application achievement snapshots contribute to scoring.

### BR-007 â€” Versioned scoring

Each evaluation cycle references exactly one scoring rule-set version.

### BR-008 â€” Historical immutability

New scoring rules must not change historical published results.

### BR-009 â€” Reproducible scoring

Each total score must have a persisted itemized breakdown.

### BR-010 â€” Publication controls official state

Admission or promotion becomes effective only after result publication.

### BR-011 â€” Separate year and cohort dimensions

`universityYear`, `kstnYear`, and immutable `entryCohortCode` must use separate fields and semantics. A student's `entryCohortCode` does not change as academic years pass. An admission cycle must use the same `cohortCode` as every eligible applicant's `entryCohortCode` and must open only after that cohort completes university Year 1.

### BR-012 â€” Single active enrollment

A student may not have multiple active enrollments in the same program.

### BR-013 â€” Mandatory override reason

Manual score or result overrides require a non-empty reason.

### BR-014 â€” Auditability

All review decisions, score overrides, result changes, publications, and progression changes must be audited.

### BR-015 â€” No destructive historical updates

Prior application snapshots, score breakdowns, and published decisions must not be deleted or overwritten during normal operations.

### BR-016 â€” Configurable program duration

The total number of KSTN years must be configurable.

### BR-017 â€” Configurable quotas

Admission and promotion quotas must be configurable per cycle.

### BR-018 â€” Normalized email

Institutional email must be trimmed and lowercased before uniqueness checks and persistence.

### BR-019 â€” Secure verification tokens

Store only hashed verification tokens. Tokens must expire and be single-use.

### BR-020 â€” No client-controlled authorization

Role assignment and privileged scope must never be accepted from public registration input.

### BR-021 â€” Tiered review authority

The Major Head holds final decision authority for all application outcomes. The KSTN Program Coordinator may review and record decisions within explicitly delegated scope, but final result publication belongs to the Major Head. The audit trail must record which role performed each review action.

### BR-022 â€” Read-only stakeholder isolation

School Leadership, Academic Affairs Office Representatives, and Faculty Leadership Representatives must be restricted to read-only endpoints. The system must enforce this at the authorization layer, not merely at the UI layer.

### BR-023 â€” Mandatory assignment before cycle opens

A KSTN program must have at least one assigned Major Head and one assigned Program Coordinator before an evaluation cycle can transition to `OPEN` status.

### BR-024 â€” Faculty management and assignment scope isolation

A Faculty Administrator may manage the assigned faculty's information and may
assign, replace, or revoke Major Heads and KSTN Program Coordinators within that
faculty. A Major Head
may CRUD programs and criteria for their assigned major and may assign, replace,
or revoke coordinators only for programs in that major. A Program Coordinator may
CRUD only the assigned program and its criteria; criteria publication remains the
Major Head's authority. Cross-faculty access is not permitted. Faculty Administrators cannot CRUD programs or
criteria and cannot directly approve or reject student applications.

### BR-026 â€” Major-originated criteria publishing

A criteria profile originates from one major. Before publication it is usable only
by programs of that origin major. A published criteria-profile version may be
inherited by any program in the same faculty and by no program in another faculty.
The publication actor, source version, timestamp, and audit event are mandatory.

### BR-027 â€” Immutable inherited criteria

A program version and an evaluation cycle retain the exact criteria-profile version
they selected. Subsequent edits, unpublishing, or archiving cannot alter those
historical references.

### BR-025 â€” System Administrator audit trail

All data mutations performed by a System Administrator outside the normal business workflow must produce an audit log entry containing the actor identity, timestamp, affected entity, before-state, after-state, and a mandatory justification reason.

---

