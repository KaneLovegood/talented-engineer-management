# KSTN Program Management - API, security, and acceptance criteria

> Part of the normative KSTN agent specification. Return to [the specification index](../KSTN_Agent_Spec_EN.md) for the reading order.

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

### 17.6 Program information view

Read-only endpoints for School Leadership, Academic Affairs Representatives, and Faculty Leadership Representatives must:

- Return aggregate data only (program names, enrollment counts, cycle status).
- Never expose individual student PII beyond what is explicitly confirmed with the business owner.
- Be served from endpoints that enforce read-only role codes at the authorization layer.

---

## 18. Security Requirements

- Hash passwords using a modern password hashing algorithm.
- Use HttpOnly secure cookies for refresh tokens when web architecture permits.
- Keep access tokens short-lived.
- Rate-limit registration, login, verification resend, and verification endpoints.
- Prevent account enumeration.
- Validate file type, size, and ownership.
- Use authorization checks based on role code and organizational scope on every privileged operation.
- Do not trust client-provided score values.
- Do not trust client-provided role values.
- Do not expose raw storage keys when unnecessary.
- Sanitize filenames and user-provided text.
- Log privileged actions, especially those performed by System Administrators.
- Enforce scope isolation: Faculty Administrators and Faculty Leadership Representatives must not access data from other faculties.
- Derive faculty and major scope from authenticated assignments and target records;
  never trust client-provided faculty, major, program, criteria owner, publication,
  or assignment scope.
- Permit inheritance only for a `PUBLISHED` criteria-profile version whose origin
  major and target program belong to the same faculty. Return 403 without exposing
  cross-faculty data otherwise.
- Audit every criteria-profile mutation, publication/unpublication, program
  attachment, and Major Head or Program Coordinator assignment change.

---

## 19. Acceptance Criteria

### AC-001 â€” Registration validation

Given a student ID `23456712`, registration succeeds only when the EDU email begins with `23456712.` and uses the configured IUH student domain.

### AC-002 â€” Verification required

A newly registered student cannot log in until the email confirmation link is successfully processed.

### AC-003 â€” Dual login

An active student can log in with either the student ID or the normalized EDU email using the same password.

### AC-004 â€” One application

The API rejects creation of a second application for the same student and cycle.

### AC-005 â€” Snapshot immutability

After application submission, editing the reusable base achievement does not alter the submitted application snapshot.

### AC-006 â€” Approved-only scoring

A rejected or pending achievement contributes zero points and does not appear as an approved score item.

### AC-007 â€” GPA boundary validation

A scoring rule set with an uncovered required boundary, such as GPA exactly equal to `3.5`, is rejected or marked invalid until corrected.

### AC-008 â€” Score breakdown

Every calculated total score includes itemized criterion values, matched rules, and awarded points.

### AC-009 â€” Quota recommendation

For a quota of 20, the system recommends at most 20 students according to the configured ranking rules.

### AC-010 â€” Manual override audit

A Major Head cannot override a recommendation without entering a reason. The override appears in the audit log.

### AC-011 â€” Admission enrollment

Publishing an `ADMITTED` result creates exactly one active enrollment with `currentKstnYear = 1`.

### AC-012 â€” Promotion history

Publishing a `PROMOTED` result updates the active enrollment and creates an immutable progression history record.

### AC-013 â€” Published rule immutability

Editing a new scoring rule version does not change scores or decisions in previously published cycles.

### AC-014 â€” Transactional publication

If enrollment creation or progression update fails, the cycle must not be partially marked as published.

### AC-015 â€” Read-only stakeholder cannot mutate

A user authenticated with the `SCHOOL_LEADERSHIP`, `ACADEMIC_AFFAIRS_REPRESENTATIVE`, or `FACULTY_LEADERSHIP_REPRESENTATIVE` role receives a 403 response on any create, update, or delete endpoint. This must be enforced at the authorization middleware layer.

### AC-016 â€” Program Coordinator review scope

A KSTN Program Coordinator can review and record decisions on student applications for programs they are assigned to. Attempts to review applications outside their assigned program scope return a 403 response.

### AC-017 â€” Faculty Administrator cannot approve applications

A user with the `FACULTY_ADMINISTRATOR` role cannot call application approval or result publication endpoints. Attempts return a 403 response.

### AC-018 â€” Role assignment authorization

A `FACULTY_ADMINISTRATOR` may assign a `MAJOR_HEAD` only within the administrator's
faculty, and may assign a `KSTN_PROGRAM_COORDINATOR` to any program in that
faculty. A `MAJOR_HEAD` may assign, replace, or revoke a
`KSTN_PROGRAM_COORDINATOR` only for programs in the Major Head's assigned major.
Self-assignment, client-provided scope escalation, and all cross-faculty
assignments must be rejected and audited.

### AC-019 â€” Mandatory assignment before cycle opens

A cycle transition to `OPEN` status fails if no `MAJOR_HEAD` and no `KSTN_PROGRAM_COORDINATOR` are assigned to the program.

### AC-020 â€” System Administrator audit trail

Every data mutation performed by a `SYSTEM_ADMINISTRATOR` outside the normal business workflow produces an audit log entry. Entries missing a justification reason must cause the operation to fail.

### AC-021 â€” Intra-faculty criteria inheritance

An unpublished criteria-profile version is selectable only by programs of its
origin major. Once published, it is selectable by programs of every major in the
same faculty. A request to discover, attach, copy, or use it from a different
faculty returns 403 and exposes no criteria data.

### AC-022 â€” Published criteria audit and immutability

Publishing a criteria-profile version persists the origin Major Head, source
version, timestamp, and audit record. A later edit, unpublication, or archive does
not change a program version or evaluation cycle that already selected that version.

### AC-023 â€” Faculty Administrator business boundary

Within the assigned faculty, a Faculty Administrator can manage faculty information
and assign Major Heads or Program Coordinators. CRUD program/criteria operations belong to the Major Head
within its major and to a Program Coordinator only within its assigned program;
criteria publication remains the Major Head's authority. Faculty Administrator attempts to CRUD programs or criteria, operate
outside the faculty, review applications, make final decisions, or publish results
return 403.

---

