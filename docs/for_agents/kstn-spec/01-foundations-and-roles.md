# KSTN Program Management - Foundations and roles

> Part of the normative KSTN agent specification. Return to [the specification index](../KSTN_Agent_Spec_EN.md) for the reading order.

## 1. Purpose

This document is the machine-oriented implementation specification for the KSTN program.

The system must support:

1. Student account registration using an IUH student ID and EDU email.
2. Email verification through a confirmation link.
3. Student authentication using either student ID or EDU email.
4. Reusable student achievement records with supporting evidence.
5. Achievement review by the Major Head or a delegated KSTN Program Coordinator.
6. Configurable score conversion rules.
7. Admission into the KSTN program.
8. Annual promotion to the next KSTN year.
9. Ranking and quota-based selection.
10. Immutable historical results and complete auditability.
11. Read-only program information views for senior institutional stakeholders.
12. Organizational structure management by Faculty Administrators.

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

### 2.3 Entry cohort code (`K`)

`entryCohortCode` identifies the cohort in which the student originally entered the university. It is immutable for that student and is not a counter that advances with each academic year.

For an entry year `Y`, the institution uses `K(Y - 2004)`; therefore, a student entering in 2022 belongs to `K18` permanently, including in 2023 and later academic years. Store the entry year and cohort code independently from `universityYear` and `kstnYear`.

An admission cycle is cohort-specific: it opens after the designated cohort completes university Year 1, and its KSTN cohort code must equal the `entryCohortCode` of every student being considered. For example, the admission cycle for students who entered in 2022 is the KSTN `K18` cycle; it must never be relabeled as `K19` merely because the calendar or academic year changes.

### 2.4 Evaluation cycle

A configurable period during which students submit applications and are evaluated.

Supported cycle types:

```text
ADMISSION
PROMOTION
COMPLETION
```

### 2.5 Achievement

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

### 2.6 Application

A cycle-specific submission created by a student. An application contains snapshots of selected achievements and all scoring outputs relevant to that cycle.

### 2.7 Scoring rule

A versioned configuration that converts an achievement value or category into points.

### 2.8 Major-owned criteria profiles and intra-faculty inheritance

A criteria profile is created by a major and belongs to exactly one faculty through
that origin major. It is initially usable only by KSTN programs of the origin major.

When the origin major publishes a criteria-profile version, every other major and
KSTN program in the same faculty may inherit that published version. A criteria
profile must never be discovered, attached, copied, or used by a major or program
in another faculty.

The publishing event must record the origin Major Head, source version, timestamp,
and audit event. A program version must retain an immutable reference to the
inherited criteria-profile version: later edits, withdrawal, or archival do not
change that program version or a published evaluation cycle.

### 2.9 Faculty-to-program responsibility hierarchy

A Faculty Administrator manages the assigned faculty's information and assigns or
revokes multiple Major Heads and KSTN Program Coordinators within the same faculty.
A Major Head is the higher business
authority for their assigned major; they own CRUD and publication of programs and
criteria for that major and oversee the KSTN Program Coordinators assigned to its
programs.

A KSTN Program Coordinator is subordinate in business authority to the relevant
Major Head. The coordinator performs CRUD and operational review explicitly
delegated for an assigned program, but cannot make a final business decision,
override a Major Head, publish results, or act outside the assigned program. The
Major Head remains the final decision-maker for the major.

Both the Faculty Administrator and the relevant Major Head may assign a KSTN
Program Coordinator. A Faculty Administrator may assign a coordinator only to a
program in the administrator's faculty. A Major Head may assign a coordinator only
to a program belonging to that Major Head's assigned major. Every assignment,
replacement, and revocation requires an audit record.

---

## 3. Actors and Permissions

Eight actors are identified in the system use case diagram. The table below summarizes their access levels:

| Actor | Vietnamese Name | Review Applications | Configure Cycles | Manage Organization | View Program Info |
|---|---|:---:|:---:|:---:|:---:|
| Student | Sinh viÃªn | â€” | â€” | â€” | Own data only |
| School Leadership | Ban lÃ£nh Ä‘áº¡o nhÃ  trÆ°á»ng | â€” | â€” | â€” | Institution-wide |
| Academic Affairs Rep. | Äáº¡i diá»‡n phÃ²ng Ä‘Ã o táº¡o | â€” | â€” | â€” | Institution-wide |
| KSTN Program Coordinator | NgÆ°á»i phá»¥ trÃ¡ch KSTN | âœ“ (delegated) | â€” | â€” | Assigned program |
| Major Head | Chá»§ nhiá»‡m ngÃ nh | âœ“ (full authority) | âœ“ | â€” | Own major |
| Faculty Leadership Rep. | Äáº¡i diá»‡n ban lÃ£nh Ä‘áº¡o khoa | â€” | â€” | â€” | Faculty scope |
| Faculty Administrator | Quáº£n trá»‹ khoa | â€” | â€” | âœ“ | Faculty scope |
| System Administrator | Quáº£n trá»‹ viÃªn há»‡ thá»‘ng | â€” | â€” | âœ“ (all) | All |

---

### 3.1 Student

A student may:

- Register using student ID and IUH EDU email.
- Confirm the EDU email by opening a verification link.
- Log in using student ID or EDU email.
- Create, edit, and delete draft achievements.
- Upload evidence files, including:
  - Foreign language certificates.
  - Evidence for accumulated achievements.
  - Scientific research publications.
- Submit achievements for review.
- Create one application per evaluation cycle.
- Select achievements for an application.
- Submit or resubmit an application.
- View review status, score breakdown, ranking when published, and final result.
- Submit an annual promotion application when eligible.
- View the KSTN program curriculum framework.

