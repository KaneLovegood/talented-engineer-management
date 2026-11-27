# Thiết kế Trình Chỉnh Sửa Mẫu Đơn Trực Quan (Inline Notion-Style — Concept 2)

**Ngày:** 2026-11-28  
**Phạm vi:** `ApplicationFormCanvas` và các màn hình gọi trực tiếp (`WizardFormStep`, `RuleSetTemplateDesignerView`, `CriteriaTemplateForm`, `TemplateBuilderView`)  
**Trạng thái:** Đã thống nhất thiết kế với người dùng, chờ duyệt tài liệu spec trước khi lập kế hoạch triển khai.

---

## 1. Bối cảnh & Mục tiêu

### Vấn đề hiện tại
1. **Thuật ngữ kỹ thuật khó hiểu:** Giao diện dùng lặp từ `"khối"` (`+ Thêm khối`, `Khối thông tin có dòng chấm`, `Dòng 1 cột (Nhãn + Đường chấm)`, `Khối thành tích & tiêu chí`, `Khối chữ ký`, `Xóa khối`) và mã số kỹ thuật (`#11`) khiến cán bộ/giảng viên không chuyên kỹ thuật khó hình dung tác dụng thực tế trên tờ đơn hành chính.
2. **Thanh công cụ chồng chéo & vỡ dòng:** `CanvasFloatingIsland` có thể rớt nút `Lưu` xuống hàng thứ 2 khi mở bảng công cụ phải; đồng thời 4 thanh nổi xếp chồng nhau (banner cảnh báo đồng bộ, thanh pill chính, thanh định dạng đen hiện ngay khi vừa mở trang vì chọn sẵn block đầu tiên, và thanh `Bố cục in | Đọc di động | Zoom` tự xuất hiện do bảng phải 336px bóp hẹp tờ A4 dưới `794px`).
3. **Thao tác lặp & thiếu điểm chèn tại chỗ:** Nút `Phôi mẫu` và `Mẫu chuẩn` bị lặp ở cả thanh công cụ lẫn đáy bảng phải; bấm thêm mục luôn đẩy xuống cuối tờ đơn thay vì chèn đúng chỗ người dùng đang nhìn; gắn tiêu chí chỉ có kéo-thả nên khó thao tác khi có nhiều tiêu chí hoặc trên màn hình hẹp.

### Mục tiêu & Tiêu chí thành công
- **Ngôn ngữ hành chính tự nhiên:** Loại bỏ hoàn toàn từ `"khối"` và mã `#N` trong giao diện người dùng, thay bằng `"mục"` và tên thành phần trực quan kèm ví dụ 1 dòng.
- **1 thanh công cụ trên cùng gọn, đúng 1 hàng:** Không bao giờ rớt nút `Lưu` xuống dòng 2 trên desktop/tablet; mở trang lên là thấy tờ giấy A4 rộng tối đa, sạch sẽ.
- **Chèn đúng vị trí trên giấy A4:** Rê chuột hoặc chọn bất kỳ mục nào đều có thể bấm `+ Chèn mục vào vị trí này` để chèn ngay phía dưới (hoặc đầu/cuối trang) mà không làm giật phân trang A4.
- **Gắn tiêu chí thông minh 1 chạm:** Hỗ trợ tự động tạo mục cho tất cả tiêu chí chưa gắn, click 1 chạm để gắn vào mục đang chọn hoặc tạo dòng mới, bấm trực tiếp `+ Chọn tiêu chí` trên tờ giấy, và giữ nguyên kéo-thả.
- **Tương thích trọn vẹn 4 màn hình gọi & mọi chế độ:** Hoạt động đồng nhất cho chế độ Bộ tiêu chí (`criteriaMode = true`), Thư viện mẫu (`criteriaMode = false`, dùng `Biến tự động`), chế độ Chỉ xem (`editable = false`), Xem trước dữ liệu mẫu, Dark Mode, và thiết bị di động.
- **Giới hạn kích thước file:** Mọi tệp `.ts` / `.tsx` tạo mới hoặc chỉnh sửa phải nghiêm ngặt `< 500` dòng.

---

## 2. Bảng Chuẩn Hóa Từ Ngữ Giao Diện

Toàn bộ nhãn hiển thị được tập trung tại một nguồn duy nhất: `frontend/src/features/scoring/components/scoring-criteria/canvas/lib/canvas-block-catalog.ts`.

### 2.1. Thành phần có thể chèn (7 loại)

