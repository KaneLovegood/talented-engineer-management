# Thiết kế tính năng: Smart Workspace Tabs + Auto-Draft

- **Ngày thiết kế:** 2026-11-18
- **Phạm vi:** 100% Frontend (`frontend/`), không thay đổi API hay cơ sở dữ liệu Backend
- **Quy tắc ràng buộc:** Mỗi file mã nguồn giữ dưới 500 dòng; tuân thủ design tokens và hệ thống Material 3 trong `frontend/DESIGN.md` và `frontend/src/app/appearance-components.css`.

---

## 1. Tổng quan & Mục tiêu

### 1.1 Bối cảnh & Bài toán
Hiện tại, khu vực giữa cụm Logo bên trái và cụm tiện ích bên phải trên `DashboardHeader` (`frontend/src/components/layout/header.tsx`) đang trống trên màn hình desktop (`lg+`). Đồng thời, nhiều luồng nghiệp vụ có tính chất rẽ nhánh — tiêu biểu như người dùng đang ở màn hình **Tạo đợt xét tuyển** cần bấm **Tạo bộ mới** hoặc **Mở thư viện mẫu**, sau đó quay lại tiếp tục nhập liệu.

Do Next.js App Router unmount page cũ khi điều hướng sang route khác, toàn bộ `useState` cục bộ trên form đang nhập dở bị mất khi chuyển trang.

### 1.2 Mục tiêu thiết kế
1. **Thanh Tab tác vụ kiểu Chrome (`WorkspaceTabBar`):** Tích hợp trực tiếp vào vùng trống trên `DashboardHeader`, cho phép mở song song nhiều trang `/dashboard/*` và chuyển đổi tức thì (tận dụng cache sẵn có của `@tanstack/react-query`).
2. **Hỗ trợ luồng tác vụ phụ ("Mở tab con → Hoàn thành → Quay về tab gốc"):** Cho phép rẽ nhánh sang tab mới để tạo bộ tiêu chí / mẫu biểu, khi đóng tab con hoặc chuyển lại tab gốc thì dữ liệu đang nhập vẫn nguyên vẹn và danh sách tùy chọn tự động được làm mới.
3. **Vòng đời phiên trình duyệt chính xác:** Đóng tab/cửa sổ của ứng dụng rồi mở lại khi trình duyệt vẫn chạy thì **giữ nguyên** toàn bộ tab và nháp; **tắt hẳn trình duyệt** hoặc **đăng xuất** thì **xóa sạch**.
4. **An toàn với Next.js App Router:** Không can thiệp giữ DOM ẩn (`display: none`) gây xung đột CSS `position: fixed` của `.dashboard-page-shell main` hay `useSearchParams` / `z-index` modal.

---

## 2. Vòng đời Lưu trữ Phiên Trình duyệt (Browser-Session Persistence)

### 2.1 Yêu cầu hành vi
- **Đóng tab/cửa sổ web của ứng dụng ("đóng app") rồi mở lại** (khi trình duyệt vẫn đang chạy): Khôi phục toàn bộ danh sách tab đang mở, tab đang active và dữ liệu form nháp.
- **Tắt hẳn trình duyệt ("tắt trình duyệt") rồi mở lại:** Xóa sạch toàn bộ tab và dữ liệu nháp trước đó, khởi tạo lại từ đầu với 1 tab theo URL hiện tại.
- **Đăng xuất (`logout`) hoặc đổi tài khoản:** Xóa sạch dữ liệu tab/nháp của người dùng vừa đăng xuất; cô lập hoàn toàn dữ liệu giữa các `userId`.

### 2.2 Cơ chế kỹ thuật (`browser-session-storage.ts`)
Kết hợp **Session Cookie** phía client và **`localStorage` tách theo `userId`**:

1. **Session Cookie `kstn_ws_session`:**
   - Giá trị là UUID ngẫu nhiên đại diện cho một phiên chạy trình duyệt: `kstn_ws_session=<uuid>; path=/; SameSite=Lax`.
   - Tuyệt đối **không** đặt `Expires` và **không** đặt `Max-Age`. Theo chuẩn trình duyệt, cookie không có thời hạn sẽ được giữ xuyên suốt khi đóng/mở lại tab của trang web và tự động bị trình duyệt hủy khi thoát hẳn trình duyệt.
2. **Khóa `localStorage`:**
   - Lưu dưới khóa `kstn_workspace_tabs:<userId>`.
   - Cấu trúc JSON lưu trữ (`WorkspacePersistedState`):
     ```ts
     interface WorkspacePersistedState {
       browserSessionId: string;
       activeTabId: string;
       tabs: WorkspaceTab[];
       drafts: Record<string, Record<string, unknown>>; // drafts[tabId][formKey]
     }
     ```
3. **Quy trình Hydrate khi mở app cho `userId`:**
   - Đọc giá trị `kstn_ws_session` từ `document.cookie`.
   - Đọc payload hiện có trong `localStorage` theo khóa `kstn_workspace_tabs:<userId>`.
   - **Trường hợp 1 (Còn phiên trình duyệt):** Cookie tồn tại **và** payload có `browserSessionId === cookieSessionId` → khôi phục nguyên vẹn `tabs`, `activeTabId`, `drafts`.
   - **Trường hợp 2 (Tắt hẳn trình duyệt mở lại / phiên mới / dữ liệu hỏng):** Cookie không tồn tại hoặc `browserSessionId` không khớp → nếu chưa có cookie thì sinh UUID mới và ghi vào session cookie `kstn_ws_session`, xóa bỏ payload cũ trong `localStorage`, khởi tạo mới với 1 tab ứng với URL hiện tại (`initialHref`).
4. **Quy trình khi Đăng xuất (`logout`):**
   - Trong `DashboardPageShell` / `DashboardSession`, trước hoặc ngay khi hoàn tất `logout`, gọi `resetOnLogout(userId)` để xóa `kstn_workspace_tabs:<userId>` khỏi `localStorage` và xóa cookie `kstn_ws_session` (`Max-Age=0`).
5. **An toàn I/O:** Mọi thao tác đọc/ghi `document.cookie`, `localStorage`, `JSON.parse`/`JSON.stringify` đều bọc trong `try/catch`; nếu storage bị chặn hoặc đầy quota, store vẫn hoạt động bình thường trên bộ nhớ RAM trong phiên trang.

---

## 3. Kiến trúc Module & Phân tách File

Toàn bộ tính năng được đóng gói trong `frontend/src/features/workspace-tabs/`:

| File | Trách nhiệm chính |
| :--- | :--- |
| `types.ts` | Định nghĩa `WorkspaceTab`, `WorkspaceFormKey`, `WorkspacePersistedState`, hằng số `MAX_WORKSPACE_TABS = 8`. |
| `lib/browser-session-storage.ts` | Quản lý session cookie `kstn_ws_session` và đọc/ghi/xóa `localStorage` cô lập theo `userId`. |
| `lib/route-meta.ts` | Giải mã `pathname + search` thành `{ title, iconKey, formKey }` cho toàn bộ 28 route `/dashboard/*` (đồng bộ nhãn & icon từ `sidebar.tsx`), cùng helper xác định tab có đang chứa nháp khớp route hiện tại hay không. |
| `workspace-tabs.store.ts` | Zustand store (`useWorkspaceTabsStore`) quản lý danh sách tab, tab active, `openerTabId`, custom title và map `drafts[tabId][formKey]`. |
| `components/workspace-tab-bar.tsx` | Giao diện dải tab đặt trên `DashboardHeader` (`hidden lg:flex`), hiển thị các tab, chấm báo nháp, nút đóng `×`, nút `+` mở tab mới và modal xác nhận đóng tab có nháp. |
| `components/workspace-tabs-controller.tsx` | Component điều phối gắn trong `DashboardPageShell`: đồng bộ `pathname + search` với tab active và bắt sự kiện `Ctrl/Cmd + Click` / chuột giữa trên link nội bộ `/dashboard/*`. |
| `hooks/use-workspace-form-draft.ts` | Hook tự động khôi phục & debounce lưu nháp (`300ms`) theo `activeTabId` và `formKey`. |
| `hooks/use-workspace-tab-title.ts` | Hook cho phép các trang chi tiết/form cập nhật tiêu đề cụ thể lên tab đang đứng. |

