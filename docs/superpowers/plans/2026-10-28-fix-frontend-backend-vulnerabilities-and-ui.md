# Fix Frontend and Backend Security & Mobile UI Issues Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Resolve five reported security and usability issues across Frontend (Stored XSS mitigation in form preview, bottom navigation overlap with application stepper footer, touch panning in file preview zoom modal) and Backend (prevent unauthorized file access via application PDF ID, and enforce CSRF origin checks on session-changing endpoints).

**Architecture:** 
- Frontend security: sanitize HTML template and HTML-escape interpolated student/criterion variables in `placeholder-utils.ts` and `kstn-application-letter-preview.tsx`.
- Frontend UX: introduce lightweight UI store (`useUiStore`) in Zustand to automatically hide `StudentBottomNav` during application stepper flow (`StudentApplicationStepper`), and raise stepper footer z-index.
- Frontend zoom: convert mouse-only drag event handlers in `file-preview-modal.tsx` to Pointer Events with `setPointerCapture` and `touch-none` for smooth mobile touch panning.
- Backend file authorization: validate file ownership (`uploadedByUserId === user.id`) in `application-draft.service.ts` before linking `applicationPdfFileId`, and double-check ownership in `achievement-evidence.service.ts`.
- Backend CSRF: enforce origin checks in `csrf.guard.ts` for all unsafe/state-changing methods (`POST`, `PUT`, `PATCH`, `DELETE`) even on public auth endpoints (`/auth/login`, `/auth/logout`, `/auth/refresh-token`).

**Tech Stack:** Next.js 16 (App Router), React 19, DOMPurify, Zustand, Tailwind CSS v4, NestJS, Mongoose/MongoDB, Jest, Vitest.

**Spec:** User request specifying 5 issues:
1. Stored XSS in application form template & preview (`placeholder-utils.ts:10`, `kstn-application-letter-preview.tsx:1069`).
2. Bottom navigation overlapping stepper footer on mobile (`stepper-footer.tsx:156`, `student-bottom-nav.tsx:52`).
3. Touch drag/panning missing in file preview modal when zoomed (`file-preview-modal.tsx:250`).
4. Insecure direct object reference on `applicationPdfFileId` (`application-draft.service.ts:221`, `achievement-evidence.service.ts:402`).
5. CSRF bypass on public session-changing endpoints (`csrf.guard.ts:27`, `auth.service.ts:567`).

## Global Constraints
- Every code file modified or created must remain strictly under 500 lines.
- Follow CI/CD-first rule: all changes must pass `format:check`, `lint`, `typecheck`, `test`, and `build` on both backend and frontend.
- Maintain documentation integrity and preserve unrelated existing code and comments.

## Review Focus
- Stored XSS payloads (`<img src=x onerror=...>`, `<script>...`) in student profile fields (`placeOfBirth`, `fullName`, etc.) or criterion values must be rendered as escaped entities, not executed.
- Responsive mobile stepper at 320px and 390px viewports must have unblocked buttons ("Tiếp tục", "Lưu", "Nộp đơn"), with bottom nav hidden during stepper and restored upon exiting.
- Image pan when zoomed (> 100%) must respond to touch swiping on mobile viewports without dragging the browser page.
- Attacker attempting to save a draft with another user's `applicationPdfFileId` must receive 403 Forbidden, and non-existent files must receive 404 Not Found.
- External POST requests to `/auth/login`, `/auth/logout`, or `/auth/refresh-token` with missing or mismatched `Origin`/`Referer` headers must be rejected with 403 Forbidden.

---

### Task 1: Stored XSS Mitigation in Application Form Template & Letter Preview

**Files:**
- Modify: `frontend/src/features/admission-cycles/types/application-form-template/placeholder-utils.ts`
- Modify: `frontend/src/features/achievements/components/kstn-application-letter-preview.tsx`
- Test: `frontend/src/features/admission-cycles/types/application-form-template/placeholder-utils.test.ts`

- [ ] **Step 1: Write failing unit test for XSS escaping in `placeholder-utils.test.ts`**
  Add unit tests asserting:
  - `fillFormPlaceholders` with XSS payloads like `<img src=x onerror=alert(1)>` escapes to `&lt;img src=x onerror=alert(1)&gt;`.
  - `fillCriterionPlaceholders` with script tags escapes entities.
  - Normal Vietnamese accented text, quotes, and punctuation are safely handled.

