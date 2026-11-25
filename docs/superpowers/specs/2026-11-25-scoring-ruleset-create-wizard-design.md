# Thiết kế tính năng: Wizard Tạo Bộ Tiêu Chí 3 Bước (Concept 7 — Silent Canvas + Floating Dock)

- **Ngày thiết kế:** 2026-11-25
- **Phạm vi:** Frontend (`frontend/src/features/scoring/`) & mở rộng nhỏ Backend (`backend/src/scoring/`)
- **Quy tắc ràng buộc:** Mọi file mã nguồn (`.ts`, `.tsx`) không vượt quá 500 dòng; tuân thủ Material 3 / Google Workspace trong `frontend/DESIGN.md`, `frontend/AGENTS.md` và giữ nguyên mọi thay đổi chưa commit sẵn có trên nhánh.

---

## 1. Tổng quan & Mục tiêu

### 1.1 Bối cảnh & Vấn đề hiện tại
Hiện tại, khi người dùng mở `/dashboard/scoring?action=create`, màn hình chỉ cho nhập thông tin chung rồi gọi `POST /scoring/rule-sets` để tạo ra một bộ tiêu chí nháp rỗng (`v1 DRAFT`, chưa có tiêu chí, chưa có mẫu đơn). Sau đó người dùng buộc phải rời sang màn hình quản lý chi tiết để tự tìm nút thêm tiêu chí, mở màn hình thiết kế mẫu đơn rồi mới công bố — trải nghiệm bị đứt đoạn và dễ bỏ quên bước hoàn thiện trước khi sử dụng cho đợt xét tuyển.

Đồng thời, màn hình chỉnh sửa thông tin bộ tiêu chí hiện đang khóa trường **Khóa áp dụng (`entryCohortCode`)** dù khóa áp dụng giờ đây không còn giới hạn đợt xét tuyển có được dùng bộ tiêu chí hay không.

### 1.2 Mục tiêu thiết kế
1. **Quy trình tạo bộ tiêu chí 3 bước liền mạch:** `1. Thông tin chung` → `2. Tiêu chí đánh giá` → `3. Thiết kế mẫu đơn` → bước cuối kích hoạt thành bộ tiêu chí **Đang hoạt động (`PUBLISHED`)** sẵn sàng gắn cho đợt xét tuyển.
2. **Giao diện Concept 7 (Silent Canvas + Floating Dock):** Giữ phần đỉnh trang tối giản tuyệt đối trên nền `DriveSheetMain`; toàn bộ thanh chuyển bước, nút `Lưu nháp` và nút hành động chính nổi gọn trong một Floating Dock ở đáy trang.
3. **Lưu nháp chủ động & Tự động lưu khi rời đi đột ngột:**
   - Khi đang ở Bước 1 và chưa đủ thông tin bắt buộc để tạo bản ghi trên hệ thống: tự động lưu tạm vào `localStorage` theo tài khoản kết hợp `useWorkspaceFormDraft` (`formKey: 'scoring-ruleset-create'`).
   - Ngay khi đủ thông tin hoặc chuyển sang Bước 2–3 (hoặc rời trang đột ngột với đủ trường bắt buộc): đẩy lên hệ thống thành bản nháp `v1 DRAFT` (xuất hiện trong tab **Bản nháp**) để bảo toàn công sức kể cả khi đóng tab hoặc đổi thiết bị.
4. **Mở lại bản nháp tạo dở (`v1 DRAFT`) từ tab "Bản nháp":** Bất kỳ bộ tiêu chí nào đang ở `v1 DRAFT` (phiên bản đầu tiên, chưa công bố) khi mở lại sẽ đi thẳng vào Wizard 3 bước đúng bước đang làm dở; các phiên bản nháp clone (`v1.1`, `v2`...) của bộ tiêu chí đã công bố vẫn mở màn hình quản lý chi tiết `EvaluationCriteriaManageView` như cũ.
5. **Mở cập nhật Khóa áp dụng & Loại đánh giá khi còn nháp:** Cho phép cập nhật `entryCohortCode` qua `PUT /scoring/rule-sets/:id` (ở cả Bước 1 Wizard và chế độ chỉnh sửa trong trang chi tiết), đồng thời cho phép đổi `templateKind` khi bộ tiêu chí mới chỉ có duy nhất phiên bản `v1 DRAFT` chưa công bố.

---

