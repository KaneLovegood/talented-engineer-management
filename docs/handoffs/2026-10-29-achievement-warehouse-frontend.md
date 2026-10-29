# Handoff frontend: Kho thành tích và khai báo theo đợt

## Phạm vi và quy tắc bắt buộc

Backend đã có API bên dưới. Agent frontend đọc `frontend/AGENTS.md`, `frontend/DESIGN.md` và workflow CI trước khi sửa. Giữ nguyên các thay đổi frontend hiện có; không commit nếu chưa được yêu cầu.

- Tối đa **20 mục đang lưu trong kho** cho mỗi sinh viên. Khai báo chỉ phục vụ hồ sơ không chiếm chỗ trong kho.
- Nút “Khai báo thành tích” mở hai lựa chọn: “Khai báo cho đợt xét tuyển” (chọn đợt, tiêu chí) và “Lưu vào kho cá nhân”.
- Nhánh lưu kho hiển thị: “Thành tích được lưu để sử dụng sau. Khi nộp vào một đợt xét tuyển, bạn có thể cần bổ sung thông tin theo yêu cầu của tiêu chí.”
- Trong hồ sơ, mỗi tiêu chí chưa được duyệt đạt có hai hành động “Chọn từ kho” và “Khai báo mới”. Không tự tick một mục chỉ vì cùng loại thành tích.
- `matches` chỉ thể hiện khả năng sử dụng dữ liệu theo biểu mẫu. Không đồng nhất với đạt điểm sàn, đạt xét tuyển hay đã được duyệt. Các kiểm tra điểm/điều kiện hiện tại vẫn phải giữ.
- Khi tái sử dụng thành tích, **luôn tạo bản khai riêng cho đợt**, kể cả khi `matches=true`. Không sửa bản nguồn trong kho, không gắn trực tiếp ID nguồn vào hồ sơ mới.
- Form theo tiêu chí có checkbox “Lưu thêm vào kho cá nhân”, mặc định tắt.
- Thành tích/tiêu chí đã duyệt đạt vẫn tuân thủ cơ chế bất biến và revision hiện tại.

## API và quyền

Các đường dẫn dưới đây đều có prefix `/api`, dùng cơ chế đăng nhập/cookie/Origin hiện tại. Các API mới chỉ dành cho STUDENT, với quyền ACHIEVEMENT_READ/CREATE/DELETE tương ứng.

### Kho cá nhân

| Method | Route                                           | Kết quả                                                                                            |
| ------ | ----------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| GET    | `/student/achievement-warehouse`                | `{ items: StudentAchievementResponse[], summary }`                                                 |
| GET    | `/student/achievement-warehouse/summary`        | `summary`                                                                                          |
| PUT    | `/student/achievement-warehouse/:achievementId` | Lưu một bản khai đã tồn tại vào kho, trả `StudentAchievementResponse`; gọi lại không tăng số lượng |
| DELETE | `/student/achievement-warehouse/:achievementId` | Bỏ mục khỏi kho, trả `null`; không phá dữ liệu/tệp hồ sơ đang tham chiếu                           |

```ts
interface WarehouseSummary {
  used: number;
  limit: 20;
  remaining: number; // max(0, 20 - used)
  canStore: boolean;
}
```

Lưu mục mới độc lập: tiếp tục dùng `POST /achievements/my` với `CreateAchievementDto` và luồng upload hiện tại. Endpoint cũ `POST /achievements` cũng áp dụng quota. Backend chỉ chặn thêm mới, không tự xóa mục cũ khi dữ liệu đã vượt 20.

Thay đổi tương thích cần chú ý:

- `GET /achievements` và `GET /achievements/my` nay chỉ liệt kê mục trong kho. `DELETE /achievements/my/:id` cũng chỉ bỏ khỏi kho.
- Bản khai tạo theo đợt với `saveToWarehouse=false` không xuất hiện trong các danh sách này.
- `GET /achievements/:id` vẫn lấy được một bản khai thuộc sinh viên, kể cả bản chỉ dùng trong hồ sơ. Dùng API này hoặc response tạo mới để hiển thị ID đã chọn, **không lọc mất selection vì ID không nằm trong danh sách kho**.
- Response thành tích bổ sung `inWarehouse`, `declarationCycleId`, `declarationCriterionCode`, `declarationInputSchema`. Các bản ghi cũ thiếu cờ kho được tính là đang lưu trong kho; không cần chạy migration để áp dụng quota.

### Danh sách đợt và form hiện hành

Tiếp tục lấy các đợt/tiêu chí có thể thao tác từ `GET /student/admission-cycles` và API chi tiết hiện có. Quyền theo ngành/khóa/danh sách xét duyệt và thời gian mở đợt vẫn do backend quyết định.

`GET /student/admission-cycles/:cycleId/criteria/:criterionCode/declaration-form`

```ts
{
  cycleId: string;
  criterionCode: string;
  criteriaVersionId: string;
  criterion: {
    code: string; name: string; description?: string;
    achievementTypeId: string; inputSchema: AchievementAttributeField[];
    isMandatory: boolean; scoring: CriterionScoringConfig;
    maxScore: number; weight: number;
  };
}
```