| `CanvasBlockType` | Nhóm | Tên hiển thị | Mô tả / Ví dụ 1 dòng |
|---|---|---|---|
| `ACHIEVEMENT_CUSTOM` | Thông tin & Tiêu chí | **Mục điểm / Tiêu chí xét duyệt** | Gắn tiêu chí chấm điểm (GPA, tiếng Anh, NCKH...) |
| `CUSTOM_LINE_1COL` | Thông tin & Tiêu chí | **Dòng điền thông tin (1 cột)** | VD: Họ tên: ........................................ |
| `CUSTOM_LINE_2COL` | Thông tin & Tiêu chí | **Dòng 2 cột song song** | VD: Ngày sinh: ............ · Nơi sinh: ............ |
| `CUSTOM_TEXT` | Văn bản & Cuối đơn | **Đoạn văn / Cam kết** | Lời mở đầu, nội dung cam đoan hoặc ghi chú |
| `LOCATION_DATE` | Văn bản & Cuối đơn | **Ngày tháng & Địa điểm** | VD: TP.HCM, ngày ... tháng ... năm 20... |
| `SIGNATURE` | Văn bản & Cuối đơn | **Khu vực ký tên (2 bên)** | Cột chữ ký Khoa/Viện và Sinh viên |
| `DIVIDER` | Văn bản & Cuối đơn | **Đường kẻ phân cách** | Tách rõ các phần nội dung trên tờ đơn |

### 2.2. Nhãn rút gọn cho tất cả 26 `CanvasBlockType` (dùng trên badge mục đang chọn & thanh định dạng)

| Loại mục | Nhãn hiển thị ngắn |
|---|---|
| `HEADER_APPENDIX` | `Tiêu đề phụ lục` |
| `TWO_COLUMNS` | `Quốc hiệu & Cơ quan` |
| `TITLE` | `Tên đơn` |
| `RECIPIENT` | `Kính gửi` |
| `STUDENT_NAME` | `Họ tên sinh viên` |
| `STUDENT_DOB_POB` | `Ngày sinh & Nơi sinh` |
| `STUDENT_CODE_CLASS` | `MSSV & Lớp` |
| `STUDENT_MAJOR` | `Chuyên ngành` |
| `STUDENT_FACULTY` | `Khoa / Viện` |
| `STUDENT_PHONE` | `Số điện thoại` |
| `STUDENT_INFO` | `Thông tin sinh viên` |
| `ACHIEVEMENT_ACADEMIC` | `Kết quả học tập` |
| `ACHIEVEMENT_LANGUAGE` | `Chứng chỉ ngoại ngữ` |
| `ACHIEVEMENT_TRAINING` | `Kết quả rèn luyện` |
| `ACHIEVEMENT_RESEARCH` | `Nghiên cứu & Thành tích` |
| `ACHIEVEMENT_CUSTOM` | `Mục tiêu chí` |
| `ACHIEVEMENT_LIST` | `Danh sách thành tích` |
| `PROGRAM_CHOICE` | `Nguyện vọng chương trình` |
| `COMMITMENT` | `Lời cam đoan` |
| `THANKS` | `Lời cảm ơn` |
| `LOCATION_DATE` | `Ngày tháng & Địa điểm` |
| `SIGNATURE` | `Khu vực ký tên` |
| `CUSTOM_LINE_1COL` | `Dòng 1 cột` |
| `CUSTOM_LINE_2COL` | `Dòng 2 cột` |
| `CUSTOM_TEXT` | `Đoạn văn` |
| `DIVIDER` | `Đường kẻ phân cách` |

### 2.3. Từ ngữ điều khiển chung

| Cũ | Mới |
|---|---|
| `Thiết kế` / `Dữ liệu mẫu` | `Chỉnh sửa` / `Xem dữ liệu mẫu` |
| `Gán tiêu chí (0/6)` | `Tiêu chí (0/6)` |
| `Phôi mẫu` + `Mẫu chuẩn` (2 nút lặp) | Menu `Mẫu có sẵn ▾` (`Chọn từ Thư viện mẫu`, `Đặt lại Phụ lục 1`) |
| `[kéo thả tiêu chí vào đây]` | Nút pill `+ Chọn tiêu chí` |
| `Khối` / `Định dạng khối` / `Xóa khối` / `Nhân bản khối` | `Mục` / `Tùy chỉnh mục` / `Xóa mục` / `Nhân bản mục` |
| `Chưa có khối nội dung nào` | `Tờ đơn chưa có mục nào` + nút `+ Chèn mục đầu tiên` |
| `Tờ đơn cần giữ lại ít nhất một khối nội dung.` | `Tờ đơn cần giữ lại ít nhất một mục nội dung.` |

---

## 3. Thiết kế Giao diện & Tương tác

