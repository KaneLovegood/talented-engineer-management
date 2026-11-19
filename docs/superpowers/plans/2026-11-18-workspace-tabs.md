# Smart Workspace Tabs + Auto-Draft — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bổ sung thanh quản lý tab tác vụ kiểu Chrome (`WorkspaceTabBar`) trên `DashboardHeader` kèm cơ chế lưu phiên trình duyệt (cookie phiên + `localStorage` theo `userId`) và tự động lưu nháp (`useWorkspaceFormDraft`) cho 4 form tạo mới.

**Architecture:** Đóng gói module `frontend/src/features/workspace-tabs/` dùng Zustand store đồng bộ với `localStorage` được bảo vệ bởi session cookie `kstn_ws_session` (giữ tab/nháp khi đóng tab web và mở lại, tự xóa sạch khi tắt hẳn trình duyệt hoặc đăng xuất). `WorkspaceTabsController` đồng bộ URL App Router với tab đang mở và bắt `Ctrl/Cmd+Click` / chuột giữa để mở tab con kèm `openerTabId`; hook `useWorkspaceFormDraft` tự động khôi phục & debounce lưu nháp (`300ms`) theo từng tab.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript 5, Zustand 5, `@tanstack/react-query` 5, Lucide React, Tailwind CSS 4, Vitest 4.

**Spec:** [`docs/superpowers/specs/2026-11-18-workspace-tabs-design.md`](../specs/2026-11-18-workspace-tabs-design.md)

## Global Constraints

- Mỗi file code ≤ 500 dòng (`AGENTS.md`).
- Không chạy `git commit` trừ khi người dùng yêu cầu rõ ràng; không tự ý chạy test/lint/typecheck/build sau khi code trừ khi người dùng yêu cầu (`.agents/PROJECT_MAP.md`). Các lệnh `pnpm exec vitest run ...` trong từng task là lệnh kiểm chứng chuẩn để chạy khi được yêu cầu.
- Tuân thủ design tokens trong `frontend/DESIGN.md` và `frontend/src/app/appearance-components.css` (`--theme-sidebar-bg`, `--theme-sheet-bg`, `--theme-sidebar-hover`, `--color-accent`, `--color-line`).
- Tái sử dụng `SimpleTooltip` (`@/components/ui/tooltip`) và `ConfirmationModal` (`@/components/ui/confirmation-modal`).
- Hằng số giới hạn cứng: `MAX_WORKSPACE_TABS = 8`, tên session cookie `kstn_ws_session`, khóa lưu trữ `kstn_workspace_tabs:<userId>`, debounce lưu nháp `300ms`.

## Review Focus

1. **Tắt trình duyệt mở lại còn sót dữ liệu cũ trong `localStorage`** — Khi cookie phiên `kstn_ws_session` mất (hoặc khác `browserSessionId`), `loadWorkspaceSessionState` phải xóa bỏ bản ghi `localStorage` cũ và trả về `null` thay vì khôi phục nhầm → test trong Task 1 (`browser-session-storage.test.ts`).
2. **JSON hỏng hoặc schema không hợp lệ trong `localStorage`** — Dữ liệu bị sửa tay hoặc hỏng định dạng trong `localStorage` không được làm crash ứng dụng khi hydrate; phải bắt lỗi an toàn và khởi tạo tab mới → test trong Task 1 (`browser-session-storage.test.ts`).
3. **Rò rỉ tab/nháp giữa 2 tài khoản trên cùng trình duyệt** — Khi `userA` đăng xuất hoặc `userB` đăng nhập, tab và nháp của `userA` không bao giờ hiển thị bên `userB` → test trong Task 1 & Task 3 (`browser-session-storage.test.ts`, `workspace-tabs.store.test.ts`).
4. **Chấm báo nháp (`hasActiveDraft`) hiển thị sai khi tab đã chuyển sang trang danh sách** — Nếu người dùng đang ở form tạo mới có nháp rồi bấm Sidebar sang trang danh sách ngay trên cùng tab đó, chấm cam không được hiện trên trang danh sách, nhưng quay lại form tạo mới trên tab đó thì nháp vẫn còn → test trong Task 2 & Task 3 (`route-meta.test.ts`, `workspace-tabs.store.test.ts`).
5. **Đóng tab con có `openerTabId` trỏ tới tab cha đã bị đóng trước đó** — Khi tab cha không còn tồn tại trong `tabs`, `closeTab` phải fallback mượt về tab liền kề bên phải/trái thay vì trỏ vào ID không tồn tại → test trong Task 3 (`workspace-tabs.store.test.ts`).