## 2. Giao diện & Trải nghiệm Concept 7 (Silent Canvas + Floating Dock)

### 2.1 Khung trang & Thanh đỉnh tối giản (Silent Top Bar)
Bao bọc trong `DriveSheetMain` để dùng thanh cuộn bo góc đồng bộ với các trang tạo mới khác:
- **Bên trái:** `BackButton` + nhãn `Tiêu chí đánh giá`. Khi người dùng bấm quay lại danh sách: tự động flush mọi thay đổi đang chờ lưu (nếu có) rồi quay về `/dashboard/scoring` mà **giữ nguyên bản nháp** (không xóa).
- **Bên phải:**
  - Chấm trạng thái lưu tự động: hiển thị trạng thái thực (`Đang lưu...`, `Đã lưu lúc HH:mm`, `Đã lưu tạm trên trình duyệt`, hoặc `Chưa lưu — thử lại` nếu mất kết nối tạm thời).
  - Nút phụ `Xóa nháp` (chỉ hiện khi có nháp cục bộ chưa rỗng hoặc đã tạo `ruleSetId` trên server).

### 2.2 Nội dung theo từng bước
Khu vực nội dung căn giữa theo độ rộng tối ưu cho từng bước và chừa khoảng đệm đáy (`pb-28`) để Floating Dock không che phần cuối biểu mẫu hoặc tờ đơn A4:

1. **Bước 1 — Thông tin chung (`max-w-[860px]`):**
   - Tái sử dụng trọn vẹn `RuleSetSetupFields` (tiêu đề gạch chân Google Docs + gợi ý tên tự động theo loại, ngành, khóa + 4 dải F-pattern: Đơn vị & khóa áp dụng, Loại đánh giá, Phạm vi công bố, Mô tả).
   - Cho phép chỉnh sửa tự do **Khóa áp dụng** (không khóa khi đã có `ruleSetId`) và **Loại đánh giá** (khi đang ở `v1 DRAFT`).
   - Hỗ trợ đầy đủ luồng đi vào kèm tham số sao chép (`sourceRuleSetId`, `systemTemplateId`, `libraryTemplateId`) hoặc tham số điền sẵn (`templateKind`, `cohort`, `facultyCode`, `majorCode`, `name`, `description`). Khi đi từ nguồn sao chép, hiển thị banner thông tin ở đầu Bước 1; ngay khi tạo `v1 DRAFT`, toàn bộ tiêu chí và mẫu đơn sao chép đã sẵn sàng ở Bước 2 & 3.

2. **Bước 2 — Tiêu chí đánh giá (`max-w-[1040px]`):**
   - Phần đầu gọn gồm tiêu đề `Tiêu chí đánh giá`, tóm tắt `n tiêu chí · Tổng điểm tối đa X điểm`, và 3 nút thao tác:
     - `Chuẩn tiếng Anh` → mở `EnglishBenchmarkModal`.
     - `Dùng lại` → mở `ScoringCriteriaReuseView` ngay trong mạch Wizard (sau khi sao chép quay về Bước 2 và làm mới danh sách tiêu chí).
     - `+ Thêm tiêu chí` → mở `ScoringCriterionForm` ngay trong mạch Wizard (lưu xong quay về Bước 2).
   - **Quy tắc hiển thị Floating Dock:** Khi đang mở sub-view toàn màn (`ScoringCriterionForm` hoặc `ScoringCriteriaReuseView`), tự động ẩn Floating Dock để tránh chồng chéo nút lưu của form con.
   - Bảng danh sách tái sử dụng `ScoringCriteriaTable` hỗ trợ xem chi tiết (`ScoringCriterionDetailDrawer`), chỉnh sửa, xem trước ví dụ tính điểm (`ScoringCriterionScoreExampleDialog`), và xóa tiêu chí (`ConfirmationModal`).

