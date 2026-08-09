# KSTN Program Management - Open questions and agent directives

> Part of the normative KSTN agent specification. Return to [the specification index](../KSTN_Agent_Spec_EN.md) for the reading order.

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
- Notifications pushed to School Leadership or Academic Affairs Representatives upon cycle publication.
- Granular permission delegation from Major Head to Program Coordinator beyond what is confirmed.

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
25. What is the exact scope of delegation from the Major Head to the KSTN Program Coordinator? Can the coordinator make final decisions on individual achievements, or only recommend?
26. What level of data detail (individual student records vs. aggregate summary) should School Leadership and Academic Affairs Representatives be allowed to see?
27. Should Faculty Leadership Representatives receive automated notifications when cycle results are published within their faculty?

---

## 22. Agent Execution Directives

All AI agents working on this system must follow these directives:

```text
1.  Do not hard-code scoring thresholds, quotas, or program duration.
2.  Keep universityYear, kstnYear, and immutable entryCohortCode separate; do not increment a cohort code as academic years pass.
3.  Use one evaluation-cycle abstraction for admission, promotion, and completion.
4.  Version every scoring rule set.
5.  Snapshot application data at submission time.
6.  Store itemized score calculations.
7.  Preserve all historical decisions and progression events.
8.  Require reasons for manual score or result overrides.
9.  Treat the Major Head as the final decision-maker for all business outcomes.
10. Never infer unresolved business rules.
11. Design achievement types to be extensible.
12. Validate rule overlaps and uncovered boundaries.
13. Use transactions for submission and result publication.
14. Apply role-code and organizational-scope authorization on every privileged operation.
15. Keep audit logs for every sensitive state transition.
16. Do not mutate published cycles or historical application results.
17. Do not trust client-provided score, rank, role, or decision values.
18. Prefer explicit domain enums and state transitions over arbitrary strings.
19. Use database constraints in addition to service-level validation.
20. Surface unresolved questions instead of silently choosing defaults.
21. Enforce scope isolation: Faculty Administrators and Faculty Leadership Representatives
    must not access or mutate data outside their authorized faculty.
22. Record the reviewer's role code (MAJOR_HEAD or KSTN_PROGRAM_COORDINATOR) on every
    review action for auditability.
23. Reject any cycle transition to OPEN if the program lacks an assigned Major Head
    and Program Coordinator.
24. Restrict School Leadership, Academic Affairs Representatives, and Faculty Leadership
    Representatives to read-only endpoints at the authorization layer, not only the UI layer.
25. Require a justification reason on every System Administrator data mutation outside
    the normal business workflow.
26. Treat criteria profiles as major-originated and faculty-scoped. Before
    publication they are private to the origin major; after publication, permit
    inheritance only by programs in the same faculty. Faculty Administrators manage
    faculty information and assign roles; Major Heads own major-scoped program/criteria CRUD and publication;
    Coordinators may CRUD only explicitly delegated programs.
27. Allow a Faculty Administrator to assign Major Heads and Program Coordinators in
    the faculty, and a Major Head to assign Program Coordinators only in that Major
    Head's major. Audit every assignment, replacement, and revocation.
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
Assigned Major Head: staff-001
Assigned Program Coordinator: staff-002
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

Approved scoring result (reviewed by Program Coordinator, confirmed by Major Head):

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

Faculty Leadership Representative of the faculty can view that the major admitted 12 students this cycle but cannot access individual student records without confirmed authorization.

