# UI guide: permanently deleting and archiving criteria sets

## Purpose and scope

This guide is the implementation contract for the **Evaluation criteria** screen.
It defines how the frontend distinguishes a permanent deletion of an unused draft
criteria set from archival of a set that has any dependency. It applies to the
scoring rule-set UI only; it does not authorise changing historical data.

The backend must remain the authority for every eligibility and dependency check.
The frontend must never determine that a criteria set is safe to delete from a
locally cached list of versions.

## Business decision

### Permanent deletion

A criteria set can be permanently deleted only when all of the following are true
at the time the delete transaction starts:

1. No version has ever been published (`publishedAt` is null).
2. No `ProgramVersion` contains one of its version IDs.
3. No `EvaluationCycle` or `Application` references one of its version IDs.
4. No criterion in the set is the rules source for a criterion that belongs to a
   different criteria set.

On success, the backend permanently removes the rule set, its versions, criteria,
and scoring rules in one transaction and writes a `DELETE` audit event containing
the deleted item counts.

### Archive

If one or more conditions above fail, permanent deletion is forbidden. The user
must archive the set instead. Archiving keeps all versions, criteria, rules, and
historical references intact, makes the set unavailable for new use, and writes
an `ARCHIVE` audit event.

An archived set is eligible for permanent deletion when it only contains
never-published versions and all dependency checks still pass. Any version that
was published remains protected even after archival.

## Required API contract

The UI depends on these server behaviours. Do not emulate them client-side.

### List tabs

The list API must support an explicit lifecycle filter, for example:

```text
GET /scoring/rule-sets?lifecycle=ACTIVE
GET /scoring/rule-sets?lifecycle=ARCHIVED
```

`ACTIVE` means `deletedAt = null`; it includes draft, published, and inactive
sets. `ARCHIVED` means `deletedAt != null`. Results must still be scope-filtered
and authorised by the server.

Archived-list responses must include `archivedAt` (normally the persisted
`deletedAt`) in addition to the existing rule-set fields. They must not expose a
newly reusable source merely because it is visible in the archive tab.

### Delete action

```text
DELETE /scoring/rule-sets/:ruleSetId
```

Possible responses:

- success: `204 No Content` (or the project-standard success response) only when
  every permanent-deletion rule is satisfied;
- `409 Conflict` with code `SCORING_RULE_SET_DELETE_BLOCKED` when the set must be
  archived instead;
- `404` for a record outside the user's scope or not found;
- `403` when the caller lacks the deletion permission.

The `409` body must contain structured, non-UI data. Suggested shape:

```json
{
  "statusCode": 409,
  "code": "SCORING_RULE_SET_DELETE_BLOCKED",
  "blockers": {
    "publishedVersionCount": 1,
    "programVersionCount": 2,
    "evaluationCycleCount": 1,
    "applicationCount": 18,
    "externalRuleSourceReferenceCount": 0
  }
}
```

Counts are sufficient for the delete dialog. Do not return data from records
outside the caller's scope merely to explain a blocker.

### Archive action

Keep the existing archive endpoint or rename it consistently with the domain:

```text
POST /scoring/rule-sets/:ruleSetId/archive
```

The action must be idempotency-safe, permission checked by the server, and return
the archived rule set (including `archivedAt`) or `204`.

Do not add restore to this UI unless a separate business decision defines who may
restore, when it is allowed, and how this is audited.

## UI behaviour

### Tabs

At the top of the criteria-set list, render two tabs:

| Tab | Data source | Intent | Allowed actions |
| --- | --- | --- | --- |
| `Đang sử dụng` | `lifecycle=ACTIVE` | Manage available criteria sets | Existing manage/reuse/status actions; delete request when authorised |
| `Lưu trữ` | `lifecycle=ARCHIVED` | Review retired sets and their history | View details; request permanent deletion of never-published, unused sets |

Use a separate React Query key for each lifecycle, such as
`["scoring", "rule-sets", "ACTIVE"]` and
`["scoring", "rule-sets", "ARCHIVED"]`. Load only the selected tab. Each tab
needs a layout-matched card skeleton, its own retry UI, and an empty state:

- active empty: `Chưa có bộ tiêu chí nào.` with the create action when authorised;
- archive empty: `Chưa có bộ tiêu chí được lưu trữ.`