3. **Bước 3 — Thiết kế mẫu đơn (`max-w-[1360px]`):**
   - Phần đầu gồm tiêu đề `Mẫu đơn đi kèm`, mô tả ngắn và nút `Lấy phôi từ Thư viện mẫu` (`TemplateFormImportModal`).
   - **Dải thông báo theo ngữ cảnh:**
     - Với `PROMOTION` (Xét lên lớp) và `COMPLETION` (Hoàn thành chương trình): hiển thị banner xanh dịu nêu rõ *"Mẫu đơn là tùy chọn cho loại đánh giá này — bạn có thể bỏ qua hoặc bấm Hoàn tất & Kích hoạt ngay"* kèm nút tắt `Kích hoạt ngay`.
     - Hiển thị `FormTemplateSyncBanner` dựa trên `computeFormTemplateSyncStatus`:
       - Nếu còn tiêu chí chưa gắn lên đơn (`warning`): chỉ nhắc nhẹ để người dùng tự quyết định, **không chặn kích hoạt**.
       - Nếu trên mẫu đơn còn mã `{{criterion:CODE}}` của tiêu chí đã xóa (`error` / `orphanedCodes`): **chặn kích hoạt** và hiển thị danh sách mã cần gỡ.
   - Nhúng trực tiếp `ApplicationFormCanvas` (`editable: true`), đồng bộ danh sách tiêu chí hiện có để kéo-thả gán vào các khối trên tờ đơn A4.

### 2.3 Floating Dock ở đáy trang (`WizardFloatingDock`)
- Định vị `sticky bottom-4 z-30` căn giữa trong `DriveSheetMain`, bo `rounded-full` trên desktop/tablet (`sm+`) và xếp gọn 2 dòng bo `rounded-2xl` trên mobile (`< sm`) để hiển thị vừa vặn ở độ rộng 390px.
- Nền bán trong suốt `bg-white/95 backdrop-blur-md dark:bg-neutral-900/95` với viền mảnh và bóng đổ nhẹ.
- Ba cụm trên Dock:
  1. **Cụm chuyển bước:** `1. Thông tin` · `2. Tiêu chí (n)` · `3. Mẫu đơn`. Khi chưa tạo `ruleSetId`, Bước 2 & 3 ở trạng thái chỉ bật nếu Bước 1 đã hợp lệ (bấm vào sẽ tạo `v1 DRAFT` trước rồi chuyển bước); khi đã có `ruleSetId`, cho phép chuyển tự do giữa cả 3 bước và tự động flush thay đổi trước khi đổi bước.
  2. **Nút `Lưu nháp`:** Luôn hiển thị để người dùng chủ động lưu bất kỳ lúc nào và nhận thông báo xác nhận.
  3. **Nút chính (`variant="drive-primary"`):**
     - Bước 1: `Tiếp tục →` (vô hiệu hóa khi chưa đủ Tên, Khoa, Ngành, Khóa hợp lệ `>= 1`).
     - Bước 2: `Tiếp tục →` (cho sang Bước 3 ngay cả khi `n = 0` để xem trước hoặc lấy phôi đơn, nhưng nút kích hoạt ở Bước 3 sẽ giải thích cần `>= 1` tiêu chí).
     - Bước 3: `Hoàn tất & Kích hoạt` (vô hiệu hóa khi `criteria.length === 0` hoặc `formSync.orphanedCodes.length > 0`, hiển thị tooltip/nhắc lý do ngay cạnh hoặc khi hover).

---

## 3. Cơ chế Lưu nháp, Tự động lưu & Phục hồi

### 3.1 Giai đoạn A — Chưa tạo bản ghi trên Server (đang ở Bước 1 mới)
- **Lưu tạm tức thì trên trình duyệt:**
  - Dùng `localStorage` khóa `kstn_scoring_wizard_step1:<userId>` (gắn `sourceSignature` theo nguồn sao chép nếu có để không lẫn ngữ cảnh) kết hợp `useWorkspaceFormDraft` (`formKey: 'scoring-ruleset-create'`), debounce `300ms`.
  - Khi mở vào đường dẫn sao chép (`sourceRuleSetId` / `systemTemplateId` / `libraryTemplateId`), ưu tiên nạp thông tin từ nguồn sao chép, không để nháp rỗng cũ ghi đè.
- **Khi bấm `Lưu nháp` ở Bước 1:**
  - Đủ 4 trường bắt buộc (`name.trim()`, Khoa, Ngành, `applicableCohort >= 1`): gọi `POST /scoring/rule-sets` tạo `v1 DRAFT`, xóa nháp Bước 1 trong `localStorage` + `useWorkspaceFormDraft`, gắn `ruleSetId` & `versionId` lên URL (`history.replaceState` / `router.replace`) để F5 vẫn mở lại chính xác bản nháp vừa tạo, hiện toast *"Đã lưu bộ tiêu chí vào mục Bản nháp."*
  - Chưa đủ 4 trường bắt buộc: ghi ngay vào `localStorage` và hiện thông báo *"Đã lưu tạm trên trình duyệt. Hãy nhập đủ Tên, Khoa, Ngành, Khóa để lưu lên hệ thống."*