### 3.1 Chi tiết kiểu dữ liệu (`types.ts`)
```ts
export const MAX_WORKSPACE_TABS = 8;

export type WorkspaceFormKey =
  | 'admission-cycle-create'
  | 'scoring-ruleset-create'
  | 'template-create'
  | 'program-create';

export interface WorkspaceTab {
  id: string;
  href: string;
  title: string;
  iconKey: string;
  openerTabId: string | null;
  customTitle?: string;
}

export interface WorkspacePersistedState {
  browserSessionId: string;
  activeTabId: string;
  tabs: WorkspaceTab[];
  drafts: Record<string, Partial<Record<WorkspaceFormKey, unknown>>>;
}
```

### 3.2 Nhận diện Route & Trạng thái Nháp (`lib/route-meta.ts`)
- Ánh xạ toàn bộ các đường dẫn `/dashboard/*` và query đặc thù (ví dụ: `/dashboard/admission-cycles` → *"Đợt xét duyệt"*, `/dashboard/admission-cycles/new` → *"Tạo đợt xét tuyển"*, `/dashboard/scoring?action=create...` → *"Tạo bộ tiêu chí"*, `/dashboard/templates/new` → *"Tạo mẫu mới"*, `/dashboard/programs/new` → *"Tạo chương trình"*).
- Cung cấp ánh xạ `resolveFormKeyFromHref(href)` để xác định route hiện tại của tab thuộc form tạo mới nào.
- Trạng thái chấm báo nháp trên tab (`hasActiveDraft`) được tính bằng: `Boolean(formKey && drafts[tab.id]?.[formKey] !== undefined)`. Cách tính này đảm bảo nếu tab chuyển sang trang danh sách bình thường thì không hiển thị nhầm dấu nháp, nhưng dữ liệu nháp vẫn không mất nếu người dùng quay lại đúng form tạo mới trên tab đó (cho đến khi đóng tab, hủy bỏ hoặc submit thành công).

### 3.3 Hành vi Zustand Store (`workspace-tabs.store.ts`)
Các action chính:
- `hydrateForUser(userId, initialHref)`: Đọc session từ `browser-session-storage.ts`. Nếu khôi phục thành công, giữ nguyên danh sách tab và nháp; nếu chưa có hoặc khác phiên trình duyệt, tạo 1 tab khởi đầu với `initialHref`.
- `syncActiveTabRoute(href)`: Cập nhật `href`, `title`, `iconKey` của tab đang active khi điều hướng thông thường (click Sidebar, link nội bộ, nút Back/Forward). Nếu `href` thực tế thay đổi so với trước thì xóa `customTitle` cũ để tránh kẹt tiêu đề trang trước.
- `openNewTab(href, options?: { activate?: boolean; openerTabId?: string | null; insertAfterActive?: boolean })`:
  - Kiểm tra giới hạn `MAX_WORKSPACE_TABS = 8`. Nếu đã đạt trần thì trả về `null` (UI giữ nguyên và thông báo nhẹ).
  - Tạo tab mới với `id` ngẫu nhiên, mặc định chèn ngay bên phải tab hiện tại khi `insertAfterActive = true` (hoặc cuối danh sách khi bấm `+`), tự động kích hoạt nếu `activate !== false`.
