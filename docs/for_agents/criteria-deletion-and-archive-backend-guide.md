# Backend guide: permanently deleting and archiving criteria sets

## Purpose

Implement the criteria-set lifecycle selected by the product owner:

- permanently delete an available or archived criteria set only when none of
  its versions has ever been published and it has no inbound dependency;
- otherwise reject permanent deletion and require archival;
- preserve every program, cycle, application, score breakdown, and published
  criteria version.

This guide concerns `ScoringRuleSet`, `ScoringRuleSetVersion`,
`EvaluationCriterion`, and `ScoringRule`. It replaces the current overloaded
behaviour where `DELETE /scoring/rule-sets/:id` merely sets `deletedAt`.

## Lifecycle model

Do not add a second persisted lifecycle enum unless it is needed elsewhere. The
existing fields express the required states:

| Lifecycle | Storage condition | May be selected/reused for new configuration? | May be hard-deleted? |
| --- | --- | --- | --- |
| available | `deletedAt = null` | subject to active/version/scope checks | only if all delete checks pass |
| deactivated | `deletedAt = null`, `isActive = false` | no, until reactivated | only if all delete checks pass |
| archived | `deletedAt != null`, `isActive = false` | no | only when every version has never been published and all delete checks pass |

Deactivation and archival are different operations. Keep the existing
activate/deactivate semantics; do not treat deactivation as archival.

## Authorisation and data scope

1. The controller guard is only the coarse role gate. The service must resolve
   the owned rule set from server-side assignment/scope records before every
   mutation.
2. A caller outside the owning scope receives `404`, not a dependency summary.
3. Do not include `SYSTEM_ADMINISTRATOR` in normal business mutation endpoints
   for criteria unless a separately approved, audited escalation workflow is
   implemented. In particular, remove it from this delete/archive route's
   `@Roles(...)` list.
4. Keep publication separate: only `MAJOR_HEAD` may publish a version. Do not
   broaden publication rights while adding lifecycle operations.
5. If product policy permits a Program Coordinator to delete/archive an assigned
   draft set, enforce that exact program assignment in the service. If it does
   not, retain Major Head only. This role choice must be settled before coding;
   never grant it through frontend visibility alone.

## API contract

### List available or archived sets

Extend the existing endpoint with a validated query DTO:

```text
GET /scoring/rule-sets?lifecycle=ACTIVE
GET /scoring/rule-sets?lifecycle=ARCHIVED
```

`lifecycle` is an enum with default `ACTIVE`.

- `ACTIVE` queries `deletedAt: null`.
- `ARCHIVED` queries `deletedAt: { $ne: null }`.
- Apply the existing organisation-scope predicate in the same database query.
- Both result types include `archivedAt`, mapped from `deletedAt` (null when
  active). Do not expose an archived set through source-reuse endpoints.

Do not fetch all rows and filter in memory.

### Permanently delete a qualified draft set

```text
DELETE /scoring/rule-sets/:ruleSetId
```

- Success: `204 No Content`.
- Not found/out of scope: `404`.
- Not authorised: `403`.
- Delete ineligible: `409 Conflict` with code
  `SCORING_RULE_SET_DELETE_BLOCKED` and a safe count-only `blockers` object.

The endpoint may also permanently delete an archived set when every version has
`publishedAt = null` and there is no inbound dependency. Archival alone is not a
reason to preserve an unused draft forever.

### Permanently delete an unused draft version

```text
DELETE /scoring/versions/:versionId
```

A `DRAFT` version, or an `ARCHIVED` version with `publishedAt = null`, is deleted
with its criteria and scoring rules when it has no program, cycle, application,
or external rule-source reference. A published version remains immutable; the
existing archive operation for a superseded published version is preserved.

Suggested response payload for `409`:

```json
{
  "statusCode": 409,
  "code": "SCORING_RULE_SET_DELETE_BLOCKED",
  "message": "Criteria set cannot be permanently deleted because it has dependencies.",
  "blockers": {
    "publishedVersionCount": 1,
    "programVersionCount": 2,
    "evaluationCycleCount": 1,
    "applicationCount": 18,
    "externalRuleSourceReferenceCount": 1
  }
}
```

The response is an API/domain contract, not UI text. Counts must not identify
out-of-scope programs, cycles, applications, or the dependent rule set.

### Archive a set

```text
POST /scoring/rule-sets/:ruleSetId/archive
```

The operation must:

- reject an already archived resource with an explicit state-conflict code, or
  be safely idempotent according to the project API convention;
- set `deletedAt` and `isActive: false` atomically;
- retain all child records and historical references;
- write an `ARCHIVE` audit record;
- return the archived response (including `archivedAt`) or `204`.

Do not use the permanent-delete route to archive as a fallback. The client must
explicitly choose archival after a blocked delete.

## Permanent deletion eligibility

Evaluate all conditions on the server, inside the same transaction that performs
the deletion. A set is eligible only when every count below is zero.