### 3.1. Thanh công cụ trên cùng 1 hàng (`CanvasFloatingIsland`)
- Bố cục **1 hàng duy nhất (`flex-nowrap`)**, căn giữa phía trên tờ A4 (`sticky top-2 z-20`), bo tròn mềm (`rounded-full`) dùng semantic token `border-line/85 bg-drive-surface/95 text-fg`.
- **Chế độ chỉnh sửa (`isDraft = true`):**
  1. Segmented tab: **`Chỉnh sửa`** | **`Xem dữ liệu mẫu`** (trên `< sm` rút gọn thành `Sửa` | `Xem mẫu`).
  2. Nút mở bảng phải theo ngữ cảnh:
     - `criteriaMode = true`: **`Tiêu chí (assigned/total)`**. Khi còn tiêu chí chưa gắn (`total > 0 && assigned < total`), hiển thị màu nhấn amber nhẹ (`border-amber-300/80 bg-amber-50/90 text-amber-800 dark:border-amber-700/70 dark:bg-amber-950/50 dark:text-amber-200`). Khi đã gắn đủ (`total > 0 && assigned === total`), hiển thị màu xanh lá đạt chuẩn. Khi đang mở drawer tab `VARIABLES`, hiển thị trạng thái active rõ ràng.
     - `criteriaMode = false`: **`Biến tự động`** (mở drawer tab `VARIABLES`).
  3. Menu **`Mẫu có sẵn ▾`** (dùng `AnchoredFloatingPortal`, `align="end"`):
     - Mục 1 (chỉ hiện khi `host.onOpenImportTemplate` được truyền): **`Chọn từ Thư viện mẫu`** (tôn trọng `importTemplateDisabled`).
     - Mục 2: **`Đặt lại mẫu chuẩn Phụ lục 1`** (mở `ConfirmationModal` xác nhận khôi phục).
  4. Icon **`👁️`** (`Xem mẫu đơn toàn màn hình`).
  5. Nút chính **`Lưu`** / **`Đang lưu...`** (`shrink-0`, không bao giờ rớt dòng).
- **Chế độ chỉ xem (`isDraft = false`):**
  - `[Bố cục chuẩn | Xem dữ liệu mẫu]` · badge **`Chỉ xem`** (tooltip `readOnlyHint`) · icon **`👁️`**.

### 3.2. Cơ chế chèn trực tiếp trên tờ A4 (`CanvasInlineInserter`)
- **Trạng thái hiển thị:** Chỉ hoạt động khi `isDraft && !isPreviewWithSample`. Ẩn hoàn toàn khi in (`print:hidden`), khi chỉ xem, hoặc khi đang xem dữ liệu mẫu.
- **Chống nhảy phân trang A4 (Zero-Shift Overlay):**
  - `CanvasPaper` đo `el.offsetHeight` của `[data-block-id]` qua `ResizeObserver` để chia trang (`partitionBlocks`).
  - Mỗi đường chèn giữa các mục được đặt ở mép dưới của `CanvasBlockShell` bằng `position: absolute; left: 0; right: 0; bottom: -10px; z-index: 25` với vùng chạm mượt (`h-5`) nhưng **không chiếm chiều cao luồng layout** của `[data-block-id]`.
  - Khi không hover/không chọn và popover đang đóng: đường chèn ở trạng thái `opacity-0` (`group-hover:opacity-100`, `focus-within:opacity-100`). Khi mục đang được chọn (`isSelected`) hoặc popover của đúng vị trí đó đang mở: giữ `opacity-100`.
  - Đường chèn gồm 1 đường ngang mảnh màu nhấn (`bg-drive-blue/35`) + nút pill ở giữa **`+ Chèn mục vào vị trí này`**.
- **3 điểm chèn bổ sung:**
  1. **Đầu trang 1:** 1 đường chèn mảnh nằm trong wrapper `relative h-0` ngay trên mục đầu tiên (`insertIndex = 0`), căn giữa theo chiều ngang để không đè lên nhãn kéo-thả góc trái của mục đầu tiên (hiện khi rê chuột vào mép trên hoặc focus).
  2. **Cuối tờ đơn (sau mục cuối cùng của trang cuối):** 1 nút nét đứt rõ ràng **`+ Chèn mục mới vào cuối đơn`** (`insertIndex = blocks.length`, nằm ngay sau danh sách mục trên trang cuối, không ảnh hưởng đo `[data-block-id]`).
  3. **Trạng thái rỗng (`blocks.length === 0`):** Empty state kèm nút **`+ Chèn mục đầu tiên`** (`insertIndex = 0`).
- **Popover chọn mục trực quan (`CanvasBlockPickerPopover`):**
  - Render qua `AnchoredFloatingPortal` (vào `document.body`, `minWidth={320}`, `maxHeight={420}`, tự lật lên/xuống theo khoảng trống viewport, tự đóng khi bấm ra ngoài hoặc nhấn `Esc`).
  - Vì portal nằm ngoài container `transform: scale(...)` của `A4MobileViewport`, menu luôn sắc nét đúng kích thước chữ gốc ngay cả khi A4 đang thu phóng.
  - Hiển thị 2 nhóm (**Thông tin & Tiêu chí** — 3 mục; **Văn bản & Cuối đơn** — 4 mục). Mỗi lựa chọn gồm icon màu theo nhóm + tên mục đậm + dòng mô tả/ví dụ 1 dòng.
  - Khi bấm chọn loại mục `type` tại vị trí `insertIndex`: gọi `insertBlockAt(type, insertIndex)` → đóng popover → tự động chọn mục vừa chèn (`activeBlockId = newId`) → cuộn mượt và focus vào vùng nhập nội dung (`requestScrollToBlock(newId)`).

