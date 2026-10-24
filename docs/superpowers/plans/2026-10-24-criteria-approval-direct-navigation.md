# Direct Navigation to Criterion Approval Modal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enable users clicking on a "Yêu cầu quyền truy cập bộ tiêu chí" (criteria access request) notification to navigate directly to the criteria detail view and automatically open the share/approval modal where pending requests are displayed for review.

**Architecture:** Extend backend notification and email links to include `modal=share` in the action URL (`/dashboard/scoring?id=${ruleSetId}&modal=share`). Update frontend notification click handlers (`NotificationBell` and `NotificationsListView`) to automatically route `RULE_SET_ACCESS_REQUESTED` notifications to `/dashboard/scoring?id=${ruleSetId}&modal=share`. In `EvaluationCriteriaManageView` and `ScoringCriteriaView`, parse the `modal=share` query parameter and auto-open `ScoringRuleSetShareModal`, updating the URL cleanly when the modal is closed.

**Tech Stack:** Next.js (App Router), React, TanStack Query, NestJS, Mongoose, Vitest/Jest.

**Spec:** User request with screenshot of notification dropdown showing "Yêu cầu quyền truy cập bộ tiêu chí" and request to go directly to the approval dialog for that criterion set.

## Global Constraints

- Files with code must not exceed 500 lines.
- Do not commit any changes (user will commit).
- CI/CD-first rule: Run exact validation commands declared in `.github/workflows/ci-cd.yaml`.

## Review Focus

1. Old notifications already in the database without `modal=share` in `actionUrl` must still open the share modal when clicked in the UI.
2. Direct navigation via URL (`/dashboard/scoring?id=...&modal=share`) must open the share modal once the rule set is loaded.
3. Closing the share modal should cleanly strip `modal=share` from the URL so subsequent page refreshes do not reopen it unintentionally.
4. Notifications of other types must continue to navigate to their appropriate destinations without regression.
5. All CI/CD checks for both frontend and backend must pass without errors.

---

### Task 1: Update Backend Notification and Email Payload

**Files:**
- Modify: `backend/src/scoring/services/scoring-sharing.service.ts`
- Test: `backend/src/scoring/services/scoring-sharing.service.spec.ts`

**Interfaces:**
- Consumes: `CreateRuleSetAccessRequestDto`, `AuthUser`
- Produces: `actionUrl` with query param `&modal=share` in notification data and email body

- [ ] **Step 1: Update unit test to expect `modal=share` in notification and email**

In `backend/src/scoring/services/scoring-sharing.service.spec.ts`, verify that `createNotification` is called with `actionUrl: '/dashboard/scoring?id=...&modal=share'` and email body contains `/dashboard/scoring?id=...&modal=share`.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter backend test src/scoring/services/scoring-sharing.service.spec.ts`
Expected: FAIL on expected `actionUrl` containing `&modal=share`.

- [ ] **Step 3: Update `scoring-sharing.service.ts`**

Update `actionUrl` in `createNotification` and email links in `backend/src/scoring/services/scoring-sharing.service.ts` to include `&modal=share`.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm --filter backend test src/scoring/services/scoring-sharing.service.spec.ts`
Expected: PASS.

---

### Task 2: Update Frontend Notification Click Routing

**Files:**
- Modify: `frontend/src/features/notifications/components/notification-center.tsx`
- Modify: `frontend/src/features/notifications/components/notifications-list-view.tsx`

**Interfaces:**
- Consumes: `notif: NotificationResponse`
- Produces: `router.push('/dashboard/scoring?id=${ruleSetId}&modal=share')` on `RULE_SET_ACCESS_REQUESTED`

- [ ] **Step 1: Update `notification-center.tsx`**

In `handleItemClick`:
Add explicit handler for `notif.type === 'RULE_SET_ACCESS_REQUESTED'`:
```tsx
} else if (notif.type === 'RULE_SET_ACCESS_REQUESTED') {
  const ruleSetId = notif.data?.ruleSetId ? String(notif.data.ruleSetId) : null;
  if (ruleSetId) {
    router.push(`/dashboard/scoring?id=${encodeURIComponent(ruleSetId)}&modal=share`);
  } else if (notif.data?.actionUrl) {
    const url = String(notif.data.actionUrl);
    const separator = url.includes('?') ? '&' : '?';
    router.push(url.includes('modal=') ? url : `${url}${separator}modal=share`);
  } else {
    router.push('/dashboard/scoring');
  }
}
```

- [ ] **Step 2: Update `notifications-list-view.tsx`**

Apply the same handler to `handleItemClick` in `frontend/src/features/notifications/components/notifications-list-view.tsx`.

- [ ] **Step 3: Verify line count**

Ensure both files remain under 500 lines.

---

### Task 3: Support Auto-Opening Share Modal via Query Param in Scoring View

**Files:**
- Modify: `frontend/src/features/scoring/components/scoring-criteria/views/scoring-criteria-view.tsx`

**Interfaces:**
- Consumes: `searchParams.get('modal') === 'share'`
- Produces: `isShareModalOpen = true` in `EvaluationCriteriaManageView` when `modal === 'share'` or `openShare === 'true'`, and cleans up URL parameter on modal close.

- [ ] **Step 1: Pass `initialOpenShare` prop to `EvaluationCriteriaManageView`**

In `ScoringCriteriaView`, read `searchParams.get('modal') === 'share' || searchParams.get('openShare') === 'true'` and pass as prop `initialOpenShare` to `EvaluationCriteriaManageView`.

- [ ] **Step 2: Support `initialOpenShare` in `EvaluationCriteriaManageView`**

- Accept `initialOpenShare?: boolean` in `EvaluationCriteriaManageView` props.
- Initialize `const [isShareModalOpen, setIsShareModalOpen] = useState(Boolean(initialOpenShare));`.
- Add `useEffect` to open modal when `initialOpenShare` transitions to true:
```tsx
useEffect(() => {
  if (initialOpenShare) {
    setIsShareModalOpen(true);
  }
}, [initialOpenShare]);
```
- In `handleCloseShareModal`, close modal and cleanly remove `modal` from URL using `window.history.replaceState`.

- [ ] **Step 3: Verify existing tests pass**

Run: `pnpm --filter frontend test src/features/scoring/components/scoring-criteria/dialogs/scoring-rule-set-share-modal.test.tsx`

---

### Task 4: Full CI/CD Gate Verification (Both Backend & Frontend)

**Files:**
- Verify all modified files

- [ ] **Step 1: Run Backend CI Checks**
  - `pnpm --dir backend format:check`
  - `pnpm --dir backend lint`
  - `pnpm --dir backend typecheck`
  - `pnpm --dir backend test`
  - `pnpm --dir backend build`

- [ ] **Step 2: Run Frontend CI Checks**
  - `pnpm --dir frontend format:check`
  - `pnpm --dir frontend lint`
  - `pnpm --dir frontend typecheck`
  - `pnpm --dir frontend build` (with `NEXT_PUBLIC_APP_URL: https://kstn.fit.iuh.edu.vn`)

- [ ] **Step 3: Verification check**
Verify that all checks pass with exit code 0 and zero errors before completion.