---

## File Structure

| Thao tác | File | Trách nhiệm chính |
| :--- | :--- | :--- |
| Create | `frontend/src/features/workspace-tabs/types.ts` | Định nghĩa `WorkspaceTab`, `WorkspaceFormKey`, `WorkspacePersistedState`, `MAX_WORKSPACE_TABS = 8`. |
| Create | `frontend/src/features/workspace-tabs/lib/browser-session-storage.ts` | Quản lý session cookie `kstn_ws_session` và đọc/ghi/xóa `localStorage` theo `userId`. |
| Create | `frontend/src/features/workspace-tabs/lib/browser-session-storage.test.ts` | Unit test lưu trữ phiên trình duyệt, xóa khi tắt trình duyệt, logout, cô lập user và JSON hỏng. |
| Create | `frontend/src/features/workspace-tabs/lib/route-meta.ts` | Giải mã `pathname + search` thành `{ title, iconKey, formKey }`, ánh xạ Lucide icon và tính `hasActiveDraftForTab`. |
| Create | `frontend/src/features/workspace-tabs/lib/route-meta.test.ts` | Unit test ánh xạ route dashboard, query params tạo mới và trạng thái nháp theo route. |
| Create | `frontend/src/features/workspace-tabs/workspace-tabs.store.ts` | Zustand store (`useWorkspaceTabsStore`) quản lý danh sách tab, tab active, `openerTabId`, `customTitle` và `drafts`. |
| Create | `frontend/src/features/workspace-tabs/workspace-tabs.store.test.ts` | Unit test hydrate, đồng bộ URL, giới hạn 8 tab, đóng tab ưu tiên `openerTabId` / fallback liền kề và dọn nháp. |
| Create | `frontend/src/features/workspace-tabs/hooks/use-workspace-form-draft.ts` | Hook khôi phục nháp khi mount và debounce lưu nháp `300ms` theo `activeTabId` + `formKey`. |
| Create | `frontend/src/features/workspace-tabs/hooks/use-workspace-tab-title.ts` | Hook cập nhật `customTitle` cho tab đang active. |
| Create | `frontend/src/features/workspace-tabs/components/workspace-tab-bar.tsx` | Giao diện dải tab trên `DashboardHeader` (`hidden lg:flex`), nút `+`, nút `×`, chấm nháp và `ConfirmationModal`. |
| Create | `frontend/src/features/workspace-tabs/components/workspace-tabs-controller.tsx` | Điều phối đồng bộ URL với store và bắt `Ctrl/Cmd+Click` / chuột giữa trên link `/dashboard/*`. |
| Modify | `frontend/src/components/layout/header.tsx` | Chèn `WorkspaceTabBar` vào vùng giữa Logo và cụm nút tiện ích phải. |
| Modify | `frontend/src/features/dashboard/components/page-shell.tsx` | Gắn `WorkspaceTabsController` và gọi `resetOnLogout(user.id)` khi đăng xuất. |
| Modify | `frontend/src/features/admission-cycles/components/admission-cycle-create/hooks/use-admission-cycle-create.ts` | Gắn `useWorkspaceFormDraft('admission-cycle-create')`, tự invalidate options & templates khi khôi phục, xóa nháp khi tạo xong. |
| Modify | `frontend/src/features/admission-cycles/components/admission-cycle-create/ui/cycle-create-side-cards.tsx` | Nút **Tạo bộ mới** mở tab con (`openerTabId = activeTabId`). |
| Modify | `frontend/src/features/admission-cycles/components/admission-cycle-create/ui/cycle-create-basic-info-card.tsx` | Link **Mở thư viện mẫu** mở tab con (`openerTabId = activeTabId`). |
| Modify | `frontend/src/features/admission-cycles/components/admission-cycle-create-view.tsx` | Nút **Hủy bỏ** xóa nháp trước khi quay về danh sách. |
| Modify | `frontend/src/features/scoring/components/scoring-criteria/setup/use-rule-set-form.ts` | Gắn `useWorkspaceFormDraft('scoring-ruleset-create')` khi `!isDetailMode` và xóa nháp khi tạo/hủy. |
| Modify | `frontend/src/features/template-library/components/template-builder-view.tsx` | Gắn `useWorkspaceFormDraft('template-create')` theo `type` và xóa nháp khi lưu/hủy. |
| Modify | `frontend/src/features/programs/components/program-create/hooks/use-program-create.ts` | Gắn `useWorkspaceFormDraft('program-create')` và xóa nháp khi tạo/hủy. |