### 3.3. Thanh định dạng mục đang chọn (`CanvasBlockContextBar`)
- **Khởi tạo sạch:** `useCanvasBlocks` khởi tạo `activeBlockId = null` (thay vì tự chọn mục đầu tiên). Thanh định dạng đen chỉ hiện khi người dùng bấm vào một mục trên tờ giấy (`isDraft && activeBlock && !isPreviewWithSample`).
- **Hủy chọn nhanh:** Bấm phím `Esc` (khi không có popover/drawer mở) hoặc bấm vùng trống nền xám quanh tờ A4 sẽ đặt `activeBlockId = null` để trả lại màn hình gọn.
- **Nhãn thân thiện:** Thay badge `#11` bằng tên loại mục lấy từ `getBlockDisplayLabel(activeBlock.type)` (VD: `Dòng 1 cột`, `Mục tiêu chí`, `Khu vực ký tên`).
- **Badge kéo-thả trên `CanvasBlockShell`:** Cũng thay `#11` bằng icon kéo + tên loại mục ngắn (chỉ hiện khi hover/chọn mục).
- **Nút `+ Chèn dưới` trên thanh định dạng:** Cho phép mở `CanvasBlockPickerPopover` ngay từ nút này (`insertIndex = activeBlockIndex + 1`) — bảo đảm thao tác chèn tại chỗ hoạt động mượt trên màn hình cảm ứng/tablet/di động (nơi không có hover chuột) và bằng bàn phím.
- Giữ đầy đủ các nút định dạng: `B`, `I`, `U`, `Xóa định dạng`, `Cỡ chữ (10–18 pt)`, 4 nút căn lề, `↑`, `↓`, `Nhân bản mục`, `Tùy chỉnh lề & nhãn` (mở drawer tab `STYLE`), `Xóa mục`.

### 3.4. Gắn tiêu chí thông minh & Bảng công cụ mở theo nhu cầu (`CanvasInspectorDrawer` + `CanvasVariablesTab` + `CanvasStyleTab`)
- **Đóng mặc định:** `isDrawerOpen = false`. Desktop (`lg+`) hiển thị dạng side card `336px` không có backdrop (để kéo-thả trực tiếp lên giấy A4); Mobile/Tablet (`< lg`) hiển thị dạng bottom sheet.
- **Tinh gọn còn 2 tab duy nhất (`CanvasDrawerTab = 'VARIABLES' | 'STYLE'`):**
  - Tab 1: **`Tiêu chí`** (khi `criteriaMode = true`, kèm badge đếm số chưa gắn nếu `> 0`) hoặc **`Biến tự động`** (khi `criteriaMode = false`).
  - Tab 2: **`Tùy chỉnh`** (chỉnh lề trên/dưới, định dạng chữ/căn lề, ẩn/hiện nhãn trường con của tiêu chí đã gắn, di chuyển/nhân bản/xóa mục).
  - **Loại bỏ** tab `Khối` dư thừa và **loại bỏ** footer lặp `Phôi mẫu` / `Mẫu chuẩn` ở đáy drawer (đã gom lên menu `Mẫu có sẵn ▾` ở thanh trên).
