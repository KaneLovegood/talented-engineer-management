# Application Form Achievement Layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Render mapped achievement criteria as readable, structured sections that grow naturally across pages without cutting an ordinary criterion item in half.

**Architecture:** Replace the string-flattening preview path with a pure formatter that returns criterion items and field rows. Render those items through a focused presentational component while keeping the existing drag-and-drop chips and persisted `{{criterion:CODE}}` placeholders unchanged. The paper preview remains one flowing document whose height follows its contents, with print-break hints on individual criterion items.

**Tech Stack:** Next.js 16, React 19, TypeScript 5, Tailwind CSS 4, Vitest 4.

**Spec:** Approved in-chat design from 2026-10-07; bounded change with no separate spec document.

## Global Constraints

- Preserve every unrelated uncommitted change in the current worktree.
- Do not commit, push, merge, rebase, or create a worktree unless the user separately authorizes it.
- Keep the current backend contract, persisted canvas block shape, and `{{criterion:CODE}}` placeholders compatible.
- Keep mapping chips, drag-and-drop assignment, removal, and custom block-label editing unchanged in design mode.
- Preview values must remain full strings; do not truncate values in the document or replace them with tooltips.
- Skip `file` fields because attachments are evidence, not printable field values.
- Remove dotted leaders only when structured preview data is present; retain them for blank/unmapped form rows.
- Allow the achievement section to grow beyond one A4 page. Apply break avoidance to an ordinary criterion item; a single item taller than a page may break naturally.
- Do not add dependencies.
- Validate affected Frontend gates with the exact CI commands from `frontend`: `pnpm.cmd format:check`, `pnpm.cmd lint`, `pnpm.cmd typecheck`, and `pnpm.cmd build` with `NEXT_PUBLIC_APP_URL=https://kstn.fit.iuh.edu.vn`.
- Backend files are out of scope, so the Backend CI job is unaffected.

## Review Focus

- A criterion containing only `file` fields must still render its criterion name without an empty field grid.
- Unknown or deleted criterion codes already present in a saved template must fall back to the code instead of disappearing or crashing.
- Two criteria assigned to the same block must keep placeholder order and render as separate items.
- Long labels and values must wrap without horizontal overflow or visual truncation.
- Design mode must preserve chip removal, drop highlighting, and the saved placeholder content exactly as before.

---

## Frontend

### Task 1: Build structured criterion preview data

**Files:**
- Create: `frontend/src/features/admission-cycles/lib/application-form-criterion-preview.ts`
- Create: `frontend/src/features/admission-cycles/lib/application-form-criterion-preview.test.ts`
- Modify: `frontend/src/features/admission-cycles/types/application-form-template.types.ts:721`

**Interfaces:**
- Consumes: `CriterionInputFieldLike` and an assignable criterion containing `code`, `name`, and `inputSchema`.
- Produces: `CriterionPreviewField`, `CriterionPreviewItem`, `buildCriterionPreviewItem(criterion)`, and `buildCriterionPreviewItems(codes, criteriaByCode)`.

- [ ] **Step 1: Add failing formatter tests**

  Cover these exact cases:
  - `{ GPA, CREDITS }` returns two ordered fields with labels and sample values `3.8` and `38`.
  - `select` uses its first non-empty option; `placeholder` takes precedence when present.
  - `file` and fields without a derivable sample value are omitted.
  - a criterion with no printable fields still returns `{ code, name, fields: [] }`.
  - multiple codes preserve assignment order.
  - a code missing from `criteriaByCode` returns an item whose `name` is the code and whose `fields` are empty.

- [ ] **Step 2: Run the focused test and verify the red state**

  Run from `frontend`:

  ```powershell
  pnpm.cmd exec vitest run src/features/admission-cycles/lib/application-form-criterion-preview.test.ts
  ```

  Expected: FAIL because the new module and exports do not exist.