---

### Task 1: Kiểu dữ liệu & Lưu trữ phiên trình duyệt

**Files:**
- Create: `frontend/src/features/workspace-tabs/types.ts`
- Create: `frontend/src/features/workspace-tabs/lib/browser-session-storage.ts`
- Test: `frontend/src/features/workspace-tabs/lib/browser-session-storage.test.ts`

**Interfaces:**
- Consumes: Web `document.cookie`, `window.localStorage`, `crypto.randomUUID` (fallback `Date.now()` + random).
- Produces:
  - `MAX_WORKSPACE_TABS = 8`, `WORKSPACE_SESSION_COOKIE = 'kstn_ws_session'`, `WorkspaceFormKey`, `WorkspaceTab`, `WorkspacePersistedState`
  - `getStorageKey(userId: string): string`
  - `readBrowserSessionCookie(): string | null`
  - `getOrCreateBrowserSessionId(): string`
  - `loadWorkspaceSessionState(userId: string): WorkspacePersistedState | null`
  - `saveWorkspaceSessionState(userId: string, state: WorkspacePersistedState): void`
  - `clearWorkspaceSessionStorage(userId?: string | null): void`

- [x] **Step 1: Tạo `frontend/src/features/workspace-tabs/types.ts`**
  Khai báo `MAX_WORKSPACE_TABS = 8`, union `WorkspaceFormKey`, interface `WorkspaceTab` (`id`, `href`, `title`, `iconKey`, `openerTabId`, `customTitle?`), và interface `WorkspacePersistedState` (`browserSessionId`, `activeTabId`, `tabs`, `drafts`).

- [x] **Step 2: Viết failing tests trong `frontend/src/features/workspace-tabs/lib/browser-session-storage.test.ts`**

```ts
// Các test case bắt buộc:
// 1. "persists and reloads state when browser session cookie matches"
//    saveWorkspaceSessionState('u1', state) -> loadWorkspaceSessionState('u1') trả về đúng state
// 2. "wipes stale localStorage and returns null when browser session cookie is missing"
//    ghi state với sessionId 's-old', xóa cookie kstn_ws_session -> loadWorkspaceSessionState('u1') === null và localStorage.getItem(getStorageKey('u1')) === null
// 3. "isolates persisted state between distinct userIds"
//    lưu cho 'u1' và 'u2' -> đọc 'u1' không lẫn tab/draft của 'u2'
// 4. "clears user storage and expires session cookie on clearWorkspaceSessionStorage"
//    clearWorkspaceSessionStorage('u1') -> localStorage key của 'u1' === null và cookie kstn_ws_session bị xóa
// 5. "returns null safely and removes corrupted JSON from localStorage"
//    ghi '{bad-json' vào localStorage -> loadWorkspaceSessionState('u1') === null (không throw)
```

- [ ] **Step 3: Chạy test kiểm chứng FAIL (khi được yêu cầu chạy test)**
  Run: `pnpm --dir frontend exec vitest run src/features/workspace-tabs/lib/browser-session-storage.test.ts`
  Expected: FAIL vì `browser-session-storage.ts` chưa tồn tại.

- [x] **Step 4: Cài đặt `frontend/src/features/workspace-tabs/lib/browser-session-storage.ts`**
  - Cookie `kstn_ws_session=<uuid>; path=/; SameSite=Lax` tuyệt đối **không** đặt `Expires`/`Max-Age`.
  - `loadWorkspaceSessionState(userId)`: đọc cookie `kstn_ws_session`; nếu thiếu cookie hoặc `parsed.browserSessionId !== cookieSessionId` hoặc thiếu mảng `tabs` hợp lệ thì xóa khóa `kstn_workspace_tabs:<userId>` và trả về `null`.
  - Bọc mọi thao tác `document.cookie`, `localStorage`, `JSON.parse`/`JSON.stringify` trong `try/catch`.

