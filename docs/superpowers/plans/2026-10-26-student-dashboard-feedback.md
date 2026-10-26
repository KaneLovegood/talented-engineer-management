# Student Dashboard UI Optimization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Optimize the Student Dashboard (`/dashboard`) by streamlining header quick-action buttons and replacing the table action column with direct clickable rows across all dashboard tabs.

**Architecture:** Update `StudentDashboardContent` to render compact, clean action buttons with concise labels ("Minh chứng" and "Đợt xét tuyển"). Update `StudentDashboardTable` to eliminate the trailing action columns ("Thao tác" in applications tabs and "Hành động" in open cycles tab) and convert `<tr>` elements into keyboard-accessible, clickable navigation targets that route to the appropriate application/cycle views.

**Tech Stack:** Next.js 16 (App Router), React 19, Tailwind CSS v4, Lucide React, TypeScript.

**Spec:** User design feedback on `/dashboard`:
1. Header action buttons: shorten copy and adopt a slim, clean button presentation.
2. Applications & Open Cycles tables: remove the action column ("Thao tác" / "Hành động") and enable direct row clicking to navigate to the corresponding cycle or application.

## Global Constraints

- Files must stay strictly under 500 lines of code (per project rule).
- Never commit changes; leaving commit management to the user (per project rule).
- All changes must pass CI/CD checks declared in `.github/workflows/ci-cd.yaml` for `ci-frontend` (`format:check`, `lint`, `typecheck`, `build`).

## Review Focus

- Accessibility: Row clickability must support keyboard navigation (`Enter` and `Space` key handlers) and proper ARIA roles (`role="link"` or accessible interaction semantics).
- Text truncation & layout: Table columns must remain properly proportioned after removing the rightmost action column.
- Navigation target accuracy: Row click in applications tabs must preserve contextual priority routing (`action?.href ?? applicationViewHref(app)`), while open cycles tab must direct to existing application or cycle registration (`hasApp ? applicationViewHref(existingApp) : /dashboard/cycles?cycleId=...`).
- Visual feedback: Row hover and focus styles must clearly signal interactivity without causing layout shift.
- Mobile responsiveness: Mobile table views should maintain readability and touch targets.

---

### Task 1: Streamline Header Quick Action Buttons

**Files:**
- Modify: `frontend/src/features/dashboard/components/student-dashboard-content.tsx:84-106`

**Interfaces:**
- Consumes: `Link` from `next/link`, `buttonVariants` from `@/components/ui/button`, `BookOpen`, `FileDown`, `ArrowRight` from `lucide-react`.
- Produces: Clean, compact header action buttons linking to `/dashboard/achievements` and `/dashboard/cycles`.

- [ ] **Step 1: Update button labels and classes in `StudentDashboardContent`**

Change button copy:
- "Khai báo minh chứng" -> "Minh chứng"
- "Khám phá đợt xét tuyển" -> "Đợt xét tuyển"

Adjust styling to clean, slim buttons:
- Use `h-8 gap-1.5 px-3 text-xs font-medium` for both buttons.
- Keep the first as `variant: 'outline'` with subtle hover.
- Keep the second as `variant: 'navy'` (or clean solid accent) with compact dimensions and subtle icon.

- [ ] **Step 2: Verify line count and component rendering**

Verify `student-dashboard-content.tsx` line count remains < 500 lines (currently ~155 lines).

---

### Task 2: Remove Action Columns and Make Table Rows Clickable

**Files:**
- Modify: `frontend/src/features/dashboard/components/student-dashboard-table.tsx`

**Interfaces:**
- Consumes: `useRouter` from `next/navigation`, `applicationNextAction`, `applicationViewHref` from `../lib/student-dashboard`.
- Produces: Responsive table rows that route directly on click and keyboard activation.

- [ ] **Step 1: Add router hook in `StudentDashboardTable`**

Import and call `useRouter()` inside `StudentDashboardTable` component.

- [ ] **Step 2: Update `renderApplicationsContent`**

1. In the `<thead>` of `renderApplicationsContent`:
   - Remove `<th scope="col" class="p-4 text-right sm:pr-6">Thao tác</th>`.
2. In the `<tbody>` rows:
   - Calculate `targetHref = action?.href ?? applicationViewHref(app)`.
   - Remove `<td className="p-4 text-right sm:pr-6">...</td>`.
   - Update `<tr>`:
     - Add `cursor-pointer hover:bg-surface-2/60 transition-colors focus-visible:outline-accent focus-visible:outline-2`.
     - Add `role="link"`, `tabIndex={0}`.
     - Add `onClick={() => router.push(targetHref)}`.
     - Add `onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); router.push(targetHref); } }}`.
     - Add an interactive visual cue: e.g. subtle hover state on the title or a small chevron indicator in the rightmost cell if appropriate.

- [ ] **Step 3: Update `renderOpenCyclesContent`**

1. In the `<thead>` of `renderOpenCyclesContent`:
   - Remove `<th scope="col" class="p-4 text-right sm:pr-6">Hành động</th>`.
2. In the `<tbody>` rows:
   - Calculate `targetHref = hasApp && existingApp ? applicationViewHref(existingApp) : `/dashboard/cycles?cycleId=${encodeURIComponent(cycle.id)}``.
   - Remove `<td className="p-4 text-right sm:pr-6">...</td>`.
   - Update `<tr>`:
     - Add `cursor-pointer hover:bg-surface-2/60 transition-colors focus-visible:outline-accent focus-visible:outline-2`.
     - Add `role="link"`, `tabIndex={0}`.
     - Add `onClick={() => router.push(targetHref)}`.
     - Add `onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); router.push(targetHref); } }}`.

- [ ] **Step 4: Verify line count**

Confirm `student-dashboard-table.tsx` stays well under 500 lines (target ~440-450 lines).

---

### Task 3: CI/CD Verification & Quality Gates

**Files:**
- Test execution on `frontend` workspace

**Interfaces:**
- Consumes: npm scripts defined in `frontend/package.json` matching `.github/workflows/ci-cd.yaml`.

- [ ] **Step 1: Run format check**

Run: `pnpm --dir frontend format:check` (or format with `pnpm --dir frontend format`).

- [ ] **Step 2: Run lint**

Run: `pnpm --dir frontend lint`
Expected: 0 errors, 0 warnings.

- [ ] **Step 3: Run typecheck**

Run: `pnpm --dir frontend typecheck`
Expected: 0 TypeScript errors.

- [ ] **Step 4: Run build**

Run: `pnpm --dir frontend build`
Expected: Successful Next.js build.