| Blocker | Query concept | Why it blocks |
| --- | --- | --- |
| previously published version | version has `status = PUBLISHED` or `publishedAt != null` | published versions are historical records |
| program attachment | `ProgramVersion.scoringRuleSetVersionIds` contains a target version ID | a program version pins criteria history |
| evaluation cycle | `EvaluationCycle.scoringRuleSetVersionId` is a target version ID | a cycle pins the exact scoring version |
| application | `Application.scoringRuleSetVersionId` is a target version ID | application scoring snapshots must remain reproducible |
| external rule-source use | a criterion outside the target versions has `rulesSourceCriterionId` in target criterion IDs | deleting the source would break a copied criterion's rule ownership |

Do not infer application safety only from cycles: count `Application` directly.
Do not assume the schema's `ref` metadata enforces any foreign-key restriction;
MongoDB will not protect these relationships automatically.

## Transactional implementation order

Implement the delete operation in a focused service/repository method rather than
expanding unrelated controller logic.

Within a MongoDB session transaction:

1. Fetch the target set, whether available or archived, with the caller's
   database scope predicate. If absent, throw `NotFoundException`.
2. Fetch its version IDs and criterion IDs in the same session.
3. Aggregate every blocker count in the same session. Short-circuit only after
   collecting the safe counts needed for the `409` response.
4. If any blocker exists, throw the coded `ConflictException`; do not modify any
   document and do not write a `DELETE` audit record.
5. Delete child records in dependency order:

   ```text
   scoring_rules (evaluationCriterionId in target criterion IDs)
   -> evaluation_criteria (version ID in target version IDs)
   -> scoring_rule_set_versions (rule set ID)
   -> scoring_rule_sets (target ID)
   ```

6. Create one `DELETE` audit event in the same transaction with the target ID,
   actor, and counts for deleted versions, criteria, and rules. Do not include
   application/program data because none may be present for an eligible delete.
7. Return only after the transaction commits; always end the session in
   `finally`.

Use `deleteMany` filters constrained by the target IDs, never a broad collection
delete. Validate affected counts if an integrity mismatch would make the result
unsafe, then abort the transaction.

## Concurrency requirement

A read-only preflight followed by deletion is unsafe: another request could copy
a source criterion after the preflight but before the delete commits.

The reuse/copy flow and delete flow must coordinate. Choose one explicit approach
before implementation:

1. **Dependency ledger (preferred):** create a dedicated reference record when a
   criterion uses `rulesSourceCriterionId`; copy and delete transactions update
   this ledger. The delete transaction locks/checks its target dependency rows.
2. **Transactional source lock:** add a short-lived/deleting state to the source
   set; every reuse/copy transaction must conditionally write/touch the source
   set before creating the dependent criterion. Delete acquires the same record
   first, so MongoDB write-conflict handling serialises the operations.
3. **Materialise rules on copy:** make the copied criterion own its rules at copy
   time and remove `rulesSourceCriterionId`. This eliminates this dependency but
   changes the existing copy model and must be explicitly approved.

Do not rely on session reads alone to prevent the race; MongoDB does not create
foreign-key or predicate locks for these relationships.

## Archive implementation

Archival is intentionally non-destructive. In a transaction, update only the
target available set with a conditional filter such as:

```text
_id = ruleSetId AND deletedAt = null
```

Set `deletedAt = now` and `isActive = false`, then create its `ARCHIVE` audit
event. The operation must not archive child versions, delete criteria, transfer
rule ownership, or rewrite program/cycle/application references.

Reuse/discovery queries must continue to require `deletedAt: null` and active
status, so an archived set cannot become a source for a new draft set.

## Required types and touch points

- `backend/src/scoring/scoring.controller.ts`: validated lifecycle query DTO,
  distinct `DELETE` and archive endpoints, corrected role decorators.
- `backend/src/scoring/scoring.service.ts`: scope-aware list, coded delete
  eligibility, transaction, archive action, and audit details.
- `backend/src/scoring/scoring.types.ts`: `archivedAt`, lifecycle response and
  blocker types.
- `backend/src/scoring/schemas/scoring-rule-set.schema.ts`: no schema change is
  needed for basic archive because `deletedAt` already exists; add a source-lock
  field only if choosing the transactional source-lock strategy.
- Program, achievement/cycle, and application models: inject/query them from the
  scoring module or extract a small dependency repository to avoid turning
  `ScoringService` into a larger cross-domain service.

## Tests required before release

- deletes one unreferenced rule set with only draft versions, and all of its
  rules/criteria/versions disappear;
- returns `409` for a previously published version, program attachment, cycle
  attachment, application attachment, and external rule-source reference;
- permanently deletes an unreferenced draft version and an archived version
  whose `publishedAt` is null, including their criteria and scoring rules;
- archived sets are returned only by `lifecycle=ARCHIVED`, are excluded from
  reuse, and retain all child documents;
- caller outside scope gets `404` and receives no blocker counts;
- unauthorised role gets `403`;
- audit event exists on successful delete and archive, but not on blocked delete;
- concurrency test proves a concurrent criterion-copy request cannot leave a
  dependent reference to a hard-deleted source.

Follow the repository's backend verification commands after implementation:

```bash
pnpm exec tsc --noEmit
pnpm build
```