- [ ] **Step 5: Chạy test kiểm chứng PASS (khi được yêu cầu chạy test)**
  Run: `pnpm --dir frontend exec vitest run src/features/workspace-tabs/lib/browser-session-storage.test.ts`
  Expected: PASS toàn bộ 5 test cases.

---

### Task 2: Giải mã Route Metadata, Icon & Trạng thái Nháp

**Files:**
- Create: `frontend/src/features/workspace-tabs/lib/route-meta.ts`
- Test: `frontend/src/features/workspace-tabs/lib/route-meta.test.ts`

**Interfaces:**
- Consumes: `WorkspaceTab`, `WorkspaceFormKey`, `WorkspacePersistedState` từ `../types`; Lucide icons khớp với `frontend/src/components/layout/sidebar.tsx`.
- Produces:
  - `WorkspaceRouteMeta` (`{ title: string; iconKey: string; formKey: WorkspaceFormKey | null }`)
  - `resolveWorkspaceRouteMeta(href: string): WorkspaceRouteMeta`
  - `resolveFormKeyFromHref(href: string): WorkspaceFormKey | null`
  - `hasActiveDraftForTab(tab: WorkspaceTab, drafts: WorkspacePersistedState['drafts']): boolean`
  - `getWorkspaceIcon(iconKey: string): LucideIcon`

- [x] **Step 1: Viết failing tests trong `frontend/src/features/workspace-tabs/lib/route-meta.test.ts`**

```ts
// Các test case bắt buộc:
// 1. "resolves static and dynamic dashboard routes to Vietnamese titles and iconKeys"
//    '/dashboard/admission-cycles' -> title: 'Đợt xét duyệt', formKey: null
//    '/dashboard/admission-cycles/new' -> title: 'Tạo đợt xét tuyển', formKey: 'admission-cycle-create'
//    '/dashboard/programs/new' -> title: 'Tạo chương trình', formKey: 'program-create'
//    '/dashboard/programs/p1/classes/c1' -> title: 'Chi tiết lớp học', formKey: null
// 2. "resolves query-based create routes to their specific formKey"
//    '/dashboard/scoring?action=create&templateKind=ADMISSION' -> title: 'Tạo bộ tiêu chí', formKey: 'scoring-ruleset-create'
//    '/dashboard/scoring' -> title: 'Tiêu chí đánh giá', formKey: null
//    '/dashboard/templates/new?type=ADMISSION_FORM' -> title: 'Tạo mẫu đơn xét tuyển', formKey: 'template-create'
// 3. "hasActiveDraftForTab returns true only when tab href matches the saved draft formKey"
//    tab đang ở '/dashboard/admission-cycles/new' với drafts[tab.id]['admission-cycle-create'] -> true
//    cùng tab đó chuyển sang '/dashboard/admission-cycles' (vẫn còn drafts[tab.id]['admission-cycle-create']) -> false
```

- [ ] **Step 2: Chạy test kiểm chứng FAIL (khi được yêu cầu chạy test)**
  Run: `pnpm --dir frontend exec vitest run src/features/workspace-tabs/lib/route-meta.test.ts`
  Expected: FAIL vì `route-meta.ts` chưa tồn tại.

- [x] **Step 3: Cài đặt `frontend/src/features/workspace-tabs/lib/route-meta.ts`**
  Ánh xạ toàn bộ 28 route `/dashboard/*` (bao gồm dynamic routes `[cycleId]`, `[programId]`, `[classId]`, `[applicationId]`) và query params (`?action=create`, `?type=...`), giữ kích thước file gọn dưới 250 dòng.

- [ ] **Step 4: Chạy test kiểm chứng PASS (khi được yêu cầu chạy test)**
  Run: `pnpm --dir frontend exec vitest run src/features/workspace-tabs/lib/route-meta.test.ts`
  Expected: PASS toàn bộ test cases.

---

### Task 3: Zustand Store Quản lý Tab & Nháp

**Files:**
- Create: `frontend/src/features/workspace-tabs/workspace-tabs.store.ts`
- Test: `frontend/src/features/workspace-tabs/workspace-tabs.store.test.ts`