- [ ] **Step 2: Implement `escapeHtml` and `sanitizeHtml` in `placeholder-utils.ts`**
  - Implement `escapeHtml(value: string): string` replacing `&`, `<`, `>`, `"`, `'`.
  - Use `escapeHtml` when replacing placeholders in `fillFormPlaceholders` and `fillCriterionPlaceholders`.
  - Implement `sanitizeHtml(html: string): string` using DOMPurify (with SSR fallback) forbidding dangerous tags (`script`, `iframe`, `object`, `embed`, `form`) and inline event handlers (`on*`).

- [ ] **Step 3: Sanitize template and rendered output in `kstn-application-letter-preview.tsx`**
  - Update `renderBlockHtml` in `kstn-application-letter-preview.tsx` to sanitize input HTML and sanitized output before passing to `dangerouslySetInnerHTML`.
  - Verify file line count remains <= 500 lines (if letter-preview is large, keep edits minimal and localized to `renderBlockHtml`).

- [ ] **Step 4: Run tests and verify**
  Run `pnpm --dir frontend test` (or vitest) to verify `placeholder-utils.test.ts` passes.

---

### Task 2: Fix Bottom Navigation Overlapping Stepper Footer on Mobile

**Files:**
- Create: `frontend/src/stores/ui.store.ts`
- Modify: `frontend/src/components/layout/student-bottom-nav.tsx`
- Modify: `frontend/src/features/achievements/components/student-application-stepper/student-application-stepper.tsx`
- Modify: `frontend/src/features/achievements/components/student-application-stepper/ui/stepper-footer.tsx`
- Test: `frontend/src/stores/ui.store.test.ts`

- [ ] **Step 1: Create `ui.store.ts` with test**
  - Create `frontend/src/stores/ui.store.ts` using Zustand to manage `isBottomNavHidden`.
  - Write unit test in `frontend/src/stores/ui.store.test.ts` verifying state transitions.

- [ ] **Step 2: Update `StudentBottomNav` to respect `isBottomNavHidden`**
  - In `student-bottom-nav.tsx`, read `isBottomNavHidden = useUiStore((s) => s.isBottomNavHidden)`.
  - If `isBottomNavHidden` is `true`, return `null`.

- [ ] **Step 3: Trigger `setBottomNavHidden` in `StudentApplicationStepper`**
  - When `StudentApplicationStepper` mounts, set `setBottomNavHidden(true)`.
  - On cleanup/unmount, set `setBottomNavHidden(false)`.

- [ ] **Step 4: Raise mobile `stepper-footer.tsx` z-index to `z-40`**
  - In `stepper-footer.tsx:156`, change `z-30` to `z-40` for defense-in-depth so it never falls beneath other fixed elements.

---

### Task 3: Support Touch and Pointer Panning in File Preview Modal

**Files:**
- Modify: `frontend/src/components/ui/file-preview-modal.tsx`
- Test: `frontend/src/components/ui/file-preview-modal.test.tsx` (or verify via lint & typecheck)

- [ ] **Step 1: Replace mouse-specific pan handlers with Pointer Events**
  - In `file-preview-modal.tsx`, update `handleMouseDown`, `handleMouseMove`, `handleMouseUp` to `handlePointerDown`, `handlePointerMove`, `handlePointerUp`, `handlePointerCancel`.
  - Use `e.currentTarget.setPointerCapture(e.pointerId)` on pointer down and release on pointer up/cancel.
  - Attach `onPointerDown`, `onPointerMove`, `onPointerUp`, `onPointerCancel` to the viewport container.

- [ ] **Step 2: Prevent browser native gesture hijacking with `touch-none`**
  - When `isImage && zoom > 1`, apply `touch-none` / `touch-action: none` to the viewer area so touch dragging pans the image instead of scrolling or zooming the whole webpage.
  - Verify line count of `file-preview-modal.tsx` stays under 500 lines.

---

### Task 4: Backend File Ownership Validation on Application PDF Linkage

