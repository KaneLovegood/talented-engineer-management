# Application Submit Criterion Code Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow students to save and submit applications when the selected scoring criterion uses the UUIDv7 code returned by the admission-cycle API.

**Architecture:** Keep the existing `criterionCode` API field and frontend payload unchanged. Remove only the obsolete symbolic-code syntax restriction at the backend DTO boundary, retain a length bound, and rely on the existing service membership check against the cycle's real criterion codes.

**Tech Stack:** NestJS 11, class-validator, Jest 30, React/Next.js frontend client

**Spec:** `docs/PLAN.md` — student application draft and submission flow

## Global Constraints

- Do not add dependencies, migrations, endpoints, or payload fields.
- Preserve both legacy symbolic criterion codes and current UUIDv7 criterion codes.
- Keep authorization, cycle eligibility, achievement ownership, evidence, and mandatory-criterion checks unchanged.
- Modify only the backend DTO and its focused regression test; frontend production code stays unchanged.
- Run affected CI commands from `backend`, matching `.github/workflows/ci-cd.yaml`.

---

## Confirmed Diagnosis

The submit button first calls `PUT /student/applications/:cycleId/draft`. The active-cycle API currently returns criterion codes such as `01A07A16-3E44-7412-A1B8-71063FBC3876`, because newly created scoring criteria set `code` to their UUIDv7 identifier. `ApplicationCriterionSelectionDto` still requires `/^[A-Za-z][A-Za-z0-9_]*$/`, so Nest's ValidationPipe returns `400 Bad Request` before `AchievementsService.validateSelections()` or `POST .../submit` can run.

The local HTTP reproduction returned:

```json
{
  "message": [
    "selections.0.criterionCode must match /^[A-Za-z][A-Za-z0-9_]*$/ regular expression"
  ],
  "error": "Bad Request",
  "statusCode": 400
}
```

The disposable demo student had zero applications before and after the rejected request, confirming that validation failed before persistence.

---

## Backend

### Task 1: Accept the criterion identifiers emitted by the cycle API

**Files:**

- Create: `backend/src/achievements/dto/save-application-draft.dto.spec.ts`
- Modify: `backend/src/achievements/dto/save-application-draft.dto.ts:1-17`

**Interfaces:**

- Consumes: `SaveApplicationDraftDto.selections[].criterionCode: string` sent by `PUT /student/applications/:cycleId/draft`.
- Produces: DTO validation that accepts the UUIDv7 value exposed as `ActiveCycle.criteria[].code`; `AchievementsService.validateSelections()` remains the authoritative membership check.

- [ ] **Step 1: Add the failing DTO regression test**

```ts
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { SaveApplicationDraftDto } from './save-application-draft.dto';

describe('SaveApplicationDraftDto', () => {
  it('accepts UUIDv7 criterion codes returned by admission cycles', () => {
    const dto = plainToInstance(SaveApplicationDraftDto, {
      selections: [
        {
          achievementIds: ['01a08fd3-a8da-7676-b574-d013be2f890a'],
          criterionCode: '01A07A16-3E44-7412-A1B8-71063FBC3876',
        },
      ],
    });

    expect(validateSync(dto)).toEqual([]);
  });
});
```

- [ ] **Step 2: Run the focused test and verify the current validator rejects the UUIDv7 code**

Run from `backend`:

```powershell
pnpm.cmd test -- save-application-draft.dto.spec.ts --runInBand
```

Expected: FAIL because `criterionCode` does not match `/^[A-Za-z][A-Za-z0-9_]*$/`.

- [ ] **Step 3: Replace the obsolete syntax rule with the existing code-length boundary**

In `save-application-draft.dto.ts`, replace the `Matches` import/decorator used by `criterionCode` with `MaxLength`:

```ts
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class ApplicationCriterionSelectionDto {
  @IsString()
  @MaxLength(80)
  criterionCode!: string;

  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('7', { each: true })
  achievementIds!: string[];
}
```

Do not change `AchievementsService.validateSelections()`: it already normalizes the submitted value and rejects any code not present in the selected cycle.

- [ ] **Step 4: Run the focused test and verify it passes**

```powershell
pnpm.cmd test -- save-application-draft.dto.spec.ts --runInBand
```

Expected: PASS.

- [ ] **Step 5: Run the complete affected backend CI gate**

```powershell
pnpm.cmd format:check
pnpm.cmd lint
pnpm.cmd typecheck
pnpm.cmd test
pnpm.cmd build
```

Expected: all commands exit with code `0`.

- [ ] **Step 6: Re-run the HTTP reproduction against a disposable student account**

Send a draft containing a criterion code copied verbatim from `GET /student/admission-cycles/:cycleId`:

```http
PUT /api/student/applications/:cycleId/draft
Content-Type: application/json

{
  "selections": [
    {
      "criterionCode": "01A07A16-3E44-7412-A1B8-71063FBC3876",
      "achievementIds": ["01a08fd3-a8da-7676-b574-d013be2f890a"]
    }
  ]
}
```

Use an owned achievement compatible with the mandatory criterion and carrying at least one non-deleted evidence file. Expected: the draft request returns `200`; then `POST /api/student/applications/:cycleId/submit` returns the application with status `SUBMITTED`. The regex validation message must be absent.

- [ ] **Step 7: Review and commit the bounded fix**

Confirm the diff contains only the DTO decorator/import change and the focused test, then run:

```powershell
git add backend/src/achievements/dto/save-application-draft.dto.ts backend/src/achievements/dto/save-application-draft.dto.spec.ts
git commit -m "fix: accept application criterion UUID codes"
```

---

## Frontend

### Task 2: Confirm the existing payload contract without changing frontend code

**Files:**

- Inspect only: `frontend/src/features/achievements/components/student-application-stepper.tsx:389-394`
- Inspect only: `frontend/src/features/achievements/api/achievements.api.ts:45-59`

**Interfaces:**

- Consumes: `ActiveCycle.criteria[].code` from `GET /student/admission-cycles/:cycleId`.
- Produces: `selections[].criterionCode` in the draft payload, followed by `POST /student/applications/:cycleId/submit` after draft save succeeds.

- [ ] **Step 1: Verify the frontend forwards the backend-provided code unchanged**

Confirm `payloadSelections` maps the `selections` entry key directly to `criterionCode`, and the selector keys entries with `criterion.code`.

- [ ] **Step 2: Keep frontend production code unchanged**

No conversion, UUID parsing, fallback mapping, or duplicate identifier field is needed. The backend already owns criterion membership validation, and changing the frontend would only mask the stale backend contract.

- [ ] **Step 3: Verify the two-request submit sequence manually**

In browser DevTools Network, click **Nộp hồ sơ** and confirm:

1. `PUT /api/student/applications/:cycleId/draft` no longer returns the `criterionCode must match` response.
2. `POST /api/student/applications/:cycleId/submit` runs only after the draft request succeeds.
3. A successful online submission returns the updated application with status `SUBMITTED`.

No frontend CI job is affected because no frontend file changes.