Dùng `criterion.inputSchema` để dựng form. Giữ `criteriaVersionId` đi cùng form, không tự lấy revision mới rồi gắn vào dữ liệu form cũ. Tiêu chí lấy dữ liệu tự động, không có achievementTypeId sẽ trả `CRITERION_NOT_DECLARABLE`.

### Kiểm tra khi chọn từ kho

`POST /student/admission-cycles/:cycleId/criteria/:criterionCode/compatibility`

```json
{ "sourceAchievementId": "<UUID v7 của mục trong kho>" }
```

Response:

```ts
{
  cycleId: string; criterionCode: string; criteriaVersionId: string;
  sourceAchievementId: string;
  matches: boolean;
  issues: { code: string; fieldKey?: string; fieldLabel?: string; message: string }[];
  reusedFields: string[];
  requiresConfirmation: boolean;
  prefill: {
    attributes: Record<string, unknown>;
    title: string; issuer: string; issuedDate: string;
    fileIds: string[];
    fileBindings: Record<string, string[]>;
  };
}
```

- `matches=false` là response thành công của phép kiểm tra, không phải lỗi HTTP: hiển thị `issues`, mở form mới và điền `prefill` để sinh viên sửa.
- `prefill` có thể chứa giá trị chưa hợp lệ (ví dụ điểm vượt giới hạn hoặc option cũ); không bỏ mất giá trị gợi ý và không đánh dấu hoàn tất trước khi validation pass.
- `matches=true`: có thể tạo bản khai riêng bằng API dưới đây sau thao tác xác nhận chọn. Không chuyển sang sửa mục nguồn.
- Backend chỉ tái sử dụng key/ánh xạ `mapsTo` có căn cứ; các trường không ánh xạ được để trống cho sinh viên nhập.
- Thiếu quyền đợt, nguồn không còn trong kho hoặc tệp không còn thuộc sinh viên là lỗi HTTP; không xử lý như `matches=false`.

### Tạo bản khai cho đợt, có thể lưu thêm vào kho

`POST /student/admission-cycles/:cycleId/criteria/:criterionCode/declarations`

```ts
{
  expectedCriteriaVersionId: string; // BẮT BUỘC, UUID v7 từ form/compatibility
  sourceAchievementId?: string;     // có khi tái sử dụng kho
  attributes?: Record<string, unknown>;
  fileIds?: string[];               // tối đa 5 UUID v7 khác nhau
  fileBindings?: Record<string, string[]>;
  saveToWarehouse?: boolean;        // mặc định false
  title?: string; issuer?: string; issuedDate?: string;
  achievementYear?: number; numericValue?: number;
  textValue?: string; level?: string;
}
```

Không truyền `achievementTypeId`: backend lấy từ tiêu chí. Với source có sẵn, bỏ `attributes`/`fileIds` thì backend gợi ý từ nguồn; truyền `{}` hoặc `[]` có nghĩa là chủ động thay bằng dữ liệu rỗng và vẫn bị kiểm tra bắt buộc.

Tệp mới tải lên bằng `POST /attachments` hiện có (multipart field `file`), lấy `id` đưa vào `fileIds`. Tệp từ kho có thể dùng lại cùng ID, không cần download/upload lại. Backend chỉ nhận tệp còn tồn tại và thuộc sinh viên.

Nếu form có nhiều câu hỏi upload, frontend **phải cho gán tệp vào từng câu hỏi**:

```json
{
  "fileIds": ["<pdf-id>", "<image-id>"],
  "fileBindings": {
    "CERTIFICATE_PDF": ["<pdf-id>"],
    "PROOF_PHOTO": ["<image-id>"]
  }
}
```

Key trong `fileBindings` phải là key câu hỏi `type=file` trong form đích. Một tệp chỉ gán một câu hỏi trong một bản khai. Tệp chưa gán không tự thỏa mãn các câu hỏi bắt buộc khi có binding. Giới hạn từng câu hỏi (số lượng/dung lượng/MIME) vẫn áp dụng ngoài giới hạn 5 tệp tổng. Form một câu hỏi upload hỗ trợ luồng fileIds cũ không binding.

Response là `StudentAchievementResponse`, status DRAFT, ID mới; bản nguồn không bị thay đổi. Tệp dùng lại có liên kết mới và review PENDING, không sao chép kết quả duyệt của nguồn.

**API này chỉ tạo bản khai, chưa gắn vào hồ sơ và chưa nộp xét tuyển.** Frontend tiếp tục gọi luồng lưu selections hiện có, với **ID mới**:

```ts
PUT /student/applications/:cycleId/draft
{
  ...existingDraftPayload,
  expectedDraftRevision: formOwnedDraftRevision,
  selections: [{ criterionCode, achievementIds: [created.id] }, ...otherSelections]
}
```

Giữ các selection khác, thông tin đơn, kế hoạch, cách nộp và bước hiện tại. Chỉ nhận draftRevision từ lần lưu thành công. Không gọi API submit khi chỉ hoàn tất khai báo tiêu chí; nộp hồ sơ tổng ở bước cuối như hiện tại.