Archived cards must have a clear `Đã lưu trữ` badge and show the archived date.
They must not show buttons for edit, reuse, publish, or activate/deactivate. An
authorised user may request permanent deletion; the backend remains responsible
for deciding whether the set was ever published or referenced.

### Permanent-delete flow

1. Show `Xóa vĩnh viễn` only for an actor whom the backend authorises. Do not
   expose this action based solely on an optimistic role check.
2. On click, open an `AlertDialog`; do not use `window.confirm` or a toast as a
   destructive confirmation.
3. The dialog text must say: `Chỉ xóa vĩnh viễn bộ tiêu chí nháp chưa từng được
   sử dụng. Thao tác này không thể hoàn tác.`
4. After explicit confirmation, call `DELETE` and disable duplicate submissions.
5. On success, remove the card from the active query cache, invalidate any
   version/criteria query belonging to the removed set, close the dialog, and
   show one success notification: `Đã xóa vĩnh viễn bộ tiêu chí nháp.`
6. On `SCORING_RULE_SET_DELETE_BLOCKED`, do not present a generic error toast as
   the only feedback. Keep or replace the dialog with a blocking explanation and
   a primary/secondary choice:
   - explanation: `Bộ tiêu chí đã có dữ liệu liên kết nên không thể xóa vĩnh
     viễn. Hãy lưu trữ để bảo toàn lịch sử.`;
   - `Lưu trữ bộ tiêu chí` button, opening the archive confirmation;
   - `Quay lại` button.
7. For other errors, map stable error codes to Vietnamese feature messages and
   use the existing feature-level error notification helper. Never show raw
   backend messages or a bare `409 Conflict` to the user.

The UI may display the dependency counts from `blockers`, but must word them as
history/usage information, not as permission-sensitive resource details.

### Archive flow

1. Use a separate `AlertDialog` with text: `Lưu trữ bộ tiêu chí này? Bộ sẽ không
   thể được dùng cho cấu hình mới, nhưng dữ liệu và lịch sử liên quan vẫn được
   giữ nguyên.`
2. On success, remove it from the active-list cache and add/refetch it in the
   archive-list cache; keep the selected tab stable.
3. Show exactly one success notification: `Đã lưu trữ bộ tiêu chí.`
4. Do not present archival as a success toast alone: it requires a confirmation
   dialog because it changes availability for future configuration.

## Permissions and safety

- Always enforce scope and mutation authorisation in NestJS. UI visibility is
  only a usability convenience.
- Do not grant System Administrator a criteria-set mutation merely because it
  can view all sets. The current normative permission guidance treats criteria as
  business data and keeps System Administrator read-only for normal business
  mutations.
- Preserve the Major Head's publication authority. The UI must not infer that a
  Program Coordinator can publish or archive beyond the permission granted by
  the backend.
- Never call delete/archive APIs for system templates unless a separate rule
  explicitly defines their lifecycle.

## Suggested frontend touch points

- `frontend/src/features/scoring/api/scoring.api.ts`: lifecycle list, archive,
  delete API calls and typed conflict payload.
- `frontend/src/features/scoring/hooks/scoring.queries.ts`: lifecycle-aware query
  keys/options.
- `frontend/src/features/scoring/types/scoring.types.ts`: `archivedAt`, lifecycle,
  and `DeleteRuleSetBlocked` API types.
- `frontend/src/features/scoring/components/evaluation-criteria-subviews.tsx`:
  tabs, archive cards, AlertDialogs, mutations, cache transitions, skeleton and
  empty states.

## Acceptance checklist

- A draft-only, unreferenced set is permanently removed and disappears from both
  tabs after a single successful request.
- A draft set referenced by an active set returns the structured `409`; the UI
  offers archival and never claims it was deleted.
- A set containing a version that was ever published cannot be permanently deleted.
- An unreferenced archived set containing only never-published versions can be
  permanently deleted with its criteria and scoring rules.
- A set referenced by a program, cycle, or application cannot be permanently
  deleted.
- Archiving moves a set from `Đang sử dụng` to `Lưu trữ` without losing historical
  criteria or rules.
- The archive tab exposes only view and guarded permanent-delete actions and has
  proper loading, error, and empty states.
- One user action yields at most one feature-level success/error notification.
