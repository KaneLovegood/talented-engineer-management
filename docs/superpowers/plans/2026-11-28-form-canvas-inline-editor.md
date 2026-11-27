# Trình Chỉnh Sửa Mẫu Đơn Trực Quan (Inline Notion-Style) — Kế Hoạch Triển Khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nâng cấp `ApplicationFormCanvas` và 3 màn hình có banner đồng bộ sang giao diện chèn trực tiếp kiểu Notion trên tờ giấy A4 (`+ Chèn mục vào vị trí này`), ngôn ngữ tiếng Việt thân thiện (loại bỏ toàn bộ `"khối"` và `#N`), thanh công cụ 1 hàng không rớt nút `Lưu`, và gắn tiêu chí thông minh 1 chạm / tự động tạo mục.

**Architecture:** Tách từ điển ngôn ngữ & vị trí chèn thông minh sang `canvas-block-catalog.ts`, xây bộ chèn không chiếm chiều cao layout (`CanvasInlineInsertLine` + `CanvasBlockPickerPopover` dùng `AnchoredFloatingPortal`) gắn vào `CanvasBlockShell` và `CanvasPaper` để không gây nhảy phân trang A4. Tinh gọn thanh trên cùng thành 1 hàng (`Mẫu có sẵn ▾`), thu bảng công cụ phải về 2 tab mở theo nhu cầu (`Tiêu chí`/`Biến tự động` và `Tùy chỉnh`), rồi nối `CanvasActionRequest` từ `FormTemplateSyncBanner` trên 3 màn hình gọi.

**Tech Stack:** Next.js App Router, React 19, TypeScript, Tailwind CSS v4 (`@theme` semantic tokens), Lucide Icons + `Material*Icon`, `AnchoredFloatingPortal`.

