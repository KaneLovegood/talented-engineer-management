# Program talentedEngineerYear

## Goal

Remove KSTN-program duration as a configurable creation value. A Program owns one
current `talentedEngineerYear`, starting at `1`. Students derive this value from
their Program after admission.

## Backend

### Data

- Add `talentedEngineerYear: number` to `Program`, required with a minimum of
  `1` and default `1`.
- New Programs are always created with `talentedEngineerYear: 1`; it is not a
  client-supplied creation setting.
- Backfill existing Programs that lack the field to `1` before enabling the
  increment action.
- Keep legacy `totalKstnYears`, `currentKstnYear`, and progression-history year
  fields untouched as historical data. No new business flow reads or updates
  them.

### API and authorization

- Expose `PATCH /programs/:id/talented-engineer-year/increment` with no request
  body. It requires `PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR`, increments the
  Program value atomically by exactly one, and returns the updated program summary.
- Allow the System Administrator globally, a Major Head within their major, and
  a KSTN Program Coordinator explicitly assigned to the Program.
- Return `404` for a Program outside a non-admin caller's scope.
- Write a `PROGRAM` audit record containing the prior and new values and actor.

### Existing flows

- A promotion-cycle result must not increment an individual enrollment year.
  Year progression is only the explicit Program-level action above.
- Program responses used by student and management views expose
  `talentedEngineerYear` as the source of truth.

## Frontend

- Remove any remaining Program-create control and request field for the total
  KSTN-year configuration.
- Display `Năm Kỹ sư tài năng: {talentedEngineerYear}` in Program management
  views.
- Show a confirmed “Tăng năm Kỹ sư tài năng” action only for callers allowed by
  the backend. On success, refresh the Program data and show the returned year.
- Student views read this Program field; they do not read enrollment-specific
  KSTN-year fields.

## Database migration

The migration only sets missing `programs.talentedEngineerYear` to `1`. It does
not remove or rewrite historical enrollment or progression values.

## Verification

- Cover default/backfill behavior and atomic single-step increments.
- Cover all three permitted roles and out-of-scope rejection.
- Cover that promotion publication no longer updates enrollment year fields.
- Verify the frontend sends no duration value, displays the Program year, and
  refreshes after a successful increment.
- Run the repository's affected typecheck, build, and diff checks after the
  implementation.