---

### 3.2 School Leadership

The School Leadership (Rector, Vice Rector, or equivalent senior institutional officers) may:

- View high-level program information for all KSTN programs across the institution.
- View information about Major Heads responsible for majors with KSTN programs.
- View information about the Faculty Administrators responsible for KSTN programs.
- View information about department administrators participating in KSTN programs.
- Monitor aggregate enrollment counts and cycle outcomes at an institutional summary level.

The School Leadership may **not**:

- Approve or reject student applications.
- Modify scoring criteria or rules.
- Create or configure evaluation cycles.
- Assign personnel roles in any program.

> **Implementation note:** This role requires read-only access scoped to the program information view. No mutation endpoints should be accessible under this role.

---

### 3.3 Academic Affairs Office Representative

The Academic Affairs Office Representative (a delegate authorized by the academic affairs office) may:

- View all active KSTN programs across the institution.
- View the list of majors and KSTN programs per faculty.
- View general information about evaluation cycles (dates, quota, results).
- View aggregate enrollment and admission outcomes.

The Academic Affairs Representative may **not**:

- Approve or reject student applications.
- Modify scoring criteria or rules.
- Create or configure evaluation cycles.
- Assign personnel roles in any program.

> **Implementation note:** Same read-only scope as School Leadership but scoped to program-level data. Both roles share the same protected read-only information layer.

---

### 3.4 KSTN Program Coordinator

The KSTN Program Coordinator (assigned by either the Faculty Administrator or the
relevant Major Head to a specific program) may:

- Log in to the system.
- View and update their own personal profile.
- CRUD the assigned program, its criteria, and scoring rules. Publishing a
  criteria-profile version remains the Major Head's authority.
- View the list of students admitted to their assigned KSTN program.
- View individual student application details within their assigned scope.
- Review student applications within the scope delegated by the Major Head:
  - Approve achievements.
  - Reject achievements (with mandatory reason).
  - Request supplementation (with mandatory instruction).
  - Record review comments.
- Review admission applications (`ADMISSION` cycle type).
- Review promotion applications (`PROMOTION` cycle type, referred to as "continuing study review").
- Track review progress for cycles under their responsibility.
- View audit history scoped to their assigned program.

The KSTN Program Coordinator may **not**:

- Create or configure evaluation cycles.
- Publish final cycle results (this authority belongs to the Major Head).
- Assign personnel.
- Override or alter published results.

> **Implementation note:** The coordinator's review decisions feed into the cycle but are subject to final approval by the Major Head before publication. The system must distinguish coordinator review records from Major Head final decisions in the audit trail.

---

### 3.5 Major Head

The Major Head (the business decision authority for the major, assigned by the Faculty Administrator) may:

- Log in to the system.
- View and update their own personal profile.
- Manage their assigned major information.
- Create, read, update, version, publish, archive, and attach programs and criteria
  profiles for their assigned major.
- Create and configure evaluation cycles for both admission and promotion.
- Configure quota, eligibility rules, dates, scoring criteria, and scoring rules.
- Assign or revoke KSTN Program Coordinators for programs belonging to their
  assigned major.
- Review achievement snapshots submitted in applications.
- Approve, reject, or request supplementation.
- View calculated scores and rankings.
- Approve admission results (final decision).
- Approve promotion results (final decision).
- Override a calculated score or system recommendation (mandatory reason required).
- Publish final results.
- View audit history for their major.

---

### 3.6 Faculty Leadership Representative

The Faculty Leadership Representative (a delegate from the faculty's leadership board) may:

- Log in to the system.
- View and update their own personal profile.
- View KSTN program information for all majors within their faculty.
- View the list of KSTN students and cycle outcomes within their faculty scope.
- View information about Program Coordinators and Major Heads within their faculty.

The Faculty Leadership Representative may **not**:

- Approve or reject student applications.
- Modify scoring criteria or rules.
- Create or configure evaluation cycles.
- Assign personnel roles.

> **Implementation note:** This role has a read-only scope bounded to their faculty. Unlike School Leadership (institution-wide), this role sees only programs, cycles, and results belonging to their faculty.

---

### 3.7 Faculty Administrator

The Faculty Administrator (the administrative manager of a faculty within the system, distinct from the System Administrator) may:

- Log in to the system.
- Manage the assigned faculty's information and organizational structure.
- Assign Major Heads to majors within their faculty.
- Assign KSTN Program Coordinators to programs within their faculty.

These are the Faculty Administrator's only normal business-management powers.

The Faculty Administrator may **not**:

- Directly approve or reject student applications.
- CRUD programs or criteria profiles.
- Assign business roles outside their own faculty.
- Manage system-level technical configuration.
- Access data or users outside their authorized faculty scope.

---

### 3.8 System Administrator

The System Administrator (the technical manager of the entire software platform) may:

- Manage all user accounts across all faculties and scopes.
- Assign and revoke roles at any level.
- Manage system technical configuration and infrastructure.
- Monitor system logs and audit logs.
- Resolve account, data, or access incidents across all scopes.
- Approve or reject submitted applications, and review their achievements, while the relevant cycle is `UNDER_REVIEW`.
- Perform data backup and recovery.
- Manage technical infrastructure (servers, databases, storage).

The System Administrator may **not**:

- Approve or reject draft applications, or applications outside an active `UNDER_REVIEW` cycle.
- Override published business decisions made by a Major Head, except through a formally authorized escalation path that is fully audited.

> **Implementation note:** System Administrators have elevated technical privilege but must not bypass business-layer authorization checks. Their application-review mutations must produce an audit log entry with the actor, before/after state, and timestamp.

---