- `activateTab(tabId)`: Đổi `activeTabId` sang `tabId` và trả về `tab.href` để component gọi `router.push`.
- `closeTab(tabId)`:
  - Nếu `tabs.length <= 1`: Không cho phép đóng để luôn duy trì tối thiểu 1 tab đang mở.
  - Xóa tab khỏi mảng `tabs` và xóa toàn bộ `drafts[tabId]`.
  - Nếu đóng đúng tab đang active, tính `nextTab` theo thứ tự ưu tiên:
    1. Tab có `id === closingTab.openerTabId` (nếu tab gốc vẫn còn đang mở) — giúp quay về đúng ngữ cảnh ban đầu.
    2. Tab liền kề bên phải; nếu đóng tab cuối cùng thì lấy tab liền kề bên trái.
  - Trả về `nextTab.href` (nếu đóng tab đang active) để điều hướng chuyển tới; nếu đóng tab nền thì giữ nguyên route hiện tại.
- `setTabCustomTitle(tabId, title)`: Cập nhật `customTitle` cho tab đang đứng.
- `setFormDraft(tabId, formKey, data)` / `clearFormDraft(tabId, formKey)`: Ghi/xóa dữ liệu nháp vào `drafts[tabId][formKey]` và đồng bộ ngay xuống `browser-session-storage.ts`.
- `resetOnLogout(userId)`: Xóa dữ liệu lưu trữ trên trình duyệt và reset state store về rỗng.

### 3.4 Đồng bộ Điều hướng (`WorkspaceTabsController`)
Gắn bên trong `DashboardShellContent` (`frontend/src/features/dashboard/components/page-shell.tsx`):
- Theo dõi `pathname` và `searchParams`: mỗi khi URL thay đổi do click Sidebar, link thường hoặc Back/Forward trình duyệt, gọi `syncActiveTabRoute(currentHref)` (bỏ qua nếu URL mới trùng khớp với URL của tab vừa được `activateTab` / `openNewTab` / `closeTab` kích hoạt).
- Lắng nghe sự kiện `click` (khi `event.ctrlKey || event.metaKey`) và `auxclick` (`event.button === 1`) ở mức container `document` trên các thẻ `<a href="/dashboard/...">` (nội bộ cùng origin, không có `target="_blank"`): chặn mở cửa sổ trình duyệt mới, thay bằng gọi `openNewTab(href, { activate: true, openerTabId: activeTabId, insertAfterActive: true })` và `router.push(href)`.

### 3.5 Hook Auto-Draft (`use-workspace-form-draft.ts`)
Chữ ký hook:
```ts
useWorkspaceFormDraft<T>({
  formKey,
  value,
  isDirty,
  onRestore,
  enabled = true,
}: {
  formKey: WorkspaceFormKey;
  value: T;
  isDirty: boolean;
  onRestore: (draft: T) => void;
  enabled?: boolean;
}): {
  clearDraft: () => void;
}
```
- **Khôi phục khi mount:** Khi component form được mount trên `activeTabId`, đọc `drafts[activeTabId]?.[formKey]`. Nếu có dữ liệu và chưa restore lần nào cho `tabId` hiện tại thì gọi `onRestore(draft)` một lần.
- **Lưu tự động (debounce `300ms`):** Khi `enabled` là `true` và giá trị `value` thay đổi:
  - Nếu `isDirty === true`: sau `300ms` gọi `setFormDraft(activeTabId, formKey, value)`.
  - Nếu `isDirty === false`: gọi `clearFormDraft(activeTabId, formKey)` để tắt chấm báo nháp khi người dùng tự xóa trắng form.
- **Xóa thủ công:** Gọi `clearDraft()` khi Submit thành công hoặc khi người dùng bấm nút **Hủy bỏ**.

---

## 4. Giao diện & Tương tác Thanh Tab (`WorkspaceTabBar`)

1. **Vị trí trên `DashboardHeader` (`frontend/src/components/layout/header.tsx`):**
   - Chèn `WorkspaceTabBar` giữa cụm Logo trái và cụm nút tiện ích phải với class `hidden lg:flex flex-1 min-w-0 items-center gap-1 px-3`.
   - Trên màn hình `< lg` (tablet/mobile), dải tab ẩn đi để giữ gọn header; dữ liệu tab trong store vẫn bảo toàn.