- **3 cách gắn tiêu chí trong tab `Tiêu chí` (`criteriaMode = true`):**
  1. **Tự động tạo mục cho tất cả tiêu chí chưa gắn:** Khi `unassignedCriteria.length > 0`, hiển thị thẻ CTA nổi bật ở đầu tab:
     - Nút **`+ Tự động tạo mục cho N tiêu chí chưa gắn`**
     - Hành vi: gọi `insertAchievementBlocksForCriteria(unassignedCriteria)` — tạo mỗi tiêu chí 1 mục `ACHIEVEMENT_CUSTOM` có `content = "${criterion.name}: {{criterion:${criterion.code}}}"`, chèn nối tiếp ngay sau mục thành tích cuối cùng trên đơn (hoặc trước `PROGRAM_CHOICE` / `COMMITMENT` / `LOCATION_DATE` / `SIGNATURE` nếu đơn chưa có mục thành tích nào, hoặc cuối đơn làm fallback), chọn mục đầu tiên mới tạo, cuộn tới đó và báo toast thành công.
  2. **Click 1 chạm trên từng tiêu chí:**
     - Xác định xem `activeBlock` hiện tại có thuộc `CRITERION_ASSIGNABLE_BLOCK_TYPES` hay không (`canAssignToActiveBlock`).
     - Với tiêu chí **chưa gắn**:
       - Nếu `canAssignToActiveBlock`: hiện nút **`+ Gắn vào mục này`** → gắn trực tiếp vào `activeBlock.id`.
       - Nếu không chọn mục nhận tiêu chí: hiện nút **`+ Tạo dòng mới`** → tạo 1 mục `ACHIEVEMENT_CUSTOM` cho riêng tiêu chí đó (dùng chung logic tìm vị trí chèn sau vùng thành tích) và cuộn tới mục mới.
     - Với tiêu chí **đã gắn**: hiện huy hiệu xanh **`Đã gắn`** + nút **`Đi tới`** (tìm mục đầu tiên đang chứa mã tiêu chí đó, chọn và cuộn mượt tới nó).
     - Nếu đang chọn 1 mục nhận tiêu chí, hiển thị 1 dòng gợi ý nhỏ ở đầu danh sách: *"Đang chọn: **[Tên mục]** — bấm `+ Gắn vào mục này` hoặc kéo thả."*
  3. **Kéo-thả trực tiếp & Nút `+ Chọn tiêu chí` trên giấy A4:**
     - Giữ nguyên kéo-thả (`draggable` + `onDragStart` / `onDrop`) với vùng thả highlight màu xanh lá.
     - Trong `AssignedChips` ([canvas-block-shell.tsx](file:///D:/HOC/NAM4/KHOA-LUAN/Talented-Engineer-Management/frontend/src/features/scoring/components/scoring-criteria/canvas/ui/canvas-block-shell.tsx)): khi `isDraft && codes.length === 0`, thay span chữ chết `[kéo thả tiêu chí vào đây]` thành nút pill bấm được **`+ Chọn tiêu chí`** (`onSelectAndOpenCriteria(blockId)`) — chọn mục đó và mở thẳng tab `Tiêu chí`. Khi `!isDraft`, ẩn placeholder này để bản chỉ xem sạch đẹp.
- **Chế độ Thư viện mẫu (`criteriaMode = false`):**
  - Giữ đầy đủ nhóm lọc (`Tất cả`, `Sinh viên`, `Thành tích`, `Đợt & Ngày`) và click để chèn `{{tên_biến}}`, cập nhật màu sắc theo semantic tokens hỗ trợ Dark Mode.

### 3.5. Kết nối Banner Cảnh Báo Đồng Bộ (`FormTemplateSyncBanner`)
- Mở rộng nhẹ props của `FormTemplateSyncBanner` ([form-template-sync-banner.tsx](file:///D:/HOC/NAM4/KHOA-LUAN/Talented-Engineer-Management/frontend/src/features/scoring/components/scoring-criteria/ui/form-template-sync-banner.tsx)):
  - Thêm prop tùy chọn `actionLabel?: string` (mặc định `'Cập nhật mẫu đơn'` để giữ nguyên 100% hành vi của các màn hình ngoài trình thiết kế).
- Thêm prop tùy chọn `actionRequest?: CanvasActionRequest | null` cho `ApplicationFormCanvas`:
  ```ts
  export interface CanvasActionRequest {
    kind: 'OPEN_CRITERIA' | 'FOCUS_ORPHAN';
    seq: number;
  }
  ```
  - `'OPEN_CRITERIA'`: tắt xem trước mẫu (`setIsPreviewWithSample(false)`), chuyển tab `VARIABLES`, mở drawer.
  - `'FOCUS_ORPHAN'`: tắt xem trước mẫu, tìm mục đầu tiên chứa mã tiêu chí mồ côi (không có trong `criteriaByCode`), chọn & cuộn tới mục đó, đồng thời mở tab `VARIABLES`.
- Nối `actionRequest` tại cả **3 màn hình** có `FormTemplateSyncBanner` phía trên `ApplicationFormCanvas`:
  1. `WizardFormStep` ([wizard-form-step.tsx](file:///D:/HOC/NAM4/KHOA-LUAN/Talented-Engineer-Management/frontend/src/features/scoring/components/scoring-criteria/setup/wizard/wizard-form-step.tsx))
  2. `RuleSetTemplateDesignerView` ([rule-set-template-designer-view.tsx](file:///D:/HOC/NAM4/KHOA-LUAN/Talented-Engineer-Management/frontend/src/features/scoring/components/scoring-criteria/rule-set-template-designer-view.tsx))
  3. `CriteriaTemplateForm` ([criteria-template-form.tsx](file:///D:/HOC/NAM4/KHOA-LUAN/Talented-Engineer-Management/frontend/src/features/template-library/components/criteria-template-form.tsx))
  - Nút hành động trên banner hiển thị **`Kiểm tra vị trí lỗi →`** (khi `status.orphanedCodes.length > 0`) hoặc **`Gắn tiêu chí ngay →`** (khi còn tiêu chí chưa gắn).

### 3.6. Di động & Dark Mode
- **Di động (`< md`):**
  - Thanh nổi trên cùng gọn 1 hàng: `[Sửa | Xem mẫu]` · nút menu **`Mẫu ▾`** (hoặc gộp gọn) · `👁️` · `Lưu`.
  - Cụm nút nổi góc dưới phải (`fixed right-4 bottom-28 z-30 md:hidden`) gồm 2 hành động gọn: nút **`+ Chèn mục`** (mở picker chèn sau mục đang chọn hoặc cuối đơn) và nút **`Tiêu chí (N)`** / **`Biến`** (mở bottom sheet drawer).
  - Khi bấm chọn 1 mục trên điện thoại, thanh `CanvasBlockContextBar` cho phép cuộn ngang gọn và có sẵn nút `+ Chèn dưới`.
- **Dark Mode:**
  - Dùng semantic `@theme` tokens (`bg-drive-surface`, `bg-surface-1`, `bg-surface-2`, `border-line`, `text-fg`, `text-fg-muted`, `bg-drive-blue`, `bg-drive-blue-container`, `text-drive-blue-on-container`) cho toàn bộ toolbar, dropdown, popover, drawer, tabs và `FormTemplateSyncBanner`.
  - Tuyệt đối không dùng `dark:bg-blue-600/700` kèm `text-white` (vì `globals.css` map `blue-*` sang xanh nhạt `#a8c7fa` ở `.dark`) và không dùng `border-neutral-800`.
  - Giữ tờ giấy A4 (`bg-white text-slate-900`) luôn trắng để phản ánh đúng trang in thực tế.

---

## 4. Luồng Dữ Liệu & Hợp Đồng Giao Tiếp

### 4.1. `useCanvasBlocks` (tính năng bổ sung)
- `activeBlockId` khởi tạo là `null` (thay vì `DEFAULT_CANVAS_BLOCKS[0]?.id`).
- `insertBlockAt(type: CanvasBlockType, insertIndex: number): string`:
  - Tạo block mới theo `createBlockByType(type)` (tách helper thuần để dùng chung giữa `addNewBlock` và `insertBlockAt`).
  - Clamp `safeIndex = Math.max(0, Math.min(insertIndex, prev.length))`.
  - Chèn bằng `splice(safeIndex, 0, newBlock)`, đặt `activeBlockId = newId`, trả về `newId`.
  - `addNewBlock(type)` gọi lại `insertBlockAt(type, blocks.length)` để giữ tương thích.
- `insertAchievementBlocksForCriteria(criteriaList: AssignableCriterionOption[]): string | null`:
  - Nếu `criteriaList.length === 0`, trả về `null`.
  - Tìm vị trí chèn thông minh `findAchievementInsertIndex(blocks)`:
    1. Nếu đã có ít nhất một mục thuộc `CRITERION_ASSIGNABLE_BLOCK_TYPES`: chèn ngay sau mục cuối cùng trong nhóm đó (`lastAchievementIndex + 1`).
    2. Ngược lại, nếu có mục kết đơn (`PROGRAM_CHOICE`, `COMMITMENT`, `THANKS`, `LOCATION_DATE`, `SIGNATURE`): chèn ngay trước mục đầu tiên trong nhóm đó.
    3. Fallback: chèn ở cuối mảng (`blocks.length`).
  - Tạo danh sách `ACHIEVEMENT_CUSTOM` mới (mỗi block có id duy nhất `blk-${Date.now()}-${idx}`, `content: "${item.name}: {{criterion:${item.code}}}"`, style `12pt`, `marginTop: 2`, `marginBottom: 4`).
  - Chèn toàn bộ vào đúng `insertIndex`, chọn block đầu tiên mới tạo, trả về `firstId`.
- `findBlockIdByCriterionCode(code: string): string | null` (hoặc tính trong `useCriterionAssign`): tìm `blockId` đầu tiên đang gắn `code.toUpperCase()`.

### 4.2. `BlockRenderCtx` mở rộng tối thiểu
- Không phá vỡ interface hiện có: `AssignedChips` nhận thêm callback tùy chọn `onOpenCriteriaPicker?: (blockId: string) => void` được truyền từ `ApplicationFormCanvas` khi tạo `renderAssignedChips`.
- `CanvasPaper` nhận thêm các prop tùy chọn để giữ tương thích hoàn toàn với các nơi dùng chỉ-xem (như `CanvasFullscreenPreviewModal`, `TemplatePreviewLightbox`):
  - `onInsertBlockAt?: (type: CanvasBlockType, insertIndex: number) => void`
  - `onClearSelection?: () => void`

---

## 5. Kiến Trúc File & Ngân Sách Dòng Code (`< 500` dòng/file)

| Tệp | Hành động | Trách nhiệm duy nhất | Dự kiến dòng |
|---|---|---|---|
| `canvas/lib/canvas-block-catalog.ts` | **Tạo mới** | Nguồn chuẩn từ ngữ tiếng Việt, mô tả/ví dụ 7 mục chèn, nhãn ngắn cho cả 26 `CanvasBlockType`, helper `findAchievementInsertIndex` | ~150 |
| `canvas/ui/canvas-inline-inserter.tsx` | **Tạo mới** | `CanvasInlineInsertLine` (zero-shift overlay), `CanvasEndInsertButton`, `CanvasBlockPickerPopover` (`AnchoredFloatingPortal`, 2 nhóm 7 mục) | ~230 |
| `canvas/lib/canvas-types.ts` | Chỉnh sửa | Thêm `CanvasDrawerTab = 'VARIABLES' \| 'STYLE'` và `CanvasActionRequest`; giữ `CanvasSidebarTab` tương thích | ~45 |
| `canvas/hooks/use-canvas-blocks.ts` | Chỉnh sửa | Thêm `insertBlockAt`, `insertAchievementBlocksForCriteria`, đổi `activeBlockId` mặc định về `null`, sửa chữ `"khối"` → `"mục"` | ~395 |
| `canvas/hooks/use-canvas-tools.ts` | Chỉnh sửa | Đổi state tab mặc định sang `'VARIABLES'` (`CanvasDrawerTab`), sửa thông báo `"khối"` → `"mục"` | ~160 |
| `canvas/ui/canvas-floating-island.tsx` | Chỉnh sửa | Thanh 1 hàng không rớt nút `Lưu`, nút `Tiêu chí (x/y)` có trạng thái cảnh báo/đủ, menu `Mẫu có sẵn ▾` qua `AnchoredFloatingPortal` | ~260 |
| `canvas/ui/canvas-block-context-bar.tsx` | Chỉnh sửa | Nhãn loại mục thân thiện thay `#N`, thêm nút `+ Chèn dưới` mở `CanvasBlockPickerPopover`, sửa tooltip sang `"mục"` | ~255 |
| `canvas/ui/canvas-block-shell.tsx` | Chỉnh sửa | Badge kéo-thả hiện tên mục thay `#N`, slot chèn zero-shift ở mép dưới, đổi `[kéo thả...]` thành nút `+ Chọn tiêu chí` | ~185 |
| `canvas/ui/canvas-paper.tsx` | Chỉnh sửa | Nối đường chèn đầu trang / sau từng mục / cuối đơn / empty state; bấm vùng nền xám bỏ chọn; giữ nguyên phân trang A4 | ~460 |
| `canvas/ui/canvas-inspector-drawer.tsx` | Chỉnh sửa | Giảm còn 2 tab (`Tiêu chí`/`Biến tự động` + `Tùy chỉnh`), xóa footer lặp `Phôi mẫu`/`Mẫu chuẩn`, thêm badge đếm chưa gắn | ~195 |
| `canvas/ui/canvas-variables-tab.tsx` | Chỉnh sửa | Nút tự động tạo mục cho N tiêu chí chưa gắn, click 1 chạm `+ Gắn vào mục này` / `+ Tạo dòng mới`, nút `Đi tới`, giữ kéo-thả + Dark Mode | ~280 |
| `canvas/ui/canvas-style-tab.tsx` | Chỉnh sửa | Sửa toàn bộ `"khối"` → `"mục"`, cập nhật semantic tokens Dark Mode | ~330 |
| `application-form-canvas.tsx` | Chỉnh sửa | Điều phối `insertBlockAt`, `insertAchievementBlocksForCriteria`, `actionRequest`, phím `Esc` hủy chọn, cụm nút nổi mobile | ~425 |
| `ui/form-template-sync-banner.tsx` | Chỉnh sửa | Thêm prop `actionLabel?: string` và hoàn thiện màu Dark Mode cho banner vàng/đỏ | ~130 |
| `setup/wizard/wizard-form-step.tsx` | Chỉnh sửa | Nối `actionRequest` từ `FormTemplateSyncBanner` sang `ApplicationFormCanvas` | ~245 |
| `rule-set-template-designer-view.tsx` | Chỉnh sửa | Nối `actionRequest` từ `FormTemplateSyncBanner` và truyền `onOpenImportTemplate` vào `host` | ~180 |
| `template-library/components/criteria-template-form.tsx` | Chỉnh sửa | Nối `actionRequest` từ `FormTemplateSyncBanner` trong overlay thiết kế mẫu đơn | ~395 |

> Mọi tệp đều nằm gọn dưới ngưỡng 500 dòng và tuân thủ `curly: ['error', 'all']` của `frontend/eslint.config.mjs`.

---

## 6. Xử Lý Tình Huống Biên & Rủi Ro

1. **Rê chuột làm nhảy số trang A4:** Giải quyết triệt để bằng cách đặt `CanvasInlineInsertLine` hoàn toàn bằng `position: absolute` bên trong `CanvasBlockShell` (không đổi chiều cao box `[data-block-id]` được `ResizeObserver` đo).
2. **Popover bị cắt mép hoặc bị thu nhỏ khi A4 co tỷ lệ trên màn hình hẹp:** Sử dụng `AnchoredFloatingPortal` (portal thẳng vào `document.body`, tính tọa độ qua `getBoundingClientRect()` đã tính sẵn transform, tự lật lên/xuống).
3. **Kéo-thả sắp xếp mục vs Kéo-thả tiêu chí:** Giữ nguyên cơ chế phân tách `draggedCriterionCode` vs `draggedIndex` của `useCriterionAssign` và `useCanvasBlocks`; chặn `stopPropagation()` trên nút `+ Chèn mục` và `+ Chọn tiêu chí` để không kích hoạt sự kiện không mong muốn.
4. **Hành vi `contentEditable` khi bấm định dạng `B/I/U`:** Giữ nguyên `onMouseDown={(e) => { e.preventDefault(); ... }}` trên `CanvasBlockContextBar` và `CanvasStyleTab` để bảo toàn vùng bôi đen chữ.
5. **Tiêu chí mồ côi (`orphanedCodes`) trong mẫu đơn cũ:** Chip đỏ `Đã xóa: CODE` vẫn giữ nút `×` gỡ trực tiếp; bấm `Kiểm tra vị trí lỗi →` trên banner đỏ sẽ tự chọn và cuộn đúng tới mục chứa chip đỏ đó.
6. **Xóa mục cuối cùng:** Chặn xóa khi `blocks.length <= 1` với thông báo thân thiện (`Tờ đơn cần giữ lại ít nhất một mục nội dung.`).
7. **Không có `onOpenImportTemplate` (như ở `TemplateBuilderView`):** Menu `Mẫu có sẵn ▾` tự động chỉ hiển thị mục `Đặt lại mẫu chuẩn Phụ lục 1` (không hiện nút chết).

---

## 7. Kế Hoạch Kiểm Tra Thủ Công Sau Triển Khai

*(Tuân thủ `.agents/PROJECT_MAP.md`: không tự chạy lệnh test/lint/build tự động trừ khi người dùng yêu cầu; ưu tiên kiểm tra đối chiếu mã nguồn & quy trình thao tác trực quan.)*

1. **Bước 3 Tạo bộ tiêu chí (`WizardFormStep`):**
   - Mới mở trang: thanh trên đúng 1 hàng (`Lưu` không rớt dòng), không hiện thanh định dạng đen, không hiện drawer, tờ A4 rộng chuẩn không bị thanh zoom di động chen ngang.
   - Rê chuột vào bất kỳ mục nào trên tờ A4: đường xanh `+ Chèn mục vào vị trí này` hiện mượt mà, số trang không nhấp nháy; chọn 1 trong 7 mục → chèn đúng vị trí, tự chọn & focus nhập chữ.
   - Bấm `Gắn tiêu chí ngay →` trên banner vàng → mở thẳng bảng `Tiêu chí`; thử cả 3 cách: `+ Tự động tạo mục cho N tiêu chí chưa gắn`, `+ Gắn vào mục này` (khi chọn dòng thành tích), `+ Tạo dòng mới`, và bấm `+ Chọn tiêu chí` trực tiếp trên tờ giấy.
   - Mở `Mẫu có sẵn ▾` → kiểm tra `Chọn từ Thư viện mẫu` và `Đặt lại mẫu chuẩn Phụ lục 1`.
2. **Chi tiết bộ tiêu chí & Trình thiết kế (`RuleSetTemplateDesignerView`):** Kiểm tra cả chế độ nháp (`editable = true`) và chế độ đã khóa (`editable = false` — không hiện đường chèn/context bar/drawer).
3. **Thư viện mẫu (`TemplateBuilderView` & `CriteriaTemplateForm`):** Kiểm tra tab `Biến tự động` hoạt động bình thường khi `criteriaMode = false` và banner đồng bộ hoạt động trong `CriteriaTemplateForm`.
4. **Xem dữ liệu mẫu, Toàn màn hình, Dark Mode & Di động (`< 768px`):** Kiểm tra ẩn đường chèn khi xem dữ liệu mẫu/in, độ tương phản Dark Mode ở tất cả nút/popover/drawer, và thao tác `+ Chèn dưới` / nút nổi trên mobile.