- **Khi rời trang / đóng tab đột ngột (`pagehide` và `visibilitychange` → `hidden`):**
  1. Luôn ghi đồng bộ state Bước 1 hiện tại vào `localStorage` (không debounce).
  2. Nếu đã đủ 4 trường bắt buộc, đang có dữ liệu người dùng nhập hoặc nguồn sao chép, và chưa từng tạo trên server (kiểm tra bằng ref chống trùng lặp `keepaliveCreateSentRef`):
     - Do hệ thống xác thực dùng cookie `HttpOnly` cùng origin `/api`, gọi `fetch('/api/scoring/rule-sets', { method: 'POST', credentials: 'include', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })`.
     - Xóa khóa nháp cục bộ sau khi phát đi và lưu dấu vết gần nhất (tên + khóa) để tránh gửi lặp hai lần nếu `visibilitychange` và `pagehide` cùng kích hoạt.

### 3.2 Giai đoạn B — Đã có `ruleSetId` & `versionId` của `v1 DRAFT` trên Server
- **Bước 1 (khi quay lại sửa thông tin chung):**
  - So sánh payload hiện tại với snapshot đã lưu gần nhất trên server (`lastSavedMetaJson`).
  - Tự động lưu sau `800ms` ngừng gõ (`PUT /scoring/rule-sets/:id`) nếu hợp lệ; tự flush ngay khi chuyển sang Bước 2/3, bấm `Lưu nháp`, bấm quay lại, hoặc sự kiện `pagehide` (dùng `fetch(..., { method: 'PUT', credentials: 'include', keepalive: true })`).
- **Bước 2 (Tiêu chí đánh giá):**
  - Toàn bộ thao tác `saveCriterion`, `deleteCriterion`, `copyCriteria` ghi trực tiếp lên `versionId` của `v1 DRAFT` và cập nhật cache React Query (`scoringQueryKeys.criteria(versionId)`, `scoringQueryKeys.versions(ruleSetId)`).
- **Bước 3 (Mẫu đơn đi kèm):**
  - Nhận thay đổi trực tiếp từ `ApplicationFormCanvas.onBlocksChange`. Làm sạch nhãn ẩn không còn khớp bằng `pruneStaleHiddenFieldLabels`.
  - Khi thay đổi so với lần lưu gần nhất (`lastSavedFormJson`), tự động lưu sau `1200ms` qua `PUT /scoring/versions/:versionId/form-template` và cập nhật `lastSavedFormJson`.
  - Khi bấm `Lưu nháp`, chuyển bước, bấm quay lại, hoặc bấm `Hoàn tất & Kích hoạt`: flush promise lưu mẫu đơn (nếu đang pending) trước khi thực hiện bước tiếp theo.
  - Khi gặp `pagehide`:
    - Nếu JSON payload `<= 60_000` bytes: gọi `fetch('/api/scoring/versions/${versionId}/form-template', { method: 'PUT', credentials: 'include', keepalive: true, ... })`.
    - Song song (hoặc khi payload vượt ngưỡng 60KB của `keepalive`): lưu bản chụp dự phòng vào `localStorage` khóa `kstn_scoring_wizard_form_backup:<userId>:<versionId>` kèm `baseUpdatedAt`. Khi lưu thành công lên server thì xóa backup này; nếu lần sau mở lại thấy backup tồn tại với nội dung mới hơn trên server thì tự khôi phục lên canvas và bật trạng thái cần đồng bộ để lưu lên server.
- **Ghi nhớ bước đang dừng:** Lưu `kstn_scoring_wizard_step:<userId>:<ruleSetId>` (`'1' | '2' | '3'`) mỗi khi người dùng đổi bước để khi mở lại đúng tài khoản & trình duyệt sẽ khôi phục chính xác bước đang làm.