2. **Thẩm mỹ & Theme Tokens:**
   - Sử dụng trực tiếp CSS variables trong `appearance-components.css` và `globals.css` để tương thích với tính năng **Tùy chỉnh giao diện** và Dark Mode:
     - **Tab đang chọn (Active):** Nền `var(--theme-sheet-bg, var(--color-bg))`, viền `border-line/75`, bo góc `rounded-xl`, chữ và icon dùng `var(--color-accent)` đậm.
     - **Tab nền (Inactive):** Nền trong suốt trên `var(--theme-sidebar-bg)`, chữ `text-fg-muted`, hover chuyển nền `var(--theme-sidebar-hover)`.
   - **Co giãn kiểu Chrome:** Mỗi tab áp dụng `min-w-[96px] max-w-[200px] flex-1`, tiêu đề cắt gọn `truncate` kèm `SimpleTooltip` hiển thị tên đầy đủ khi rê chuột.

3. **Thao tác & Cảnh báo đóng Tab có nháp:**
   - **Click trái:** Kích hoạt tab và `router.push(tab.href)`.
   - **Click chuột giữa (`onAuxClick` với `button === 1`) hoặc bấm nút `×`:**
     - Ẩn nút `×` khi chỉ còn 1 tab duy nhất.
     - Nếu tab có `hasActiveDraft === true`: mở `ConfirmationModal` (`variant="warning"`, tiêu đề *"Đóng tab đang nhập dở?"*, mô tả *"Dữ liệu chưa lưu trong tab này sẽ bị xóa nếu bạn đóng tab."*, nút xác nhận *"Đóng tab"*). Chỉ đóng và xóa nháp sau khi người dùng xác nhận.
     - Nếu tab không có nháp: đóng ngay lập tức.
   - **Nút `+` (Thêm tab mới):** Đặt ngay cạnh tab cuối cùng, điều hướng tới trang mặc định theo vai trò (`/dashboard/programs` cho Cán bộ, `/dashboard` cho Sinh viên). Khi đạt `MAX_WORKSPACE_TABS = 8`, disable nút `+` và hiển thị tooltip *"Đã đạt tối đa 8 tab đang mở"*.

---

## 5. Tích hợp Auto-Draft & Luồng Tác vụ Phụ trên 4 Form Tạo Mới

### 5.1 Tạo đợt xét tuyển
- **Files tích hợp:** `use-admission-cycle-create.ts`, `cycle-create-side-cards.tsx`, `cycle-create-basic-info-card.tsx`.
- **Trạng thái lưu nháp (`admission-cycle-create`):** `programId`, `type`, `name`, `isNameCustomized`, `quota`, `description`, `applicationFormTemplateId`, `studyPlanTemplateId`, `allowPaperSubmission`, `startDate`, `endDate`, `rosterEnrollmentIds`.
- **Hành vi mở Tab con:**
  - Nút **`Tạo bộ mới`** (trong `cycle-create-side-cards.tsx`) và các link **`Mở thư viện mẫu`** (trong `cycle-create-basic-info-card.tsx`) cung cấp handler mở sang **Tab mới** (`openNewTab(href, { activate: true, openerTabId: activeTabId, insertAfterActive: true })`) khi số tab hiện tại `< 8`; nếu đã đạt trần 8 tab thì fallback điều hướng bình thường hoặc thông báo cho người dùng.
- **Tự động làm mới khi quay lại:**
  - Khi `useAdmissionCycleCreate` mount lại với dữ liệu nháp (hoặc khi quay về tab *Tạo đợt xét tuyển*), tự động gọi `queryClient.invalidateQueries` cho `cycleCreationOptions` và `['template-library']` để danh sách bộ tiêu chí và mẫu biểu cập nhật ngay kết quả vừa tạo ở tab con.
- **Xóa nháp:** Gọi `clearDraft()` trong `createMutation.onSuccess` và khi bấm nút *Hủy bỏ*.