- [ ] **Step 3: Implement the pure formatter**

  Define these public shapes in `application-form-criterion-preview.ts`:

  ```ts
  export interface CriterionPreviewField {
    key: string;
    label: string;
    type: string;
    value: string;
  }

  export interface CriterionPreviewItem {
    code: string;
    name: string;
    fields: CriterionPreviewField[];
  }

  export function buildCriterionPreviewItem(
    criterion: AssignableCriterionPreviewSource,
  ): CriterionPreviewItem;

  export function buildCriterionPreviewItems(
    codes: string[],
    criteriaByCode: ReadonlyMap<string, AssignableCriterionPreviewSource>,
  ): CriterionPreviewItem[];
  ```

  Move the existing sample-value derivation out of the template type module. Preserve its current precedence: placeholder, select option, validation minimum/maximum, then semantic numeric fallback. Normalize lookup codes to uppercase without changing their display fallback.

- [ ] **Step 4: Remove the flattened-string formatter**

  Keep `CriterionInputFieldLike` exported from `application-form-template.types.ts`, but remove `illustrateCriterionInput()` and its private sample helpers after their behavior exists in the new module. Confirm with `rg` that no caller remains.

- [ ] **Step 5: Run the focused test and typecheck**

  Run from `frontend`:

  ```powershell
  pnpm.cmd exec vitest run src/features/admission-cycles/lib/application-form-criterion-preview.test.ts
  pnpm.cmd typecheck
  ```

  Expected: the focused test passes and TypeScript reports no errors.

### Task 2: Add the printable criterion-list component

**Files:**
- Create: `frontend/src/features/admission-cycles/components/application-form-criterion-list.tsx`
- Create: `frontend/src/features/admission-cycles/components/application-form-criterion-list.test.tsx`

**Interfaces:**
- Consumes: `sectionLabel: string`, `items: CriterionPreviewItem[]`, and `showItemTitles: boolean`.
- Produces: `ApplicationFormCriterionList`, a semantic section used by every mapped achievement block in preview mode.

- [ ] **Step 1: Add failing static-render tests**

  Use `renderToStaticMarkup` and assert:
  - one criterion renders one semantic item with its complete label/value pairs;
  - two criteria render two distinct items in input order;
  - `showItemTitles={false}` hides the redundant criterion heading for a single simple metric while retaining the section label;
  - `showItemTitles={true}` renders criterion names for research/custom or multi-criterion blocks;
  - a field with `type: 'textarea'` receives the full-width grid class;
  - every criterion item has the print-break class and values contain no `truncate` class;
  - an item with zero fields still renders its criterion name.

- [ ] **Step 2: Run the component test and verify the red state**

  Run from `frontend`:

  ```powershell
  pnpm.cmd exec vitest run src/features/admission-cycles/components/application-form-criterion-list.test.tsx
  ```

  Expected: FAIL because `ApplicationFormCriterionList` does not exist.

- [ ] **Step 3: Implement `ApplicationFormCriterionList`**

  Render a section label followed by an ordered list of criterion items. Within each item, render fields as a two-column definition grid; use the full row for `textarea`/multiline fields. Use Times-compatible typography inherited from the paper, muted medium-weight labels, bold values, and modest vertical spacing. Apply both `break-inside: avoid-page` and legacy `page-break-inside: avoid` through scoped Tailwind arbitrary-property classes on each criterion item.

- [ ] **Step 4: Make oversized items degradable**

  Apply break avoidance only to the criterion-item wrapper. Do not add fixed heights or overflow clipping; this lets the browser break a single item when it is taller than the printable page.

- [ ] **Step 5: Run the component test**

  Run from `frontend`:

  ```powershell
  pnpm.cmd exec vitest run src/features/admission-cycles/components/application-form-criterion-list.test.tsx
  ```

  Expected: all component-render assertions pass.

### Task 3: Integrate structured previews into the canvas

**Files:**
- Modify: `frontend/src/features/admission-cycles/components/application-form-canvas.tsx:249`
- Test: `frontend/src/features/admission-cycles/lib/application-form-criterion-preview.test.ts`
- Test: `frontend/src/features/admission-cycles/components/application-form-criterion-list.test.tsx`