Luồng cùng tab phải giữ local draft/returnHref. Nếu vẫn dùng marker, provenance `baseDraftRevision`/`draftRevision` phải lấy từ **lần saveApplicationDraft thành công**, không lấy từ API tạo khai báo vì API tạo chưa ghi application. Write lỗi không được phát marker có revision. Giữ kiểm tra chain và cặp dữ liệu–revision đã có.

Nếu tạo bản khai thành công nhưng save application bị conflict, giữ `created.id` và dữ liệu cho sinh viên xử lý; không tự tạo thêm bản ghi ở mỗi lần retry.

## Quota và lỗi cần xử lý

| Code                                                          | Xử lý frontend                                                                                                                  |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `ACHIEVEMENT_WAREHOUSE_LIMIT_REACHED` (409; có used, limit)   | Kho đã đủ. Cho quản lý/xóa một mục rồi thử lưu lại; hoặc bỏ checkbox lưu kho để chỉ lưu hồ sơ. Không tự xóa hoặc tự bỏ checkbox |
| `CRITERION_DECLARATION_INVALID` (400; thường có issues)       | Giữ form, đánh dấu trường lỗi; không tự quay về hồ sơ                                                                           |
| `CYCLE_CRITERIA_VERSION_CONFLICT` (409)                       | Tải form hiện hành, giải thích thay đổi; không âm thầm gắn version mới vào form cũ                                              |
| `CRITERION_FILES_INVALID` / `CRITERION_FILE_BINDINGS_INVALID` | Yêu cầu chọn lại/gán lại đúng tệp                                                                                               |
| `WAREHOUSE_ACHIEVEMENT_NOT_FOUND` / `ACHIEVEMENT_NOT_FOUND`   | Mục đã bỏ khỏi kho/không thuộc sinh viên; refresh kho                                                                           |
| `CRITERION_DECLARATION_CONTEXT_MISMATCH`                      | Không gắn bản khai của đợt/tiêu chí khác trực tiếp; phải tạo bản riêng qua API khai báo                                         |
| `DECLARATION_ACHIEVEMENT_TYPE_IMMUTABLE`                      | Không đổi loại thành tích của bản khai theo đợt; tạo bản khai thay thế                                                          |
| `APPLICATION_STATUS_CONFLICT` / deadline/eligibility errors   | Giữ chính sách hồ sơ hiện tại, refresh trạng thái có kiểm soát                                                                  |

Khi `saveToWarehouse=true` mà kho đầy, toàn bộ giao dịch tạo khai báo rollback: không có ID mới hoặc bản khai bị lưu nửa chừng. PUT một mục đã trong kho là idempotent ngay cả khi kho đã đầy.

## Minh chứng dùng chung

Khi xóa một minh chứng khỏi bản khai, gọi:

`DELETE /achievement-evidence/:fileId?achievementId=:declarationId`

Không chỉ gửi fileId của tệp dùng lại. Request thiếu ngữ cảnh khi có nhiều liên kết trả `ACHIEVEMENT_EVIDENCE_CONTEXT_REQUIRED` (409). Backend chỉ gỡ liên kết được chỉ định, giữ tệp nếu nguồn hoặc snapshot khác còn tham chiếu.

## Checklist kiểm chứng cho agent frontend

- Hai nhánh khai báo từ trang kho và hai hành động trong tiêu chí hoạt động ở mobile/desktop.
- Nguồn matching vẫn tạo ID mới; nguồn mismatch mở đúng form với gợi ý có thể sửa.
- Giá trị 0/false không mất; required/select/date/number/file errors hiển thị đúng.
- Kho 19/20 lưu thêm được; kho 20/20 vẫn khai báo cho đợt được khi không lưu kho; update mục cũ không tăng số lượng.
- Xóa mục trong kho không làm mất bản nộp cũ; bản khai không lưu kho vẫn hiển thị được trong hồ sơ.
- Form nhiều câu hỏi upload giữ đúng fileBindings, unlink đúng declarationId.
- Hoàn tất khai báo không tự submit; retry sau conflict không nhân bản; dữ liệu–revision và marker chain không bị phá.
- Tuân thủ khóa tiêu chí đã APPROVED và các guard đợt/hồ sơ hiện có.
- Chạy frontend frozen install, format:check, lint, typecheck, build từ đúng thư mục workflow; unit test liên quan và kiểm tra UI các kích thước màn hình.

## Trạng thái kiểm chứng backend khi bàn giao

- 102 suites / 822 tests pass; format:check, lint (0 errors), typecheck, build pass trên dependency hiện có.
- Frozen install chưa xác nhận: pnpm đang chạy 10.33.0, metadata node_modules ghi 12.14.0; lệnh install dừng với `ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY`. Chưa tái tạo node_modules hoặc sửa lockfile để vượt qua môi trường này.
- Test tranh chấp quota dùng transaction/session harness, chưa phải test hai request trên MongoDB replica set thật. Chưa chạy UI/E2E/API có database thật.