### 5.2 Tạo bộ tiêu chí đánh giá
- **File tích hợp:** `use-rule-set-form.ts` (chỉ bật khi `!isDetailMode` — chế độ tạo mới).
- **Trạng thái lưu nháp (`scoring-ruleset-create`):** `name`, `managingDepartment`, `majorCode`, `majorName`, `applicableCohort`, `templateKind`, `publicationScope`, `description`.
- **Xóa nháp:** Khi tạo bộ tiêu chí thành công (`onCreated`) hoặc bấm hủy (`onCancel`).

### 5.3 Tạo mẫu biểu (Thư viện mẫu)
- **File tích hợp:** `template-builder-view.tsx`.
- **Trạng thái lưu nháp (`template-create`):** Lưu kèm `templateType: type` cùng `name`, `description`, `scopeValue`, `criteria`, `studyPlanConfig`, `blocks`. Khi khôi phục kiểm tra khớp `type` trên URL hiện tại.
- **Xóa nháp:** Khi `saveMutation.onSuccess` hoặc bấm hủy quay về `/dashboard/templates`.

### 5.4 Tạo chương trình đào tạo
- **File tích hợp:** `use-program-create.ts`.
- **Trạng thái lưu nháp (`program-create`):** `facultyCode`, `majorCode`, `entryCohortNumber`, `talentedEngineerYear`, `name`, `isNameCustomized`, `customCode`, `description`, `isDescriptionCustomized`, và danh sách lớp khởi tạo (`useProgramCreateClasses`).
- **Xóa nháp:** Khi tạo chương trình thành công hoặc bấm hủy quay về `/dashboard/programs`.

---

## 6. Xử lý Ngoại lệ & Kế hoạch Kiểm thử

### 6.1 Xử lý Ngoại lệ & Bảo mật
- **Phân quyền route:** Toàn bộ điều hướng chuyển tab qua `router.push` đều đi qua `DashboardRouteBoundary`, đảm bảo không vượt qua lớp kiểm tra quyền hiện hành.
- **Đa tài khoản trên cùng trình duyệt:** Kho lưu trữ phân tách theo `userId` (`kstn_workspace_tabs:<userId>`) và được xóa sạch khi `logout`.
- **Lỗi storage / JSON hỏng:** Bọc `try/catch` ở mọi hàm đọc/ghi `localStorage` và `document.cookie`; nếu dữ liệu trong storage không hợp lệ schema, tự động bỏ qua và khởi tạo lại trạng thái mặc định sạch.

### 6.2 Kế hoạch Kiểm thử (Vitest)
1. `frontend/src/features/workspace-tabs/__tests__/browser-session-storage.test.ts`:
   - Kiểm tra giữ nguyên danh sách tab và nháp khi cookie `kstn_ws_session` còn khớp ("đóng app mở lại").
   - Kiểm tra xóa sạch tab và nháp cũ khi mất cookie `kstn_ws_session` ("tắt trình duyệt mở lại").
   - Kiểm tra xóa sạch khi gọi `clearWorkspaceSessionStorage` (`logout`).
   - Kiểm tra cô lập dữ liệu giữa 2 `userId` khác nhau.
   - Kiểm tra xử lý an toàn khi dữ liệu `localStorage` bị hỏng JSON.
2. `frontend/src/features/workspace-tabs/__tests__/workspace-tabs.store.test.ts`:
   - Kiểm tra `hydrateForUser`, `syncActiveTabRoute`, `openNewTab` (chèn sau tab active và giới hạn `MAX_WORKSPACE_TABS = 8`).
   - Kiểm tra `closeTab`: không đóng khi chỉ còn 1 tab; ưu tiên quay về `openerTabId` nếu tab cha còn mở; fallback tab liền kề nếu tab cha đã đóng; tự xóa nháp của tab vừa đóng.
   - Kiểm tra `setFormDraft` / `clearFormDraft` cập nhật đồng thời store và storage.
3. `frontend/src/features/workspace-tabs/__tests__/route-meta.test.ts`:
   - Kiểm tra ánh xạ đúng tiêu đề tiếng Việt, icon và `formKey` cho các route `/dashboard/*` và query đặc biệt (`/dashboard/scoring?action=create...`).