**Interfaces:**
- Consumes: `types.ts`, `lib/browser-session-storage.ts`, `lib/route-meta.ts`.
- Produces:
  - `useWorkspaceTabsStore` với state (`userId`, `browserSessionId`, `tabs`, `activeTabId`, `drafts`, `isHydrated`) và actions:
    - `hydrateForUser(userId: string, initialHref: string): void`
    - `syncActiveTabRoute(href: string): void`
    - `openNewTab(href: string, options?: { activate?: boolean; openerTabId?: string | null; insertAfterActive?: boolean }): WorkspaceTab | null`
    - `activateTab(tabId: string): string | null`
    - `closeTab(tabId: string): { closed: boolean; nextHref: string | null }`
    - `setTabCustomTitle(tabId: string, title: string): void`
    - `setFormDraft(tabId: string, formKey: WorkspaceFormKey, data: unknown): void`
    - `clearFormDraft(tabId: string, formKey: WorkspaceFormKey): void`
    - `resetOnLogout(userId?: string | null): void`

- [x] **Step 1: Viết failing tests trong `frontend/src/features/workspace-tabs/workspace-tabs.store.test.ts`**

```ts
// Các test case bắt buộc:
// 1. "hydrates single initial tab when no persisted browser session exists and restores on re-hydrate"
// 2. "syncActiveTabRoute updates href/title/iconKey and clears previous customTitle when href changes"
// 3. "openNewTab inserts right after active tab when insertAfterActive is true and enforces MAX_WORKSPACE_TABS (8)"
// 4. "closeTab refuses to close the last remaining tab"
// 5. "closeTab navigates back to openerTabId when parent tab still exists, and falls back to adjacent tab if parent was closed"
// 6. "closeTab deletes drafts[tabId] and persists updated state; resetOnLogout clears store and storage"
// 7. "setFormDraft and clearFormDraft update store drafts and switch hasActiveDraftForTab cleanly"
```

- [ ] **Step 2: Chạy test kiểm chứng FAIL (khi được yêu cầu chạy test)**
  Run: `pnpm --dir frontend exec vitest run src/features/workspace-tabs/workspace-tabs.store.test.ts`
  Expected: FAIL vì `workspace-tabs.store.ts` chưa tồn tại.

- [x] **Step 3: Cài đặt `frontend/src/features/workspace-tabs/workspace-tabs.store.ts`**
  Mỗi thay đổi `tabs`, `activeTabId`, hoặc `drafts` khi đã có `userId` đều gọi `saveWorkspaceSessionState` với `browserSessionId` hiện hành. Đảm bảo `hydrateForUser` bỏ qua nếu đã hydrate đúng `userId` hiện tại và reset sạch nếu đổi sang `userId` khác.

- [ ] **Step 4: Chạy test kiểm chứng PASS (khi được yêu cầu chạy test)**
  Run: `pnpm --dir frontend exec vitest run src/features/workspace-tabs/workspace-tabs.store.test.ts`
  Expected: PASS toàn bộ 7 test cases.

---

### Task 4: Giao diện `WorkspaceTabBar`, `WorkspaceTabsController`, Hooks & Tích hợp Layout

**Files:**
- Create: `frontend/src/features/workspace-tabs/hooks/use-workspace-form-draft.ts`
- Create: `frontend/src/features/workspace-tabs/hooks/use-workspace-tab-title.ts`
- Create: `frontend/src/features/workspace-tabs/components/workspace-tab-bar.tsx`
- Create: `frontend/src/features/workspace-tabs/components/workspace-tabs-controller.tsx`
- Modify: `frontend/src/components/layout/header.tsx:58-96`
- Modify: `frontend/src/features/dashboard/components/page-shell.tsx:20-84`

**Interfaces:**
- Consumes: `useWorkspaceTabsStore`, `hasActiveDraftForTab`, `getWorkspaceIcon`, `MAX_WORKSPACE_TABS`, `SimpleTooltip`, `ConfirmationModal`, `notification`.
- Produces:
  - `useWorkspaceFormDraft<T>({ formKey, value, isDirty, onRestore, enabled? }): { clearDraft: () => void; activeTabId: string; restoredFromDraft: boolean }`
  - `useWorkspaceTabTitle(title?: string | null): void`
  - `WorkspaceTabBar({ homeHref }: { homeHref: string })`
  - `WorkspaceTabsController({ userId }: { userId: string })`