### 3.3 Quy trình Kích hoạt ở Bước 3 (`Hoàn tất & Kích hoạt`)
1. **Kiểm tra điều kiện cứng:** Phải có ít nhất `1` tiêu chí; `formSync.orphanedCodes.length === 0`.
2. **Flush thay đổi chờ:** Nếu thông tin Bước 1 hoặc mẫu đơn Bước 3 còn thay đổi chưa đồng bộ, chờ `updateRuleSet` / `updateVersionFormTemplate` hoàn tất.
3. **Cảnh báo nhẹ tiêu chí chưa gắn đơn:** Nếu `templateKind === 'ADMISSION'` và `formSync.unassignedCriteria.length > 0`, hiển thị `ConfirmationModal` liệt kê tên các tiêu chí chưa gắn lên đơn, cho phép người dùng chọn *"Vẫn kích hoạt"* hoặc *"Quay lại gắn thêm"*. (Với `PROMOTION`/`COMPLETION` không bắt buộc gắn lên đơn nên bỏ qua bước hỏi này nếu không có lỗi `orphanedCodes`).
4. **Công bố phiên bản (`publishVersion`):**
   - Gọi `queryClient.fetchQuery(versionsQueryOptions(ruleSetId))` để lấy `updatedAt` mới nhất của `v1 DRAFT` (tránh xung đột lạc quan `409 Conflict` do vừa tự lưu mẫu đơn hoặc tiêu chí ở bước trước).
   - Gọi `publishVersion(latestDraftVersion)`.
5. **Hoàn tất:** Xóa các khóa tạm trong `localStorage` (`step`, `form_backup`, `step1`), invalidate `scoringQueryKeys.all`, hiện thông báo *"Đã kích hoạt bộ tiêu chí và chuyển sang trạng thái Đang hoạt động."* và điều hướng sang màn hình quản lý chi tiết bộ tiêu chí (`mode: 'manage'`).

### 3.4 Quy trình Xóa nháp (`Xóa nháp`)
- Nếu chưa có `ruleSetId`: xóa bản nháp trong `localStorage` + `useWorkspaceFormDraft`, thông báo và đưa về màn hình danh sách (hoặc đặt lại form trống).
- Nếu đã có `ruleSetId` (`v1 DRAFT`): mở `ConfirmationModal` (`variant="danger"`) xác nhận *"Xóa vĩnh viễn bản nháp bộ tiêu chí này?"*. Khi xác nhận, gọi `deleteRuleSet(ruleSetId)`, dọn khóa tạm `localStorage`, invalidate `scoringQueryKeys.ruleSetsRoot()`, thông báo đã xóa và quay về `/dashboard/scoring`.

---

## 4. Định tuyến URL & Mở lại Bản nháp tạo dở

### 4.1 Hợp đồng URL Query Parameters (`/dashboard/scoring`)
- `?action=create`: Mở trình tạo Wizard (khởi tạo từ Bước 1, khôi phục nháp trình duyệt nếu có).
- `?action=create&ruleSetId=<id>&versionId=<vId>&step=<1|2|3>`: Mở lại bản nháp `v1 DRAFT` đang tạo dở (hỗ trợ F5 giữ nguyên vị trí).
- Khi đã tạo xong `ruleSetId` từ Bước 1, URL tự cập nhật bằng `router.replace` để tránh mất ngữ cảnh khi tải lại trang.

### 4.2 Phân luồng khi bấm vào Bộ tiêu chí trong danh sách (`ScoringCriteriaManagerList` & `ScoringCriteriaView`)
1. Khi bấm vào một bộ tiêu chí trong danh sách (bao gồm tab **Tất cả** và tab **Bản nháp**):
   - **Mở lại Wizard 3 bước** nếu thỏa tất cả điều kiện: `ruleSet.isManageable !== false` **và** `ruleSet.latestVersion?.versionNumber === 1` **và** `ruleSet.latestVersion?.status === 'DRAFT'`.
   - **Mở trang chi tiết `EvaluationCriteriaManageView`** trong các trường hợp còn lại (đã `PUBLISHED`, bản nháp clone `v1.1` / `v2`..., bản dừng hoạt động, hoặc chỉ có quyền xem).
2. Khi truy cập trực tiếp link `?action=manage&ruleSetId=<id>`:
   - Sau khi `EvaluationCriteriaManageView` tải xong `ruleSet` và `versions`, nếu `!isSystemTemplate && isManageable && versions.length === 1 && versions[0].versionNumber === 1 && versions[0].status === 'DRAFT'`, tự động chuyển hướng sang chế độ Wizard tạo 3 bước.