**Interfaces:**
- Consumes: `buildCriterionPreviewItems()` from Task 1 and `ApplicationFormCriterionList` from Task 2.
- Produces: structured sample previews for `ACHIEVEMENT_ACADEMIC`, `ACHIEVEMENT_LANGUAGE`, `ACHIEVEMENT_TRAINING`, `ACHIEVEMENT_RESEARCH`, and `ACHIEVEMENT_CUSTOM`.

- [ ] **Step 1: Replace `assignedSampleText()` with structured items**

  Introduce `assignedSampleItems(blockId): CriterionPreviewItem[]`. It must derive codes from the saved block content, preserve placeholder order, and delegate missing-code fallback to `buildCriterionPreviewItems()`.

- [ ] **Step 2: Replace preview strings in the three simple blocks**

  For academic, language, and training blocks:
  - keep the current chip/drop target row in design mode;
  - render `ApplicationFormCriterionList` in sample-preview mode;
  - hide the item heading only when exactly one criterion is assigned;
  - render separate titled items when two or more criteria share the block;
  - show the dotted leader only when there is no structured preview item.

- [ ] **Step 3: Replace research/custom string splitting**

  Delete the `assignedSample.split('; ')` path. Research and custom blocks always pass `showItemTitles={true}` so each mapped criterion has its own heading and field grid. Preserve custom block-label editing and placeholder retention in design mode.

- [ ] **Step 4: Let the paper grow with content**

  Retain the current minimum paper height and width, but ensure there is no fixed height, clipping, or vertical overflow restriction on the paper or achievement section. Keep horizontal overflow on the outer canvas only for narrow administration screens.

- [ ] **Step 5: Run the focused tests together**

  Run from `frontend`:

  ```powershell
  pnpm.cmd exec vitest run src/features/admission-cycles/lib/application-form-criterion-preview.test.ts src/features/admission-cycles/components/application-form-criterion-list.test.tsx
  ```

  Expected: both suites pass.

### Task 4: Verify behavior and affected CI gates

**Files:**
- Verify only; do not modify unrelated files to silence pre-existing failures.

**Interfaces:**
- Consumes: completed Tasks 1–3.
- Produces: validation evidence for review.

- [ ] **Step 1: Inspect the diff boundary**

  Run from the repository root:

  ```powershell
  rtk git diff --check
  rtk git diff -- frontend/src/features/admission-cycles/components/application-form-canvas.tsx frontend/src/features/admission-cycles/components/application-form-criterion-list.tsx frontend/src/features/admission-cycles/components/application-form-criterion-list.test.tsx frontend/src/features/admission-cycles/lib/application-form-criterion-preview.ts frontend/src/features/admission-cycles/lib/application-form-criterion-preview.test.ts frontend/src/features/admission-cycles/types/application-form-template.types.ts
  ```

  Expected: no whitespace errors; the scoped diff contains no unrelated worktree edits.

- [ ] **Step 2: Run the exact Frontend CI gates**

  Run from `frontend`:

  ```powershell
  pnpm.cmd format:check
  pnpm.cmd lint
  pnpm.cmd typecheck
  $env:NEXT_PUBLIC_APP_URL='https://kstn.fit.iuh.edu.vn'
  pnpm.cmd build
  ```

  Expected: every command exits `0`. If the build is blocked by Google Fonts, a Windows `.next` lock, or another environment issue, report it explicitly and do not claim the Frontend CI job is green.

- [ ] **Step 3: Perform a visual acceptance check**

  In both design and sample-preview modes, verify:
  - GPA/credits and certificate fields align as two-column rows;
  - research, training, and competition criteria render as distinct items;
  - long labels/values wrap inside the paper width;
  - an expanded achievement section makes the paper taller;
  - no ordinary criterion item is split when printing or saving to PDF through the browser;
  - empty rows retain dotted leaders;
  - chips can still be dragged, removed, reordered through block order, and saved.

## Backend

No Backend implementation is planned. The current scoring-set template endpoint already persists the canvas object and the cycle detail flow already exposes it. This change does not alter DTOs, schemas, services, controllers, stored placeholders, or historical templates, so no Backend CI command is affected.

If a later requirement asks the generated application to use real submitted achievement values instead of sample preview values, treat that as a separate Backend/Frontend contract task rather than extending this display-only change.