- [x] **Step 1: Cài đặt `hooks/use-workspace-tab-title.ts` và `hooks/use-workspace-form-draft.ts`**
  - `useWorkspaceFormDraft`: theo dõi `activeTabId` + `formKey`; chỉ khôi phục (`onRestore`) đúng 1 lần khi mount/chuyển tab nếu có nháp sẵn; debounce `300ms` lưu nháp khi `enabled && isDirty`; gọi `clearFormDraft` khi `enabled && !isDirty`; trả về `{ clearDraft, activeTabId, restoredFromDraft }`.
  - `useWorkspaceTabTitle`: cập nhật `setTabCustomTitle(activeTabId, title)` khi `title` có giá trị hợp lệ.

- [x] **Step 2: Cài đặt `components/workspace-tab-bar.tsx`**
  - Render `hidden lg:flex min-w-0 flex-1 items-center gap-1 px-3` trên `DashboardHeader`.
  - Áp dụng biến CSS theme (`var(--theme-sheet-bg, var(--color-bg))`, `border-line/75`, `var(--color-accent)`, `var(--theme-sidebar-hover)`).
  - Kích thước tab `min-w-[96px] max-w-[200px] flex-1`, `SimpleTooltip` hiển thị tên đầy đủ, chấm cam `bg-amber-500` khi `hasActiveDraftForTab(tab, drafts) === true`, middle-click / nút `×` (ẩn khi chỉ còn 1 tab).
  - Khi đóng tab có nháp, bật `ConfirmationModal` (`variant="warning"`, *"Đóng tab đang nhập dở?"*) trước khi gọi `closeTab(tabId)` và `router.push(nextHref)`.
  - Nút `+` mở tab mới tại `homeHref`; disable khi `tabs.length >= MAX_WORKSPACE_TABS` kèm tooltip *"Đã đạt tối đa 8 tab đang mở"*.

- [x] **Step 3: Cài đặt `components/workspace-tabs-controller.tsx` và gắn vào `header.tsx` & `page-shell.tsx`**
  - `WorkspaceTabsController` gọi `hydrateForUser(userId, currentHref)` khi mount/đổi user, đồng bộ `syncActiveTabRoute(currentHref)` khi `pathname + search` đổi do điều hướng thường, và lắng nghe `click` (`ctrlKey || metaKey`) / `auxclick` (`button === 1`) trên thẻ `<a href="/dashboard/...">` cùng origin (không `target="_blank"`) để gọi `openNewTab(..., { activate: true, openerTabId: activeTabId, insertAfterActive: true })` + `router.push`.
  - Trong `header.tsx`: đặt `<WorkspaceTabBar homeHref={homeHref} />` giữa khối Logo trái và khối Right Controls.
  - Trong `page-shell.tsx`: truyền `user.id` xuống `DashboardShellContent`, render `<WorkspaceTabsController userId={user.id} />`, và bọc `onLogout` để gọi `resetOnLogout(user.id)` trước/sau khi `logout()` thành công.

---

### Task 5: Tích hợp Auto-Draft & Tab con cho Luồng Tạo Đợt Xét Tuyển

**Files:**
- Modify: `frontend/src/features/admission-cycles/components/admission-cycle-create/hooks/use-admission-cycle-create.ts`
- Modify: `frontend/src/features/admission-cycles/components/admission-cycle-create/ui/cycle-create-side-cards.tsx:90-170`
- Modify: `frontend/src/features/admission-cycles/components/admission-cycle-create/ui/cycle-create-basic-info-card.tsx:200-250`
- Modify: `frontend/src/features/admission-cycles/components/admission-cycle-create-view.tsx:144-169`

**Interfaces:**
- Consumes: `useWorkspaceFormDraft`, `useWorkspaceTabsStore`, `MAX_WORKSPACE_TABS`, `notification`.
- Produces: Auto-draft cho `admission-cycle-create`, mở tab con cho *Tạo bộ mới* & *Mở thư viện mẫu*, tự làm mới query khi quay lại từ tab con, xóa nháp khi tạo thành công hoặc hủy.