**Files:**
- Modify: `backend/src/achievements/services/application-draft.service.ts`
- Modify: `backend/src/achievements/services/achievement-evidence.service.ts`
- Test: `backend/src/achievements/application-draft-file-ownership.spec.ts`

- [ ] **Step 1: Write failing unit test in `application-draft-file-ownership.spec.ts`**
  - Test case: student calls `saveApplicationDraft` with `applicationPdfFileId` of a file uploaded by a different user -> throws `ForbiddenException`.
  - Test case: student calls `saveApplicationDraft` with non-existent `applicationPdfFileId` -> throws `NotFoundException`.
  - Test case: student calls `saveApplicationDraft` with their own file -> succeeds.

- [ ] **Step 2: Implement ownership validation in `application-draft.service.ts`**
  - In `saveApplicationDraft`, if `dto.applicationPdfFileId` is provided:
    Check `this.fileModel.findOne({ _id: dto.applicationPdfFileId, deletedAt: null })`.
    If not found, throw `NotFoundException({ code: 'APPLICATION_PDF_NOT_FOUND', message: 'Không tìm thấy tệp đơn đăng ký.' })`.
    If `candidateFile.uploadedByUserId !== user.id`, throw `ForbiddenException({ code: 'APPLICATION_PDF_FORBIDDEN', message: 'Bạn không có quyền sử dụng tệp này.' })`.

- [ ] **Step 3: Double-check ownership in `achievement-evidence.service.ts`**
  - In `achievement-evidence.service.ts:402`, verify `candidateFile.uploadedByUserId === user.id` when checking `linkedApp.studentId === user.id`.

- [ ] **Step 4: Run backend tests**
  - Run `pnpm --dir backend test` to verify all tests pass.

---

### Task 5: Backend CSRF Protection for Session-Changing Endpoints

**Files:**
- Modify: `backend/src/auth/guards/csrf.guard.ts`
- Modify: `backend/src/auth/guards/csrf.guard.spec.ts`

- [ ] **Step 1: Update `csrf.guard.spec.ts` with new requirements**
  - Test: Unsafe public request (`POST /auth/login`, `POST /auth/logout`) from valid `FRONTEND_URL` origin is allowed.
  - Test: Unsafe public request with valid `Referer` from `FRONTEND_URL` is allowed.
  - Test: Unsafe public request from cross-site origin (e.g. `https://evil.com`) is rejected with `ForbiddenException`.
  - Test: Unsafe public request with no origin and no referer is rejected with `ForbiddenException`.
  - Test: Safe public request (`GET /auth/avatar/:id`) is allowed regardless of origin.

- [ ] **Step 2: Implement strict origin checks for unsafe methods in `csrf.guard.ts`**
  - Allow safe methods (`GET`, `HEAD`, `OPTIONS`) immediately.
  - For unsafe methods (`POST`, `PUT`, `PATCH`, `DELETE`), extract request origin from `headers.origin` or fallback to parsing `headers.referer`.
  - Compare with `new URL(this.configService.getOrThrow<string>('FRONTEND_URL')).origin`.
  - If missing or mismatched, throw `ForbiddenException('Yêu cầu không đến từ nguồn giao diện được phép.')`.
  - Keep `csrf.guard.ts` under 500 lines.

- [ ] **Step 3: Run backend test suite**
  - Run `pnpm --dir backend test` to confirm `csrf.guard.spec.ts` and all 95 suites pass.

---

### Task 6: Full CI Verification & Pre-Push Validation

- [ ] **Step 1: Run format check and auto-format**
  - Run `pnpm --dir frontend format:check` and `pnpm --dir backend format:check`.
- [ ] **Step 2: Run linter on both sides**
  - Run `pnpm --dir frontend lint` and `pnpm --dir backend lint`.
- [ ] **Step 3: Run typecheck on both sides**
  - Run `pnpm --dir frontend typecheck` and `pnpm --dir backend typecheck`.
- [ ] **Step 4: Run full build and test suites**
  - Run `pnpm --dir backend test`.
  - Run `pnpm --dir backend build` and `pnpm --dir frontend build`.
- [ ] **Step 5: Verify line count constraint**
  - Ensure all modified and new code files have <= 500 lines.