**Spec:** [2026-11-28-form-canvas-inline-editor-design.md](file:///D:/HOC/NAM4/KHOA-LUAN/Talented-Engineer-Management/docs/superpowers/specs/2026-11-28-form-canvas-inline-editor-design.md)

## Global Constraints

- Mọi tệp `.ts` / `.tsx` tạo mới hoặc chỉnh sửa phải nghiêm ngặt `< 500` dòng (`.md` không tính).
- Tuân thủ `curly: ['error', 'all']` trong `frontend/eslint.config.mjs` — mọi `if` / `else` / `for` / `while` bắt buộc có ngoặc nhọn `{ ... }`.
- Dùng semantic `@theme` tokens (`bg-drive-surface`, `bg-surface-1`, `bg-surface-2`, `border-line`, `text-fg`, `text-fg-muted`, `bg-drive-blue`, `bg-drive-blue-container`, `text-drive-blue-on-container`) cho Dark Mode; tuyệt đối không dùng `dark:bg-blue-600/700` với `text-white` và không dùng `border-neutral-800`. Giữ tờ A4 nền trắng (`bg-white text-slate-900`).
- Giữ toàn bộ ngôn ngữ hiển thị thân thiện: không còn từ `"khối"` hay nhãn `#11` trong UI mới/sửa; giữ tương thích 100% chế độ `criteriaMode = true`, `criteriaMode = false` (`Biến tự động`), `editable = false` (Chỉ xem), `isPreviewWithSample = true`, và di động.
- Không chạy `git commit` trừ khi người dùng yêu cầu; không tự chạy lệnh test/lint/typecheck/build tự động theo `.agents/PROJECT_MAP.md` (kiểm tra tĩnh dòng code, imports, đối chiếu spec).

## Review Focus

- **Nhảy phân trang A4 khi rê chuột:** Đường chèn `+ Chèn mục vào vị trí này` đặt trong `CanvasBlockShell` bắt buộc dùng `position: absolute` (không cộng chiều cao vào `[data-block-id]`), để `ResizeObserver` trong `CanvasPaper` không bao giờ đổi số trang khi hover/select.
- **Méo hoặc cắt mép popover khi A4 co tỷ lệ trên màn hình hẹp:** `CanvasBlockPickerPopover` và dropdown `Mẫu có sẵn ▾` phải render qua `AnchoredFloatingPortal` vào `document.body`, không bị ảnh hưởng bởi `transform: scale(...)` của `A4MobileViewport`.
- **Xung đột sự kiện click / kéo-thả trên `CanvasBlockShell`:** Nút `+ Chèn mục vào vị trí này` và nút `+ Chọn tiêu chí` bắt buộc gọi `e.stopPropagation()` và không kích hoạt kéo-thả sắp xếp mục (`draggable={false}` trên nút hoặc chặn `onDragStart`).
- **Tạo mục cho tiêu chí chưa gắn trên đơn đã xóa hết dòng thành tích chuẩn:** `findAchievementInsertIndex(blocks)` phải chèn trước cụm kết đơn (`PROGRAM_CHOICE`, `COMMITMENT`, `THANKS`, `LOCATION_DATE`, `SIGNATURE`) nếu không tìm thấy block thành tích nào, tránh đẩy mục tiêu chí xuống dưới chữ ký.
- **Chế độ Chỉ xem & Xem dữ liệu mẫu (`!isDraft || isPreviewWithSample`) và màn hình không có `onOpenImportTemplate`:** Ẩn hoàn toàn đường chèn, nút `+ Chọn tiêu chí`, thanh định dạng đen và bảng phải; trong `TemplateBuilderView`, menu `Mẫu có sẵn ▾` chỉ hiển thị `Đặt lại mẫu chuẩn Phụ lục 1`.

---

### Task 1: Từ Điển Ngôn Ngữ Mục Đơn, Kiểu Dữ Liệu & Hook Thao Tác Mục / Tiêu Chí

**Files:**
- Create: `frontend/src/features/scoring/components/scoring-criteria/canvas/lib/canvas-block-catalog.ts`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/canvas/lib/canvas-types.ts:1-35`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/canvas/hooks/use-canvas-blocks.ts:1-361`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/canvas/hooks/use-canvas-tools.ts:1-156`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/canvas/hooks/use-criterion-assign.ts:1-169`

**Interfaces:**
- Consumes: `CanvasBlockType`, `CanvasDocumentBlock`, `DEFAULT_CANVAS_BLOCKS` từ `@/features/admission-cycles/types/application-form-template.types`; `CRITERION_ASSIGNABLE_BLOCK_TYPES`, `criterionPlaceholder` từ `canvas/lib/criterion-assign.ts`.
- Produces:
  - `canvas-block-catalog.ts`:
    - `export type InsertableBlockGroup = 'INFO_CRITERIA' | 'TEXT_FOOTER';`
    - `export type InsertableBlockIconKey = 'award' | 'line-1col' | 'line-2col' | 'text' | 'calendar' | 'signature' | 'divider';`
    - `export interface InsertableBlockCatalogItem { description: string; group: InsertableBlockGroup; icon: InsertableBlockIconKey; label: string; type: CanvasBlockType; }`
    - `export const INSERTABLE_BLOCK_GROUPS: ReadonlyArray<{ id: InsertableBlockGroup; label: string }>`
    - `export const INSERTABLE_BLOCK_CATALOG: ReadonlyArray<InsertableBlockCatalogItem>` (7 mục theo đúng bảng Mục 2.1 của spec)
    - `export function getBlockDisplayLabel(type: CanvasBlockType): string` (phủ đủ 26 `CanvasBlockType` theo bảng Mục 2.2 của spec)
    - `export function findAchievementInsertIndex(blocks: ReadonlyArray<CanvasDocumentBlock>): number`
  - `canvas-types.ts`:
    - `export type CanvasDrawerTab = 'VARIABLES' | 'STYLE';`
    - `export interface CanvasActionRequest { kind: 'OPEN_CRITERIA' | 'FOCUS_ORPHAN'; seq: number; }`
    - Giữ `export type CanvasSidebarTab = 'BLOCKS' | 'VARIABLES' | 'STYLE';` để tương thích ngược.
  - `use-canvas-blocks.ts`:
    - `activeBlockId` khởi tạo `null`
    - `insertBlockAt: (type: CanvasBlockType, insertIndex: number) => string`
    - `insertAchievementBlocksForCriteria: (criteriaList: ReadonlyArray<AssignableCriterionOption>) => string | null`
    - `addNewBlock: (type: CanvasBlockType) => string` (gọi lại `insertBlockAt` ở cuối danh sách)
  - `use-canvas-tools.ts`:
    - `activeSidebarTab: CanvasDrawerTab` (mặc định `'VARIABLES'`), `setActiveSidebarTab: Dispatch<SetStateAction<CanvasDrawerTab>>`
  - `use-criterion-assign.ts`:
    - `findBlockIdByCriterionCode: (code: string) => string | null`
    - `findFirstOrphanBlockId: () => string | null`

- [ ] **Step 1: Tạo `canvas-block-catalog.ts` làm nguồn duy nhất cho nhãn tiếng Việt và logic tìm vị trí chèn mục tiêu chí**

  Tạo `frontend/src/features/scoring/components/scoring-criteria/canvas/lib/canvas-block-catalog.ts`:
  - Khai báo `INSERTABLE_BLOCK_GROUPS` (`INFO_CRITERIA`: `'Thông tin & Tiêu chí'`, `TEXT_FOOTER`: `'Văn bản & Cuối đơn'`).
  - Khai báo `INSERTABLE_BLOCK_CATALOG` gồm đủ 7 mục theo đúng thứ tự, tên và ví dụ 1 dòng ở Mục 2.1 của spec:
    1. `ACHIEVEMENT_CUSTOM` — `'Mục điểm / Tiêu chí xét duyệt'` — `'Gắn tiêu chí chấm điểm (GPA, tiếng Anh, NCKH...)'` (`icon: 'award'`)
    2. `CUSTOM_LINE_1COL` — `'Dòng điền thông tin (1 cột)'` — `'VD: Họ tên: ........................................'` (`icon: 'line-1col'`)
    3. `CUSTOM_LINE_2COL` — `'Dòng 2 cột song song'` — `'VD: Ngày sinh: ............ · Nơi sinh: ............'` (`icon: 'line-2col'`)
    4. `CUSTOM_TEXT` — `'Đoạn văn / Cam kết'` — `'Lời mở đầu, nội dung cam đoan hoặc ghi chú'` (`icon: 'text'`)
    5. `LOCATION_DATE` — `'Ngày tháng & Địa điểm'` — `'VD: TP.HCM, ngày ... tháng ... năm 20...'` (`icon: 'calendar'`)
    6. `SIGNATURE` — `'Khu vực ký tên (2 bên)'` — `'Cột chữ ký Khoa/Viện và Sinh viên'` (`icon: 'signature'`)
    7. `DIVIDER` — `'Đường kẻ phân cách'` — `'Tách rõ các phần nội dung trên tờ đơn'` (`icon: 'divider'`)
  - Khai báo `BLOCK_DISPLAY_LABELS: Record<CanvasBlockType, string>` phủ toàn bộ 26 giá trị theo bảng Mục 2.2 của spec và export `getBlockDisplayLabel(type)`.
  - Implement `findAchievementInsertIndex(blocks)`:
    - Quét ngược từ cuối tìm block thuộc `CRITERION_ASSIGNABLE_BLOCK_TYPES`; nếu có tại `i`, trả `i + 1`.
    - Nếu không có, quét xuôi tìm block đầu tiên thuộc `['PROGRAM_CHOICE', 'COMMITMENT', 'THANKS', 'LOCATION_DATE', 'SIGNATURE']`; nếu có tại `j`, trả `j`.
    - Ngược lại trả `blocks.length`.

- [ ] **Step 2: Cập nhật `canvas-types.ts` với `CanvasDrawerTab` và `CanvasActionRequest`**

  Sửa `frontend/src/features/scoring/components/scoring-criteria/canvas/lib/canvas-types.ts`:
  - Thêm `export type CanvasDrawerTab = 'VARIABLES' | 'STYLE';`
  - Thêm `export interface CanvasActionRequest { kind: 'OPEN_CRITERIA' | 'FOCUS_ORPHAN'; seq: number; }`
  - Giữ `CanvasSidebarTab` và `ApplicationFormCanvasHost` hiện tại (không làm vỡ consumer nào).

- [ ] **Step 3: Nâng cấp `use-canvas-blocks.ts` hỗ trợ chèn đúng vị trí & tạo hàng loạt mục tiêu chí**

  Sửa `frontend/src/features/scoring/components/scoring-criteria/canvas/hooks/use-canvas-blocks.ts`:
  - Đổi khởi tạo `activeBlockId` từ `DEFAULT_CANVAS_BLOCKS[0]?.id || null` sang `null` để khi mới mở trang không tự bật thanh định dạng đen.
  - Tách hàm thuần `createBlockByType(type: CanvasBlockType, id: string): CanvasDocumentBlock` từ `switch (type)` hiện có (đổi chữ mẫu mặc định `CUSTOM_TEXT` từ `'Khối văn bản ghi chú hoặc cam kết mới...'` → `'Đoạn văn bản ghi chú hoặc lời cam kết mới...'` và `ACHIEVEMENT_CUSTOM` → `'Tiêu chí / Thành tích:'`).
  - Thêm `insertBlockAt(type: CanvasBlockType, insertIndex: number): string`: tạo `newId = \`blk-\${Date.now()}-\${Math.random().toString(36).slice(2, 6)}\``, clamp `safeIndex` trong `[0, prev.length]`, chèn vào `prev`, set `activeBlockId(newId)`, trả `newId`.
  - Cập nhật `addNewBlock(type)` gọi `insertBlockAt(type, blocks.length)`.
  - Thêm `insertAchievementBlocksForCriteria(criteriaList: ReadonlyArray<AssignableCriterionOption>): string | null`: tạo mỗi tiêu chí 1 `CanvasDocumentBlock` loại `'ACHIEVEMENT_CUSTOM'` có `content: \`\${item.name}: \${criterionPlaceholder(item.code)}\``, chèn hàng loạt tại `findAchievementInsertIndex(prev)`, chọn block đầu tiên mới tạo (`setActiveBlockId(firstId)`), trả `firstId`.
  - Đổi cảnh báo xóa mục cuối (`deleteBlock`): `'Tờ đơn cần giữ lại ít nhất một mục nội dung.'` và khi `handleConfirmReset` xong đặt `setActiveBlockId(null)`.

- [ ] **Step 4: Cập nhật `use-canvas-tools.ts` và `use-criterion-assign.ts`**

  - Trong `use-canvas-tools.ts`: đổi `activeSidebarTab` sang kiểu `CanvasDrawerTab` (mặc định `'VARIABLES'`), cập nhật thông báo copy biến ở dòng 128 sang `'...vào mục mong muốn!'`.
  - Trong `use-criterion-assign.ts`: thêm:
    - `findBlockIdByCriterionCode(code: string): string | null` — trả `blockId` đầu tiên trong `blocks` có `assignedByBlock.get(block.id)?.includes(code.toUpperCase())`.
    - `findFirstOrphanBlockId(): string | null` — trả `blockId` đầu tiên trong `blocks` có ít nhất 1 mã trong `assignedByBlock.get(block.id)` không tồn tại trong `criteriaByCode`.
  - Đảm bảo mọi file thuộc Task 1 đều `< 500` dòng và dùng `{ ... }` cho mọi câu lệnh điều kiện.

---

### Task 2: Bộ Chèn Trực Tiếp Trên Tờ A4 (`CanvasInlineInserter`), Khung Mục (`CanvasBlockShell`) & Tờ Giấy (`CanvasPaper`)

**Files:**
- Create: `frontend/src/features/scoring/components/scoring-criteria/canvas/ui/canvas-inline-inserter.tsx`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/canvas/ui/canvas-block-shell.tsx:1-151`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/canvas/ui/canvas-paper.tsx:1-425`

**Interfaces:**
- Consumes: `AnchoredFloatingPortal` từ `@/components/ui/anchored-floating-portal`; `INSERTABLE_BLOCK_CATALOG`, `INSERTABLE_BLOCK_GROUPS`, `getBlockDisplayLabel` từ `canvas/lib/canvas-block-catalog.ts`; `CanvasBlockType` từ `application-form-template.types`.
- Produces:
  - `canvas-inline-inserter.tsx`:
    - `CanvasBlockPickerPopover`: props `{ align?: 'start' | 'end'; anchorRef: RefObject<HTMLElement | null>; onClose: () => void; onSelect: (type: CanvasBlockType) => void; open: boolean; preferredSide?: 'bottom' | 'top'; }`
    - `CanvasInlineInsertLine`: props `{ insertIndex: number; label?: string; onInsert: (type: CanvasBlockType, insertIndex: number) => void; position?: 'top' | 'bottom'; visible?: boolean; }`
    - `CanvasEndInsertButton`: props `{ buttonLabel?: string; insertIndex: number; onInsert: (type: CanvasBlockType, insertIndex: number) => void; }`
  - `canvas-block-shell.tsx`:
    - `CanvasBlockShell`: thêm props tùy chọn `canInsertBelow?: boolean`, `onInsertBelow?: (type: CanvasBlockType) => void`
    - `AssignedChips`: thêm prop tùy chọn `onOpenCriteriaPicker?: (blockId: string) => void`
  - `canvas-paper.tsx`:
    - `CanvasPaper`: thêm props tùy chọn `onClearSelection?: () => void`, `onInsertBlockAt?: (type: CanvasBlockType, insertIndex: number) => void`

- [ ] **Step 1: Tạo `canvas-inline-inserter.tsx` với đường chèn 0-chiều-cao & popover 7 mục trực quan**

  Tạo `frontend/src/features/scoring/components/scoring-criteria/canvas/ui/canvas-inline-inserter.tsx`:
  - Map `InsertableBlockIconKey` sang Lucide icons (`Award`, `FilePlus2`, `Columns2`, `CaseSensitive`, `CalendarDays`, `PenLine`/`UserCheck`, `Minus`) với nền màu icon phân biệt dịu nhẹ (amber cho mục tiêu chí, `bg-drive-blue-container text-drive-blue-on-container` cho dòng thông tin, `bg-surface-2 text-fg-muted` cho văn bản/cuối đơn).
  - `CanvasBlockPickerPopover`: dùng `AnchoredFloatingPortal` (`minWidth={330}`, `maxHeight={420}`, `onDismiss={onClose}`, `role="menu"`, `aria-label="Chọn mục cần chèn"`), bề mặt `border-line bg-drive-surface text-fg rounded-2xl border p-2 shadow-xl`. Hiển thị 2 nhóm theo `INSERTABLE_BLOCK_GROUPS`, mỗi item là `<button type="button" role="menuitem">` có icon + `item.label` (`text-xs font-semibold text-fg`) + `item.description` (`text-[11px] text-fg-muted`). Bấm chọn → gọi `onSelect(item.type)` và `onClose()`.
  - `CanvasInlineInsertLine`:
    - Định vị `position: absolute` (`position === 'top'` → `-top-2.5`; `'bottom'` → `-bottom-2.5`), `inset-x-0 z-25 flex h-5 items-center justify-center print:hidden`.
    - `pointer-events-none` ở lớp nền, `pointer-events-auto` trên nút pill `+ Chèn mục vào vị trí này` (hoặc `label` tùy biến).
    - Hiển thị `opacity-100` khi `visible || isOpen`, ngược lại `opacity-0 group-hover:opacity-100 focus-within:opacity-100 hover:opacity-100` với `transition-opacity`.
    - Chặn `onClick={(e) => { e.stopPropagation(); setIsOpen((prev) => !prev); }}` và `onDragStart={(e) => { e.preventDefault(); e.stopPropagation(); }}` trên nút để không kích hoạt chọn/kéo block.
  - `CanvasEndInsertButton`: nút pill/dashed đẹp đặt cuối tờ đơn hoặc empty state, mở `CanvasBlockPickerPopover` tại `insertIndex`.

- [ ] **Step 2: Cập nhật `canvas-block-shell.tsx` (nhãn mục thân thiện, đường chèn dưới không đổi chiều cao, nút `+ Chọn tiêu chí`)**

  Sửa `frontend/src/features/scoring/components/scoring-criteria/canvas/ui/canvas-block-shell.tsx`:
  - Trong `CanvasBlockShell`:
    - Thay nhãn kéo-thả `<span>#{index + 1}</span>` bằng `<span>{getBlockDisplayLabel(block.type)}</span>` (thêm `max-w-[180px] truncate` để gọn gàng, vẫn giữ `MaterialDragIndicatorIcon`).
    - Giữ `data-block-id={block.id}` với kích thước box hoàn toàn không đổi. Khi `showInteractiveChrome && canInsertBelow && onInsertBelow`: render `<CanvasInlineInsertLine insertIndex={index + 1} onInsert={(type) => onInsertBelow(type)} position="bottom" visible={isSelected} />` ngay bên trong wrapper `relative` (vì `position: absolute`, `offsetHeight` của `[data-block-id]` không hề thay đổi!).
  - Trong `AssignedChips`:
    - Khi `codes.length === 0`:
      - Nếu `!isDraft`: trả về `null` (không hiện chữ thừa ở chế độ chỉ xem).
      - Nếu `isDraft`: render nút pill `<button type="button" draggable={false} onClick={(e) => { e.stopPropagation(); onOpenCriteriaPicker?.(blockId); }}>` mang icon `MaterialAddIcon` + chữ `Chọn tiêu chí` (viền nét đứt màu emerald dịu, hover nổi rõ) để người dùng bấm chọn ngay trên giấy A4 mà không cần tự đoán phải kéo-thả.

- [ ] **Step 3: Cập nhật `canvas-paper.tsx` nối các điểm chèn trên A4 và bấm nền xám để bỏ chọn**

  Sửa `frontend/src/features/scoring/components/scoring-criteria/canvas/ui/canvas-paper.tsx`:
  - Khai báo `canInsert = ctx.isDraft && !isPreviewWithSample && Boolean(onInsertBlockAt)`.
  - Ở `renderBlockList(pageBlocks, isFirstPage, isLastPage)`:
    - Trạng thái rỗng (`pageBlocks.length === 0`): đổi câu chữ sang `'Tờ đơn chưa có mục nào.'` / `'Bấm nút bên dưới để bắt đầu thêm các mục nội dung vào tờ đơn.'`, kèm `<CanvasEndInsertButton buttonLabel="Chèn mục đầu tiên" insertIndex={0} onInsert={onInsertBlockAt} />` khi `canInsert`.
    - Khi `canInsert && isFirstPage && pageBlocks.length > 0`: render `<div className="relative h-0 print:hidden">` chứa `<CanvasInlineInsertLine insertIndex={0} label="Chèn mục lên đầu trang" onInsert={onInsertBlockAt} position="top" />` (không mang `data-block-id`, căn giữa ngang nên không đè nhãn kéo-thả góc trái của block 0).
    - Trên mỗi `CanvasBlockShell`: truyền `canInsertBelow={canInsert}` và `onInsertBelow={onInsertBlockAt ? (type) => onInsertBlockAt(type, globalIndex + 1) : undefined}`.
    - Khi `canInsert && isLastPage && pageBlocks.length > 0`: sau vòng `pageBlocks.map(...)`, render `<div className="mt-5 flex justify-center print:hidden"><CanvasEndInsertButton buttonLabel="Chèn mục mới vào cuối đơn" insertIndex={blocks.length} onInsert={onInsertBlockAt} /></div>`.
  - Trên nền stage (`stageFrameClassName` / wrapper của trang A4): gắn `onClick={(e) => { if (e.target === e.currentTarget) { onClearSelection?.(); } }}` (và dùng semantic tokens `border-line/85 bg-surface-2/70` thay cho `dark:border-neutral-800 dark:bg-neutral-900/60` ở `stageFrameClassName`!).
  - Đảm bảo `canvas-paper.tsx` sau sửa vẫn `< 470` dòng.

---

### Task 3: Thanh Công Cụ 1 Hàng (`CanvasFloatingIsland`) & Thanh Định Dạng Ngữ Cảnh (`CanvasBlockContextBar`)

**Files:**
- Modify: `frontend/src/features/scoring/components/scoring-criteria/canvas/ui/canvas-floating-island.tsx:1-233`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/canvas/ui/canvas-block-context-bar.tsx:1-230`

**Interfaces:**
- Consumes: `AnchoredFloatingPortal` từ `@/components/ui/anchored-floating-portal`; `CanvasDrawerTab` từ `canvas/lib/canvas-types.ts`; `getBlockDisplayLabel` từ `canvas/lib/canvas-block-catalog.ts`; `CanvasBlockPickerPopover` từ `canvas/ui/canvas-inline-inserter.tsx`.
- Produces:
  - `CanvasFloatingIsland`: props giữ tương thích theo `activeDrawerTab: CanvasDrawerTab`, `onToggleDrawerTab: (tab: CanvasDrawerTab) => void`, bỏ nút `+ Thêm khối`, gom `onOpenImportTemplate` + `onReset` vào dropdown `Mẫu có sẵn ▾`.
  - `CanvasBlockContextBar`: thêm prop tùy chọn `onInsertBelow?: (type: CanvasBlockType) => void`.

- [ ] **Step 1: Thiết kế lại `canvas-floating-island.tsx` gọn đúng 1 hàng, không bao giờ rớt nút `Lưu`**

  Sửa `frontend/src/features/scoring/components/scoring-criteria/canvas/ui/canvas-floating-island.tsx`:
  - Đổi container toolbar từ `flex-wrap` sang `flex-nowrap items-center gap-1.5` (cho phép `overflow-x-auto no-scrollbar` chỉ trên màn siêu hẹp `< 420px`, tuyệt đối không bao giờ wrap 2 hàng tạo hình bầu dục xấu như ảnh cũ).
  - Cụm 1 — Segmented mode toggle:
    - Chế độ chỉnh sửa (`isDraft`): `Chỉnh sửa` (`Sửa` trên `< sm`) | `Xem dữ liệu mẫu` (`Xem mẫu` trên `< sm`).
    - Chế độ chỉ xem (`!isDraft`): `Bố cục chuẩn` (`Bố cục`) | `Xem dữ liệu mẫu` (`Xem mẫu`).
  - Cụm 2 — Nút mở bảng theo ngữ cảnh (`isDraft`, `hidden md:inline-flex`):
    - Khi `criteriaMode = true`: nút `Tiêu chí (${assignedCriteriaCount}/${totalCriteriaCount})` với trạng thái màu thông minh:
      - Đang mở tab `VARIABLES`: nền/viền nổi bật (`border-emerald-500/40 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200`).
      - Chưa mở & còn thiếu tiêu chí (`totalCriteriaCount > 0 && assignedCriteriaCount < totalCriteriaCount`): điểm nhấn amber nhẹ (`border-amber-300/80 bg-amber-50/90 text-amber-800 dark:border-amber-700/70 dark:bg-amber-950/45 dark:text-amber-200`) để người dùng thấy ngay cần gắn thêm tiêu chí.
      - Chưa mở & đủ tiêu chí: viền xanh lá dịu.
    - Khi `criteriaMode = false`: nút `Biến tự động`.
  - Cụm 3 — Dropdown **`Mẫu có sẵn ▾`** (`isDraft`):
    - Dùng `useRef<HTMLButtonElement>(null)` + `isTemplateMenuOpen` + `AnchoredFloatingPortal` (`align="end"`, `minWidth={230}`, `role="menu"`).
    - Nút trigger gọn (`Mẫu có sẵn` trên `sm+`, icon sách trên `< sm`, kèm `ChevronDown` từ `lucide-react`).
    - Bên trong menu:
      - Nếu `onOpenImportTemplate` có giá trị: nút **`Chọn từ Thư viện mẫu`** (icon `MaterialLibraryBooksIcon`, mô tả phụ *"Nạp bố cục từ mẫu có sẵn"*, tôn trọng `importTemplateDisabled`).
      - Nút **`Đặt lại mẫu chuẩn Phụ lục 1`** (icon `MaterialReplayIcon`, mô tả phụ *"Khôi phục cấu trúc mặc định"*, tôn trọng `isSaving`).
  - Cụm 4 — Icon `👁️` (Xem toàn màn hình) + nút chính `Lưu` (`shrink-0 bg-drive-blue hover:bg-drive-blue-hover text-white`).

- [ ] **Step 2: Nâng cấp `canvas-block-context-bar.tsx` với tên mục thân thiện & nút `+ Chèn dưới`**

  Sửa `frontend/src/features/scoring/components/scoring-criteria/canvas/ui/canvas-block-context-bar.tsx`:
  - Đổi `aria-label` của toolbar sang `Tùy chỉnh ${blockLabel}` (với `blockLabel = getBlockDisplayLabel(activeBlock.type)`).
  - Thay badge `#{activeBlockIndex + 1}` bằng badge tên loại mục `blockLabel` (`max-w-[140px] truncate rounded-full bg-white/12 px-2.5 text-[11px] font-semibold text-sky-200`).
  - Thêm nút `+ Chèn dưới` (`ref={insertBtnRef}`, icon `MaterialAddIcon`, tooltip `'Chèn mục mới ngay bên dưới'`, chỉ hiện khi `onInsertBelow` được truyền) mở `<CanvasBlockPickerPopover>` tại `anchorRef={insertBtnRef}` → chọn xong gọi `onInsertBelow(type)`.
  - Cập nhật toàn bộ tooltip/aria-label từ `"khối"` → `"mục"` (`Cỡ chữ mục đang chọn`, `Di chuyển mục lên trên`, `Di chuyển mục xuống dưới`, `Nhân bản mục này`, `Tùy chỉnh lề & nhãn tiêu chí`, `Xóa mục này`).

---

### Task 4: Bảng Công Cụ Mở Theo Nhu Cầu 2 Tab (`CanvasInspectorDrawer`), Gắn Tiêu Chí Thông Minh (`CanvasVariablesTab`) & Tùy Chỉnh Mục (`CanvasStyleTab`)

**Files:**
- Modify: `frontend/src/features/scoring/components/scoring-criteria/canvas/ui/canvas-inspector-drawer.tsx:1-213`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/canvas/ui/canvas-variables-tab.tsx:1-192`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/canvas/ui/canvas-style-tab.tsx:1-325`

**Interfaces:**
- Consumes: `CanvasDrawerTab` từ `canvas/lib/canvas-types.ts`; `getBlockDisplayLabel` từ `canvas/lib/canvas-block-catalog.ts`; `CRITERION_ASSIGNABLE_BLOCK_TYPES` từ `canvas/lib/criterion-assign.ts`.
- Produces:
  - `CanvasInspectorDrawer`: props tinh gọn `{ activeTab: CanvasDrawerTab; children: ReactNode; criteriaMode: boolean; isOpen: boolean; onClose: () => void; onTabChange: (tab: CanvasDrawerTab) => void; unassignedCriteriaCount?: number; }` (bỏ `importTemplateDisabled`, `isSaving`, `onOpenImportTemplate`, `onReset`).
  - `CanvasVariablesTab`: bổ sung props `{ activeBlock: CanvasDocumentBlock | undefined; onAssignToActiveBlock: (code: string) => void; onAutoCreateUnassigned: (criteria: AssignableCriterionOption[]) => void; onCreateBlockForCriterion: (criterion: AssignableCriterionOption) => void; onJumpToCriterion: (code: string) => void; }`.

- [ ] **Step 1: Tinh gọn `canvas-inspector-drawer.tsx` còn 2 tab và xóa footer trùng lặp**

  Sửa `frontend/src/features/scoring/components/scoring-criteria/canvas/ui/canvas-inspector-drawer.tsx`:
  - Giảm `tabs` xuống đúng 2 tab trong `grid-cols-2`:
    1. `VARIABLES`: nhãn `criteriaMode ? 'Tiêu chí' : 'Biến tự động'`, kèm pill đếm `unassignedCriteriaCount` màu amber nhỏ nếu `criteriaMode && (unassignedCriteriaCount ?? 0) > 0`.
    2. `STYLE`: nhãn `'Tùy chỉnh'`.
  - Xóa hoàn toàn khối footer `Phôi mẫu` / `Mẫu chuẩn` (đã chuyển gọn lên menu `Mẫu có sẵn ▾` ở `CanvasFloatingIsland`).
  - Giữ cơ chế `Esc` đóng drawer, desktop side card `w-[336px]` không backdrop (kéo-thả mượt lên A4), và mobile bottom sheet portal `< lg`.

- [ ] **Step 2: Nâng cấp `canvas-variables-tab.tsx` với tự động tạo mục & click 1 chạm**

  Sửa `frontend/src/features/scoring/components/scoring-criteria/canvas/ui/canvas-variables-tab.tsx`:
  - Trong nhánh `criteriaMode`:
    - Tính `assignedCodeSet` (Set mã in hoa đã xuất hiện trong `assignedByBlock`) và `unassignedCriteria = criteria.filter((c) => !assignedCodeSet.has(c.code.toUpperCase()))`.
    - Tính `canAssignToActiveBlock = Boolean(activeBlock && CRITERION_ASSIGNABLE_BLOCK_TYPES.includes(activeBlock.type))`.
    - Nếu `isDraft && unassignedCriteria.length > 0`: hiển thị thẻ CTA nổi bật ở đầu tab với thông điệp `Còn ${unassignedCriteria.length} tiêu chí chưa có trên tờ đơn` và nút **`+ Tự động tạo mục cho ${unassignedCriteria.length} tiêu chí chưa gắn`** gọi `onAutoCreateUnassigned(unassignedCriteria)`.
    - Hiển thị khung hướng dẫn ngữ cảnh gọn:
      - Nếu `canAssignToActiveBlock && activeBlock`: *"Đang chọn mục **${getBlockDisplayLabel(activeBlock.type)}** — bấm `+ Gắn vào mục này` hoặc kéo thả vào tờ đơn."*
      - Ngược lại: *"Chọn 1 dòng tiêu chí trên đơn để gắn trực tiếp, hoặc bấm `+ Tạo dòng mới` / kéo thả."*
    - Trên mỗi thẻ tiêu chí trong danh sách (giữ nguyên `draggable={isDraft}`, `onDragStart`, `onDragEnd`):
      - Nếu `isAssigned`: huy hiệu xanh `Đã gắn` + nút nhỏ **`Đi tới`** gọi `onJumpToCriterion(criterion.code)`.
      - Nếu `!isAssigned && isDraft`: nút 1 chạm:
        - `canAssignToActiveBlock` → **`+ Gắn vào mục này`** gọi `onAssignToActiveBlock(criterion.code)`.
        - Ngược lại → **`+ Tạo dòng mới`** gọi `onCreateBlockForCriterion(criterion)`.
  - Trong nhánh `!criteriaMode` (`Biến tự động`): giữ toàn bộ bộ lọc & danh sách biến, chuẩn hóa sang semantic Dark Mode tokens (`bg-surface-1`, `bg-surface-2`, `border-line`, `text-fg`, `text-fg-muted`) — không để chữ trắng trên nền sáng hoặc nền trắng chói ở Dark Mode.

- [ ] **Step 3: Cập nhật `canvas-style-tab.tsx` dùng từ ngữ `"mục"` & Dark Mode tokens**

  Sửa `frontend/src/features/scoring/components/scoring-criteria/canvas/ui/canvas-style-tab.tsx`:
  - Đổi toàn bộ `"khối"` → `"mục"`:
    - Empty state: `'Nhấp vào một mục bất kỳ trên tờ đơn để tùy chỉnh lề, căn chỉnh và định dạng.'`
    - Nhãn trường thành tích empty hint: `'Gắn tiêu chí vào mục này để tùy chỉnh hiển thị nhãn trường con.'`
    - `'Căn lề khối'` → `'Căn lề mục'`
    - `'Thứ tự & Thao tác khối'` → `'Thứ tự & Thao tác mục'`
    - Tooltips: `'Nhân bản mục này'`, `'Xóa mục này'`
  - Đổi các màu cứng `border-slate-200 bg-slate-50 text-slate-700` sang semantic tokens (`border-line bg-surface-1 text-fg`, `text-fg-muted`, `bg-drive-surface`) để Dark Mode hiển thị sắc nét.

---

### Task 5: Điều Phối `ApplicationFormCanvas` & Nối Banner Đồng Bộ Trên 3 Màn Hình

**Files:**
- Modify: `frontend/src/features/scoring/components/scoring-criteria/application-form-canvas.tsx:1-384`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/ui/form-template-sync-banner.tsx:1-121`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/setup/wizard/wizard-form-step.tsx:1-234`
- Modify: `frontend/src/features/scoring/components/scoring-criteria/rule-set-template-designer-view.tsx:1-166`
- Modify: `frontend/src/features/template-library/components/criteria-template-form.tsx:1-382`

**Interfaces:**
- Consumes: Toàn bộ exports từ Tasks 1–4.
- Produces:
  - `ApplicationFormCanvas`: nhận props `{ actionRequest?: CanvasActionRequest | null; host: ApplicationFormCanvasHost; }` (tương thích 100% với mọi caller hiện có chỉ truyền `host`).
  - `FormTemplateSyncBanner`: nhận thêm prop tùy chọn `actionLabel?: string` (mặc định `'Cập nhật mẫu đơn'`).

- [ ] **Step 1: Cập nhật `application-form-canvas.tsx` điều phối toàn bộ trải nghiệm Concept 2**

  Sửa `frontend/src/features/scoring/components/scoring-criteria/application-form-canvas.tsx`:
  - Bỏ import `CanvasBlocksTab` và import `CanvasSidebarTab` từ `canvas-sidebar-head.tsx`; import `CanvasActionRequest`, `CanvasDrawerTab` từ `canvas/lib/canvas-types.ts` và `CanvasBlockPickerPopover` từ `canvas/ui/canvas-inline-inserter.tsx`.
  - Thêm prop tùy chọn `actionRequest?: CanvasActionRequest | null` vào `ApplicationFormCanvasProps`.
  - Xử lý `useEffect` khi `actionRequest` thay đổi (`actionRequest.seq`):
    - Tắt chế độ xem dữ liệu mẫu (`tools.setIsPreviewWithSample(false)`).
    - Nếu `actionRequest.kind === 'FOCUS_ORPHAN'`: tìm `orphanId = assign.findFirstOrphanBlockId()`; nếu có → `blocksApi.setActiveBlockId(orphanId)` và `requestScrollToBlock(orphanId)`.
    - Mở drawer tab `'VARIABLES'` (`tools.setActiveSidebarTab('VARIABLES'); setIsDrawerOpen(true);`).
  - Thêm phím `Esc` hủy chọn `activeBlockId` khi `!isDrawerOpen && !isFullscreenOpen && blocksApi.activeBlockId`.
  - Tạo các handler gọn:
    - `handleInsertBlockAt(type, insertIndex)`: gọi `const newId = blocksApi.insertBlockAt(type, insertIndex); requestScrollToBlock(newId);`.
    - `handleAutoCreateUnassigned(unassigned)`: gọi `const firstId = blocksApi.insertAchievementBlocksForCriteria(unassigned);` → nếu có `firstId`, `requestScrollToBlock(firstId)` và `notification.success(\`Đã tạo \${unassigned.length} mục cho các tiêu chí chưa gắn.\`)`.
    - `handleCreateBlockForCriterion(criterion)`: gọi `const firstId = blocksApi.insertAchievementBlocksForCriteria([criterion]);` → `requestScrollToBlock(firstId)`.
    - `handleJumpToCriterion(code)`: gọi `const targetId = assign.findBlockIdByCriterionCode(code);` → nếu có, `blocksApi.setActiveBlockId(targetId); requestScrollToBlock(targetId);`.
    - `handleOpenCriteriaFromChip(blockId)`: `blocksApi.setActiveBlockId(blockId); tools.setActiveSidebarTab('VARIABLES'); setIsDrawerOpen(true);`.
  - Truyền `onOpenCriteriaPicker={handleOpenCriteriaFromChip}` vào `AssignedChips`, `onInsertBlockAt={handleInsertBlockAt}` & `onClearSelection={() => blocksApi.setActiveBlockId(null)}` vào `CanvasPaper`, `onInsertBelow` vào `CanvasBlockContextBar`.
  - Cập nhật cụm nút nổi di động (`md:hidden`) thành 2 pill gọn: nút **`+ Chèn mục`** (mở `CanvasBlockPickerPopover` chèn sau mục đang chọn hoặc cuối đơn) và nút **`Tiêu chí (${unassignedCount})`** / **`Biến`** (mở bottom sheet drawer).
  - Cập nhật copy của `ConfirmationModal` khôi phục mẫu chuẩn (`Các khối` → `Các mục`).
  - Đảm bảo `application-form-canvas.tsx` `< 450` dòng.

- [ ] **Step 2: Bổ sung `actionLabel` & Dark Mode cho `form-template-sync-banner.tsx`**

  Sửa `frontend/src/features/scoring/components/scoring-criteria/ui/form-template-sync-banner.tsx`:
  - Thêm prop tùy chọn `actionLabel?: string` (mặc định `'Cập nhật mẫu đơn'`).
  - Bổ sung lớp Dark Mode dịu rõ cho trạng thái đỏ/vàng (`dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-100`, `dark:border-amber-800/70 dark:bg-amber-950/35 dark:text-amber-100` và nền nút `bg-drive-surface`).

- [ ] **Step 3: Nối nút hành động trên `FormTemplateSyncBanner` ở 3 màn hình gọi**

  - `wizard-form-step.tsx`: thêm state `const [canvasActionRequest, setCanvasActionRequest] = useState<CanvasActionRequest | null>(null);`. Trên `<FormTemplateSyncBanner>`: truyền `actionLabel={formSync.orphanedCodes.length > 0 ? 'Kiểm tra vị trí lỗi' : 'Gắn tiêu chí ngay'}` và `onOpenDesigner={() => setCanvasActionRequest((prev) => ({ kind: formSync.orphanedCodes.length > 0 ? 'FOCUS_ORPHAN' : 'OPEN_CRITERIA', seq: (prev?.seq ?? 0) + 1 }))}`. Truyền `actionRequest={canvasActionRequest}` vào `<ApplicationFormCanvas>`.
  - `rule-set-template-designer-view.tsx`: nối tương tự `canvasActionRequest` giữa `FormTemplateSyncBanner` và `ApplicationFormCanvas`, đồng thời truyền `onOpenImportTemplate: () => setShowImportModal(true)` vào `host` để menu `Mẫu có sẵn ▾` trong canvas luôn nhất quán với Wizard.
  - `criteria-template-form.tsx`: nối tương tự `canvasActionRequest` giữa `FormTemplateSyncBanner` (dòng 363) và `ApplicationFormCanvas` (dòng 364) bên trong overlay thiết kế mẫu đơn.

- [ ] **Step 4: Kiểm tra tổng thể toàn bộ tệp đã tạo/sửa**

  Chạy kiểm tra tĩnh (không chạy test/lint/build theo quy định dự án):
  - Đếm số dòng của toàn bộ tệp đã tạo và chỉnh sửa để bảo đảm **100% file `< 500` dòng**.
  - Kiểm tra không còn từ `"Thêm khối"`, `"Xóa khối"`, `"Căn lề khối"`, `"Thao tác khối"`, `"#"` dạng badge kỹ thuật, `dark:bg-blue-600`, `dark:bg-blue-700`, hoặc `border-neutral-800` trong các tệp đã chạm.
  - Rà soát từng câu lệnh `if`/`else`/`for` mới viết có đủ `{ ... }` theo `curly: ['error', 'all']`.