- [x] **Step 1: Gắn `useWorkspaceFormDraft` và auto-invalidate vào `use-admission-cycle-create.ts`**
  - Định nghĩa snapshot nháp (`programId`, `type`, `name`, `isNameCustomized`, `quota`, `description`, `applicationFormTemplateId`, `studyPlanTemplateId`, `allowPaperSubmission`, `startDate`, `endDate`, `rosterEnrollmentIds`).
  - Tính `isDirty` khi người dùng đã chọn chương trình, sửa tên/mô tả/chỉ tiêu/mẫu đơn hoặc danh sách SV bổ sung.
  - Khi `restoredFromDraft === true` (vừa quay lại tab Tạo đợt), gọi `queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all })` và `queryClient.invalidateQueries({ queryKey: ['template-library'] })`.
  - Gọi `clearDraft()` trong `createMutation.onSuccess` và expose `handleCancel` (xóa nháp rồi điều hướng `/dashboard/admission-cycles`).

- [x] **Step 2: Mở Tab con ở `cycle-create-side-cards.tsx`, `cycle-create-basic-info-card.tsx` và gắn `handleCancel` ở `admission-cycle-create-view.tsx`**
  - Tạo helper dùng chung mở tab con (`openChildWorkspaceTab(href)`): nếu `tabs.length < MAX_WORKSPACE_TABS` thì gọi `openNewTab(href, { activate: true, openerTabId: activeTabId, insertAfterActive: true })` + `router.push(href)`; nếu đã đạt 8 tab thì thông báo `notification.warning` và vẫn điều hướng bình thường để không chặn người dùng.
  - Nút **Tạo bộ mới** (cả 2 vị trí trong `CycleCreateSideCards`) và 2 link **Mở thư viện mẫu** (trong `CycleCreateBasicInfoCard`) kích hoạt mở tab con khi click thường.
  - Nút **Hủy bỏ** trong `AdmissionCycleCreateView` gọi `form.handleCancel()` để dọn nháp sạch sẽ.

---

### Task 6: Tích hợp Auto-Draft cho 3 Form Tạo Mới còn lại

**Files:**
- Modify: `frontend/src/features/scoring/components/scoring-criteria/setup/use-rule-set-form.ts`
- Modify: `frontend/src/features/template-library/components/template-builder-view.tsx`
- Modify: `frontend/src/features/programs/components/program-create/hooks/use-program-create.ts`

**Interfaces:**
- Consumes: `useWorkspaceFormDraft` từ `@/features/workspace-tabs/hooks/use-workspace-form-draft`.
- Produces: Auto-draft cho `'scoring-ruleset-create'`, `'template-create'`, và `'program-create'`, kèm xóa nháp khi submit thành công hoặc hủy.

- [x] **Step 1: Gắn `useWorkspaceFormDraft` (`scoring-ruleset-create`) vào `use-rule-set-form.ts`**
  - Chỉ bật (`enabled: !isDetailMode`). Lưu `name`, `managingDepartment`, `majorCode`, `majorName`, `applicableCohort`, `templateKind`, `publicationScope`, `description`.
  - Gọi `clearDraft()` sau khi `createRuleSet` thành công trước `onCreated(created)` và bọc `onCancel` gọi `clearDraft()` trước khi thoát.

- [x] **Step 2: Gắn `useWorkspaceFormDraft` (`template-create`) vào `template-builder-view.tsx`**
  - Lưu kèm `templateType: type` cùng `name`, `description`, `scopeValue`, `criteria`, `studyPlanConfig`, `blocks`; chỉ khôi phục khi `draft.templateType === type`.
  - Gọi `clearDraft()` trong `saveMutation.onSuccess` và khi bấm nút *Hủy*.

- [x] **Step 3: Gắn `useWorkspaceFormDraft` (`program-create`) vào `use-program-create.ts`**
  - Lưu `facultyCode`, `majorCode`, `entryCohortNumber`, `talentedEngineerYear`, `name`, `isNameCustomized`, `customCode`, `description`, `isDescriptionCustomized`, `classCount`, `customClasses`, `isClassCodesCustomized`.
  - Gọi `clearDraft()` khi `createProgram` thành công hoặc khi điều hướng hủy tạo chương trình.

---

## Verification Gate (khi được người dùng yêu cầu kiểm tra)

- Chạy unit tests workspace-tabs:
  `pnpm --dir frontend exec vitest run src/features/workspace-tabs`
- Kiểm tra typecheck & lint frontend:
  `pnpm --dir frontend typecheck && pnpm --dir frontend lint`
- Kiểm tra độ dài mỗi file mới/sửa ≤ 500 dòng.