3. **Thứ tự xác định bước ban đầu khi mở lại `v1 DRAFT`:**
   - Ưu tiên 1: `step` hợp lệ trên URL (`1`, `2`, `3`).
   - Ưu tiên 2: Bước lưu trong `kstn_scoring_wizard_step:<userId>:<ruleSetId>`.
   - Ưu tiên 3 (mở trên máy khác hoặc chưa từng lưu bước): nếu chưa có tiêu chí (`criteria.length === 0`) → **Bước 2**; nếu đã có tiêu chí → **Bước 3**.

---

## 5. Thay đổi Backend & Hợp đồng API

### 5.1 Mở cập nhật Khóa áp dụng (`entryCohortCode`)
- **`backend/src/scoring/dto/update-rule-set.dto.ts` (`UpdateRuleSetDto`):**
  - Thêm trường tùy chọn `entryCohortCode?: string` với decorator validation khớp `CreateRuleSetDto`:
    - `@IsOptional()`
    - `@IsString()`
    - `@Matches(/^K\d+$/, { message: 'Khóa áp dụng phải có dạng K theo sau bởi chữ số, ví dụ K18.' })`
    - `@MaxLength(100)`
- **`backend/src/scoring/services/scoring-rule-sets-write.ts` (`RuleSetsWrite.updateRuleSet`):**
  - Nếu `dto.entryCohortCode !== undefined`, gán `updateFields.entryCohortCode = dto.entryCohortCode.trim()`.
  - Index unique `{ ownerMajorHeadId: 1, entryCohortCode: 1, name: 1 }` trên `ScoringRuleSetEntity` và khối catch lỗi `11000` có sẵn sẽ tự động trả về `ConflictException('Bộ tiêu chí cùng tên đã tồn tại trong chương trình.')` nếu đổi khóa gây trùng tên với bộ tiêu chí khác cùng khóa.

### 5.2 Mở cập nhật Loại đánh giá (`templateKind`) khi đang ở `v1 DRAFT`
- **`backend/src/scoring/services/scoring-rule-sets-write.ts` (`RuleSetsWrite.updateRuleSet`):**
  - Hiện tại `updateRuleSet` chặn mọi thay đổi `dto.templateKind` nếu `ruleSet.templateKind` đã có giá trị.
  - Cập nhật quy tắc: khi `dto.templateKind !== undefined && ruleSet.templateKind && ruleSet.templateKind !== dto.templateKind`, truy vấn danh sách phiên bản của `ruleSetId` (`select({ versionNumber: 1, status: 1 })`). Nếu chỉ có duy nhất `1` phiên bản với `versionNumber === 1 && status === 'DRAFT'`, cho phép gán `updateFields.templateKind = dto.templateKind`; ngược lại ném `ConflictException('Không thể đổi loại của bộ tiêu chí đã được phân loại.')`.

### 5.3 Đồng bộ Frontend Types & Form chỉnh sửa chi tiết
- **`frontend/src/features/scoring/types/scoring.types.ts`:** Thêm `entryCohortCode?: string` vào `UpdateRuleSetInput`.
- **`frontend/src/features/scoring/components/scoring-criteria/setup/use-rule-set-form.ts`:** Bổ sung `entryCohortCode: \`K\${applicableCohort.trim()}\`` vào payload `updateRuleSet(...)` ở chế độ `detail`.
- **`frontend/src/features/scoring/components/scoring-criteria/setup/rule-set-setup-fields.tsx`:** Sửa điều kiện `isCohortReadOnly` từ `isDetailMode || isReadOnly` thành `isReadOnly` để ô **Khóa áp dụng** mở khóa khi chỉnh sửa trong cả Wizard Bước 1 lẫn trang chi tiết bộ tiêu chí.

---

## 6. Kiến trúc Module Frontend & Phân tách File

Để giữ mọi tệp mã nguồn rõ ràng trách nhiệm và nằm gọn dưới ngưỡng 500 dòng, luồng Wizard được tổ chức tại `frontend/src/features/scoring/components/scoring-criteria/setup/wizard/`:

| File | Trách nhiệm chính | Kích thước dự kiến |
| :--- | :--- | :--- |
| `setup/wizard/wizard.types.ts` | Định nghĩa kiểu `WizardStep` (`1 \| 2 \| 3`), `SaveState`, `WizardStep1Draft`, props các bước | ~70 dòng |
| `setup/wizard/wizard-draft-storage.ts` | Đọc/ghi/xóa `localStorage` (bước 1, vị trí bước, backup mẫu đơn) và helper gửi `fetch(..., { keepalive: true })` | ~160 dòng |
| `setup/wizard/use-rule-set-wizard.ts` | Quản lý state 3 bước, auto-save debounce, flush đồng bộ, chuyển bước, `Lưu nháp`, `Hoàn tất & Kích hoạt`, `Xóa nháp` | ~340 dòng |
| `setup/wizard/rule-set-create-wizard.tsx` | Khung Concept 7 (`DriveSheetMain`, Silent Top Bar, điều phối 3 bước, Floating Dock, các modal xác nhận) | ~240 dòng |
| `setup/wizard/wizard-floating-dock.tsx` | Giao diện Floating Dock responsive đáy trang (chuyển bước, `Lưu nháp`, nút hành động chính + cảnh báo) | ~140 dòng |
| `setup/wizard/wizard-criteria-step.tsx` | Bước 2: header thống kê, `ScoringCriteriaTable`, tích hợp sub-view `ScoringCriterionForm` & `ScoringCriteriaReuseView` | ~240 dòng |
| `setup/wizard/wizard-form-step.tsx` | Bước 3: `ApplicationFormCanvas`, `TemplateFormImportModal`, `FormTemplateSyncBanner`, ghi chú tùy chọn | ~220 dòng |

Các file hiện hữu được cập nhật:
- `backend/src/scoring/dto/update-rule-set.dto.ts`
- `backend/src/scoring/services/scoring-rule-sets-write.ts`
- `frontend/src/features/scoring/types/scoring.types.ts`
- `frontend/src/features/scoring/components/scoring-criteria/setup/use-rule-set-form.ts`
- `frontend/src/features/scoring/components/scoring-criteria/setup/rule-set-setup-fields.tsx`
- `frontend/src/features/scoring/components/scoring-criteria/views/scoring-criteria-subviews.tsx`
- `frontend/src/features/scoring/components/scoring-criteria/views/scoring-criteria-view.tsx`

---

## 7. Xử lý lỗi, Biên & Kiểm thử

### 7.1 Xử lý lỗi & Các trường hợp biên
- **Mất mạng / lỗi khi auto-save:** Không bắn toast lỗi lặp đi lặp lại mỗi giây khi đang gõ; chuyển trạng thái trên Silent Top Bar sang `Chưa lưu — bấm Lưu nháp để thử lại` và chỉ hiển thị toast lỗi rõ ràng khi người dùng chủ động bấm `Lưu nháp`, `Tiếp tục` hoặc `Hoàn tất & Kích hoạt`.
- **Trùng tên bộ tiêu chí cùng khóa (`409 Conflict`):** Hiển thị thông báo lỗi ngay trên Bước 1 và dừng chuyển bước để người dùng đổi tên hoặc đổi khóa áp dụng.
- **Kích thước mẫu đơn lớn hơn giới hạn `keepalive` (~64KB):** Hàm helper `flushFormTemplateKeepalive` kiểm tra `new Blob([body]).size <= 60_000`; nếu vượt ngưỡng vẫn lưu vào `form_backup` trên `localStorage` để khôi phục an toàn ở lần mở sau.
- **Responsive & Dark mode:** Floating Dock tự xuống 2 hàng gọn gàng trên `< 640px` (`390w`), không gây tràn ngang; sử dụng token màu semantic (`bg-white/95`, `dark:bg-neutral-900/95`, `border-slate-200/80`, `dark:border-neutral-800`).

### 7.2 Kế hoạch Kiểm thử
1. **Backend unit tests (`scoring-rule-sets-write.spec.ts`):**
   - `updateRuleSet` cập nhật thành công `entryCohortCode` (đặc biệt khi bộ đang hoạt động và khi còn nháp) và xử lý trùng lặp `11000` → `ConflictException`.
   - `updateRuleSet` cho phép đổi `templateKind` khi bộ tiêu chí chỉ có duy nhất phiên bản `v1 DRAFT`; từ chối (`ConflictException`) nếu đã có phiên bản `PUBLISHED` hoặc nhiều phiên bản.
2. **Frontend unit tests:**
   - Logic helper lưu/đọc/xóa nháp trong `wizard-draft-storage.ts` (khớp nguồn sao chép, backup mẫu đơn, ngưỡng payload `keepalive`).
   - Logic điều hướng mở lại `v1 DRAFT` vs bản nháp `v2` / bộ đã công bố trong `scoring-criteria-view.tsx`.
