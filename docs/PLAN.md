# Ghi danh chương trình học — Đợt xét tuyển & Đơn ứng tuyển

## Context

Sau khi Chủ nhiệm ngành tạo xong một **chương trình học** (`programs`) và một **bộ tiêu chí xét tuyển** (`scoring_sets` → version → criteria), bước còn thiếu là **mở đợt xét tuyển** để sinh viên ghi danh.

Hiện trạng đã có sẵn (phải tái sử dụng, **không viết lại**):

| Đã có | Vị trí |
|---|---|
| Schema đợt xét tuyển đầy đủ trường | `backend/src/achievements/schemas/program-cycle.schema.ts` (`EvaluationCycleEntity`, collection `program_cycles`) |
| Schema hồ sơ + join tiêu chí↔thành tích | `application.schema.ts`, `application-achievement.schema.ts` |
| Luồng SV chọn thành tích theo tiêu chí, lưu nháp, nộp | `achievements.service.ts` (`saveApplicationDraft:415`, `submitApplication:464`, `validateSelections:1313`, `replaceApplicationSelections:1361`) |
| Upload thành tích + minh chứng (multer → local disk, checksum, dedupe, tối đa 5 file/thành tích) | `achievements.service.ts` (`storeAttachment:288`), `attachments.controller.ts`, `achievement-evidence.controller.ts` |
| UI stepper nộp hồ sơ + bộ chọn thành tích | `frontend/src/features/achievements/components/student-application-stepper.tsx`, `achievement-selector.tsx` |
| Bộ tiêu chí publish theo version bất biến | `backend/src/scoring/` |

**Vấn đề cần giải quyết:**

1. **Không có API quản lý đợt xét tuyển.** `ensureActiveCycle()` ([achievements.service.ts:1220](backend/src/achievements/achievements.service.ts:1220)) tự động tạo lén **một** đợt `OPEN` toàn hệ thống như tác dụng phụ của một GET của sinh viên. Chủ nhiệm ngành không có cách nào mở đợt cho chương trình của mình.
2. **Một chương trình phải mở được NHIỀU đợt.** Nghiệp vụ: sau khi SV đã trúng tuyển nhưng không đạt yêu cầu học tiếp, lớp còn quá ít SV → cần mở **đợt bổ sung** trong cùng chương trình/năm học.
3. **Không kiểm tra điều kiện dự tuyển.** `programIds`/`majorCodes` của SV không hề được dùng — mọi SV thấy chung một đợt.
4. **Không có Đơn xin xét tuyển (PHỤ LỤC 1).** `studentProfileSnapshot` luôn là `{}`; hệ thống không có `StudentProfile`.
5. **Không có luồng nộp đơn giấy.**

**Kết quả mong muốn:** Chủ nhiệm ngành mở được nhiều đợt xét tuyển cho một chương trình, mỗi đợt gắn với **một version PUBLISHED** của bộ tiêu chí; sinh viên đủ điều kiện thấy đợt, điền **Đơn xin xét tuyển** (prefill từ dữ liệu sẵn có), chọn thành tích + minh chứng theo từng tiêu chí, rồi nộp **online** hoặc đánh dấu **nộp bản giấy** để khoa ghi nhận.

### Quyết định đã chốt với người dùng

- Dữ liệu đơn: **SV tự điền + prefill** từ `users` và các thành tích đã có (`ACADEMIC_TRANSCRIPT`, `CONDUCT_SCORE`, `CERTIFICATE`). **Không tạo `StudentProfile`.**
- Đợt gắn với **1 version PUBLISHED** được chọn thủ công (giữ nguyên field `scoringRuleSetVersionId`).
- **Bỏ hẳn `ensureActiveCycle()`**, thay bằng đợt thật.
- Plan chia rõ **BACKEND** / **FRONTEND** cho hai agent riêng.

### Giới hạn đã biết (nêu rõ, không tự ý mở rộng phạm vi)

- Không có `StudentProfile` → **không thể kiểm tra tự động** `eligibleUniversityYear` (năm thứ mấy đại học). Trường này chỉ **hiển thị mang tính thông tin** và SV tự khai "Khóa học" trong đơn. Ghi chú rõ trong UI.
- Phạm vi kết thúc ở trạng thái `CLOSED`. Chấm điểm / duyệt / công bố kết quả (`UNDER_REVIEW → RESULT_READY → PUBLISHED`) là feature riêng, **không làm ở đây**.
- MongoDB phải chạy **replica set** (`?replicaSet=rs0`) vì service dùng `session.withTransaction`.

---

# PHẦN A — BACKEND

Module mới: **`backend/src/cycles/`** (đặt tên theo collection `program_cycles`, thống nhất ADR-0002). Không nhồi thêm vào `achievements.service.ts` (đã 56KB).

## A1. Sửa schema

### `backend/src/achievements/schemas/program-cycle.schema.ts`

Thêm field (giữ nguyên toàn bộ field cũ):

```ts
@Prop({ default: 1, min: 1, required: true, type: Number })
roundNumber!: number;                    // Đợt 1, Đợt 2 (bổ sung)...

@Prop({ default: null, trim: true, type: String })
description!: string | null;

@Prop({ default: null, type: SchemaTypes.Decimal128 })
minimumRequiredScore!: Types.Decimal128 | null;   // spec §6

@Prop({ default: true, type: Boolean })
allowPaperSubmission!: boolean;

@Prop({ index: true, required: true, type: String })
createdByUserId!: string;

@Prop({ default: null, type: Date })
closedAt!: Date | null;
```

Đổi index — cho phép nhiều đợt/chương trình/năm học, nhưng không trùng số đợt:

```ts
EvaluationCycleSchema.index(
  { programId: 1, academicYear: 1, type: 1, roundNumber: 1 },
  { name: 'program_cycles_round_unique', unique: true },
);
EvaluationCycleSchema.index({ programId: 1, status: 1 });
```

> ⚠️ Index cũ `{ programId, academicYear, type }` (không unique) thay bằng hai index trên. Viết script migration một lần trong `backend/src/migrations/` theo đúng mẫu `create-program-identity-indexes.ts` — backfill `roundNumber: 1` và `createdByUserId` cho document cũ, drop index cũ, tạo index mới. Thêm entry `migrate:program-cycle-rounds` vào `backend/package.json`.

### `backend/src/achievements/schemas/application.schema.ts`

Thêm field cho đơn + nộp giấy:

```ts
@Prop({ default: null, type: Object })
applicationForm!: Record<string, unknown> | null;   // Đơn PHỤ LỤC 1 (bản đang soạn)

@Prop({ default: 'ONLINE', enum: ['ONLINE', 'PAPER'], type: String })
submissionMethod!: 'ONLINE' | 'PAPER';

@Prop({ default: null, type: String })
paperFormFileId!: string | null;    // bản scan đơn đã ký (FileEntity._id)

@Prop({ default: null, type: Date })
paperReceivedAt!: Date | null;      // thời điểm khoa xác nhận nhận bản giấy

@Prop({ default: null, type: String })
recordedByUserId!: string | null;   // cán bộ khoa tạo hộ hồ sơ giấy
```

`studentProfileSnapshot` (đã có sẵn, luôn rỗng) được **đóng băng từ `applicationForm` tại thời điểm submit** — đúng yêu cầu spec §7.4.

## A2. Module & DTO mới

```
backend/src/cycles/
  cycles.module.ts
  program-cycles.controller.ts        // quản lý — @ApiTags('Admission Cycles')
  program-cycles.service.ts
  cycle-status.ts                     // state machine thuần, dễ unit-test
  dto/
    create-cycle.dto.ts
    update-cycle.dto.ts
    update-cycle-status.dto.ts
    list-cycles-query.dto.ts
    record-paper-application.dto.ts
    application-form.dto.ts           // dùng chung với student controller
```

### `application-form.dto.ts` — bám sát PHỤ LỤC 1

```ts
export class ApplicationFormDto {
  @IsString() @Length(2, 120) fullName!: string;
  @IsDateString() dateOfBirth!: string;
  @IsString() @Length(2, 120) placeOfBirth!: string;
  @IsString() @Length(3, 30) studentCode!: string;      // Mã số sinh viên
  @IsString() @Length(1, 30) className!: string;        // Lớp
  @IsString() @Matches(ENTRY_COHORT_CODE_PATTERN) cohortCode!: string; // Khóa học
  @IsString() @Length(2, 120) majorName!: string;       // Ngành
  @IsOptional() @IsString() @MaxLength(120) specialization?: string;   // Chuyên ngành
  @IsString() @Length(2, 150) facultyName!: string;     // Khoa/Viện
  @IsString() @Matches(/^[0-9+\s.-]{8,20}$/) phone!: string;
  @IsString() @MaxLength(500) academicResult!: string;        // Kết quả học tập
  @IsOptional() @IsString() @MaxLength(300) languageCertificate?: string;
  @IsString() @MaxLength(300) conductResult!: string;         // Kết quả rèn luyện
  @IsOptional() @IsString() @MaxLength(2000) academicAchievements?: string;
  @IsBoolean() @Equals(true) commitmentAccepted!: boolean;    // dòng cam kết cuối đơn
}
```

Tái sử dụng `ENTRY_COHORT_CODE_PATTERN` từ [program-cohort.ts](backend/src/programs/program-cohort.ts).

### `create-cycle.dto.ts`

`programId` (uuid v7), `scoringRuleSetVersionId` (uuid v7), `name`, `academicYear` (`/^\d{4}-\d{4}$/`), `type` (mặc định `ADMISSION`), `description?`, `eligibleUniversityYear` (≥1), `sourceKstnYear?`/`targetKstnYear?`, `quota?` (≥1), `minimumRequiredScore?`, `allowPaperSubmission?` (mặc định `true`), `applicationStartAt`/`applicationEndAt`/`reviewStartAt`/`reviewEndAt` (`@IsDateString`).

**Không** nhận `roundNumber` từ client — service tự tính `max(roundNumber) + 1` trong transaction theo `{programId, academicYear, type}`.

## A3. Endpoint quản lý — `@Controller('program-cycles')`

Theo đúng mẫu [programs.controller.ts](backend/src/programs/programs.controller.ts): `@ApiTags` + `@ApiBearerAuth('bearer-auth')` ở class, `@Roles(...)` **bắt buộc trên mọi handler** (`RolesGuard` fail-closed), `ParseUUIDPipe({ version: '7' })` cho param id.

| Method | Path | Roles |
|---|---|---|
| GET | `/program-cycles/creation-options` | `MAJOR_HEAD`, `KSTN_PROGRAM_COORDINATOR`, `SYSTEM_ADMINISTRATOR` |
| GET | `/program-cycles` | `...ROLE_CODES` (lọc theo scope) |
| GET | `/program-cycles/:id` | `...ROLE_CODES` |
| POST | `/program-cycles` | `MAJOR_HEAD`, `KSTN_PROGRAM_COORDINATOR`, `SYSTEM_ADMINISTRATOR` |
| PATCH | `/program-cycles/:id` | như trên — chỉ khi `DRAFT`/`SCHEDULED` |
| PATCH | `/program-cycles/:id/status` | như trên |
| DELETE | `/program-cycles/:id` | như trên — chỉ `DRAFT` và 0 hồ sơ |
| GET | `/program-cycles/:id/applications` | + `FACULTY_LEADERSHIP_REPRESENTATIVE`, `FACULTY_ADMINISTRATOR`, `ACADEMIC_AFFAIRS_REPRESENTATIVE` |
| POST | `/program-cycles/:id/paper-applications` | `ACADEMIC_AFFAIRS_REPRESENTATIVE`, `FACULTY_ADMINISTRATOR`, `MAJOR_HEAD`, `KSTN_PROGRAM_COORDINATOR` |
| POST | `/program-cycles/:id/applications/:applicationId/confirm-paper` | như trên |

**`creation-options`** trả về: các `programs` trong scope người dùng (tái sử dụng nguyên `ProgramsService.buildScopeFilter` tại [programs.service.ts:232](backend/src/programs/programs.service.ts:232) — export/inject lại, **không copy logic**), kèm với mỗi program là danh sách `scoring_set_versions` có `status: 'PUBLISHED'` lấy từ `program_versions.scoringRuleSetVersionIds`, và `nextRoundNumber` gợi ý theo năm học.

**Lọc theo scope khi đọc**: dùng lại `buildScopeFilter` để lấy tập `programId` hợp lệ rồi `{ programId: { $in: [...] } }`. Với role không có scope quản lý → chỉ thấy đợt `status: 'OPEN'`.

### State machine — `cycle-status.ts`

```
DRAFT      → SCHEDULED | OPEN | CANCELLED
SCHEDULED  → OPEN | CANCELLED
OPEN       → CLOSED | CANCELLED
CLOSED     → OPEN (chỉ khi now < applicationEndAt) | UNDER_REVIEW
UNDER_REVIEW / RESULT_READY / PUBLISHED / CANCELLED → (ngoài phạm vi, chặn)
```

Hàm thuần `canTransition(from, to)` + bảng thông báo lỗi tiếng Việt. Viết unit test `cycle-status.spec.ts`.

### Ràng buộc khi tạo / mở đợt (spec §6.3)

Kiểm trong service, ném `BadRequestException`/`ConflictException` với message tiếng Việt:

- `applicationStartAt < applicationEndAt`, `reviewStartAt <= reviewEndAt`, `applicationEndAt <= reviewStartAt`.
- `quota > 0` khi có giá trị.
- Program tồn tại, `status === 'ACTIVE'`, và nằm trong scope người tạo.
- `scoringRuleSetVersionId` tồn tại, `status === 'PUBLISHED'`, **và** có mặt trong `scoringRuleSetVersionIds` của một `program_versions` thuộc program đó → nếu không: `409 { code: 'CYCLE_CRITERIA_NOT_LINKED' }`.
- Version phải có ≥1 `scoring_criteria` (tái sử dụng logic của `getCycleCriteria`).
- Khi chuyển sang `OPEN`: chương trình phải có ít nhất một `MAJOR_HEAD` **hoặc** `KSTN_PROGRAM_COORDINATOR` được gán (`users` có `majorCodes`/`programIds` phủ chương trình).
- **Không chặn** nhiều đợt `OPEN` cùng lúc trên một chương trình — đó chính là kịch bản đợt bổ sung.
- `PATCH /:id` chỉ cho sửa khi `DRAFT`/`SCHEDULED`; khi đã `OPEN` chỉ cho gia hạn `applicationEndAt` (về sau) và sửa `quota`/`description`.
- `DELETE` chặn khi có bất kỳ `applications` nào → `409 { code: 'CYCLE_DELETE_BLOCKED', blockers }`, đúng mẫu `deleteRuleSet` ([scoring.service.ts:943](backend/src/scoring/scoring.service.ts:943)).

Mọi mutation bọc `session.withTransaction` và ghi `AuditLogEntity` — bám mẫu `createAudit` ([scoring.service.ts:3063](backend/src/scoring/scoring.service.ts:3063)).

## A4. Endpoint sinh viên — sửa `student-applications.controller.ts`

**Xóa** 4 endpoint singleton cũ và **xóa hẳn `ensureActiveCycle()`**. Thay bằng:

| Method | Path | Mô tả |
|---|---|---|
| GET | `/student/admission-cycles` | Danh sách đợt SV đủ điều kiện (đang `OPEN`, còn hạn) |
| GET | `/student/admission-cycles/:cycleId` | Chi tiết đợt + danh sách tiêu chí (giữ nguyên shape `ActiveCycleResponse` của `mapActiveCycle`) |
| GET | `/student/admission-cycles/:cycleId/application-form/prefill` | Gợi ý dữ liệu điền đơn |
| GET | `/student/applications` | Tất cả hồ sơ của tôi (mọi đợt) |
| GET | `/student/applications/:cycleId` | Hồ sơ của tôi trong 1 đợt (trả rỗng nếu chưa có) |
| PUT | `/student/applications/:cycleId/draft` | Body `{ applicationForm?, selections, submissionMethod }` |
| POST | `/student/applications/:cycleId/submit` | |
| DELETE | `/student/applications/:cycleId` | Rút hồ sơ khi còn `DRAFT` |

Các method tương ứng trong `AchievementsService` (`getActiveCycle`, `getActiveApplication`, `saveApplicationDraft`, `submitApplication`) đổi chữ ký nhận thêm `cycleId` và thay `await this.ensureActiveCycle()` bằng `await this.loadCycleForStudent(user, cycleId)`. `validateSelections`, `replaceApplicationSelections`, `getCycleCriteria`, `assertCycleAcceptsApplications`, `mapActiveCycle`, `mapApplication` **giữ nguyên**.

### `loadCycleForStudent` — kiểm tra điều kiện (BR-005)

1. Đợt tồn tại, `status === 'OPEN'`, `now ∈ [applicationStartAt, applicationEndAt]` → dùng lại `assertCycleAcceptsApplications` ([achievements.service.ts:1302](backend/src/achievements/achievements.service.ts:1302)).
2. Nạp `programs` của đợt; SV hợp lệ khi `user.programIds` chứa `cycle.programId` **hoặc** `user.majorCodes` chứa `program.majorCode`. Ngược lại → `403 { code: 'CYCLE_NOT_ELIGIBLE', message: 'Bạn không thuộc ngành/chương trình của đợt xét tuyển này.' }`.
3. SV **không được** có hồ sơ ở một đợt khác **cùng chương trình** với `status ∉ {CANCELLED, REJECTED}` → `409 { code: 'APPLICATION_ALREADY_EXISTS_IN_PROGRAM' }`. (Index unique `{evaluationCycleId, studentId}` sẵn có chỉ chặn trùng trong **một** đợt.)
4. `eligibleUniversityYear`: **chỉ trả về để hiển thị**, không chặn (không có `StudentProfile`).

### `getApplicationFormPrefill`

Không tạo entity mới. Ghép từ nguồn sẵn có:

- `users`: `name` → `fullName`, `institutionalCode` → `studentCode`.
- `programs` + `majors` + `organizational_units` của đợt → `majorName`, `facultyName`, `cohortCode` (từ `program.entryCohortCode`).
- `student_achievements` của SV, lọc theo `achievement_types.code` (đã được seed sẵn tại [achievements.service.ts:80](backend/src/achievements/achievements.service.ts:80)):
  - `ACADEMIC_TRANSCRIPT` mới nhất → `attributes.gradePointAverage` → `academicResult`
  - `CONDUCT_SCORE` mới nhất → `attributes.conductScore` + `conductClassification` → `conductResult`
  - `CERTIFICATE` mới nhất → `attributes.certificateCode` + `score` → `languageCertificate`
  - `RESEARCH_PUBLICATION` / `ACADEMIC_AWARD` → nối tiêu đề thành `academicAchievements`

Trả `{ value, source: 'USER' | 'ACHIEVEMENT' | 'PROGRAM' | null }` cho từng trường để UI hiển thị nguồn. Các trường không suy ra được (`dateOfBirth`, `placeOfBirth`, `className`, `phone`, `specialization`) trả `null` — SV tự nhập.

### `submitApplication` — bổ sung

Giữ nguyên toàn bộ kiểm tra hiện có (đủ tiêu chí bắt buộc, mọi thành tích được chọn phải có ≥1 minh chứng, `DRAFT→SUBMITTED` + thành tích `DRAFT→PENDING` trong transaction). Thêm:

- `applicationForm` phải hợp lệ đầy đủ (validate lại bằng `ApplicationFormDto`) → thiếu thì `400 { code: 'APPLICATION_FORM_REQUIRED' }`.
- Đóng băng `studentProfileSnapshot = applicationForm` và gán `scoringRuleSetVersionId = cycle.scoringRuleSetVersionId` (hiện đang để `null` — sửa luôn).
- Khi `submissionMethod === 'PAPER'`: **bỏ qua** kiểm tra minh chứng bắt buộc (minh chứng nộp kèm bản giấy), đặt `paperReceivedAt = null`; hồ sơ vẫn `SUBMITTED` nhưng UI hiển thị "chờ nộp bản giấy".
- Chặn `submissionMethod === 'PAPER'` khi `cycle.allowPaperSubmission === false`.

## A5. Luồng đơn giấy

**Cách 1 — SV chọn nộp giấy:** như trên; sau đó cán bộ khoa gọi
`POST /program-cycles/:id/applications/:applicationId/confirm-paper` body `{ paperFormAttachmentId?, note? }` → set `paperReceivedAt`, `paperFormFileId`, ghi audit log.

**Cách 2 — Cán bộ khoa nhập hộ:** `POST /program-cycles/:id/paper-applications` body `{ studentCode, applicationForm, selections?, paperFormAttachmentId?, note? }`:
- Tra `users` theo `institutionalCode` (lowercase) + `role: 'STUDENT'`; không thấy → `404`.
- Chạy đúng bộ kiểm tra điều kiện của `loadCycleForStudent` cho SV đó.
- Tạo application với `submissionMethod: 'PAPER'`, `status: 'SUBMITTED'`, `recordedByUserId = actor.id`, `paperReceivedAt = now`, `studentProfileSnapshot = applicationForm`.
- Ghi `AuditLogEntity`.

**File scan:** tái sử dụng nguyên pipeline upload sẵn có — nới `@Roles` trên `POST /attachments` ([attachments.controller.ts:38](backend/src/achievements/attachments.controller.ts:38)) để thêm các role cán bộ khoa, rồi truyền `attachmentId` trả về vào body. **Không viết pipeline upload mới.**

## A6. Ràng buộc chéo

- `ProgramsService.deleteProgram` hiện chỉ chặn khi có `applications`; bổ sung chặn khi tồn tại `program_cycles`.
- `CyclesModule` import `MongooseModule.forFeature` cho `EvaluationCycleEntity`, `ApplicationEntity`, `ApplicationAchievementEntity`, `ProgramEntity`, `ProgramVersionEntity`, `ScoringRuleSetEntity`, `ScoringRuleSetVersionEntity`, `EvaluationCriterionEntity`, `AuthUserEntity`, `FileEntity`, `AuditLogEntity`; export `ProgramCyclesService`. Đăng ký trong `app.module.ts`.
- **Không** thêm mã quyền RBAC mới. Tái sử dụng `PROGRAM_READ` / `PROGRAM_CREATE` / `PROGRAM_UPDATE` / `APPLICATION_READ` đã có trong [rbac.types.ts](backend/src/auth/rbac.types.ts) để khỏi phải seed lại `role_permissions`.

## A7. Test backend

- `cycle-status.spec.ts` — bảng chuyển trạng thái.
- `program-cycles.service.spec.ts` — tự tăng `roundNumber`; chặn version chưa PUBLISHED / không thuộc program; chặn xóa khi có hồ sơ; lọc theo scope từng role.
- `achievements.service` — bổ sung ca: SV khác ngành bị `403`; SV đã có hồ sơ ở đợt khác cùng chương trình bị `409`; submit thiếu `applicationForm` bị `400`; submit `PAPER` bỏ qua kiểm tra minh chứng.
- Bám mẫu spec sẵn có: `achievements.program-authorization.spec.ts`.

---

# PHẦN B — FRONTEND

Đọc `frontend/DESIGN.md` **trước khi viết UI**. Tái sử dụng component là **bắt buộc** (`frontend/AGENTS.md`).

## B1. Feature slice mới — `frontend/src/features/admission-cycles/`

```
api/admission-cycles.api.ts        // dùng apiClient từ '@/features/auth/api/auth.api'
hooks/admission-cycles.queries.ts  // queryOptions + admissionCycleQueryKeys (mẫu: scoring.queries.ts)
types/admission-cycle.types.ts
components/
  admission-cycles-view.tsx            // danh sách cho quản lý + bộ lọc + nút "Mở đợt xét tuyển"
  admission-cycle-create-dialog.tsx    // form tạo đợt
  admission-cycle-detail-view.tsx      // chi tiết + hành động trạng thái + bảng hồ sơ
  admission-cycle-status-badge.tsx     // 8 trạng thái, nhãn tiếng Việt
  paper-application-dialog.tsx         // cán bộ khoa nhập hộ hồ sơ giấy
```

`api` một hàm async / một endpoint, kèm hàm `admissionCycleErrorMessage()` bóc `code`/`blockers` — mẫu `scoringErrorMessage` trong `features/scoring/api/scoring.api.ts`.

### Form tạo đợt

Luồng: gọi `/program-cycles/creation-options` → chọn **Chương trình** → dropdown chỉ hiện các **version bộ tiêu chí đã PUBLISHED** của chương trình đó → nhập năm học, tên đợt, mô tả, chỉ tiêu, điểm sàn, khung thời gian nhận hồ sơ / xét duyệt, bật/tắt **cho phép nộp đơn giấy**.

Hiển thị rõ **"Đợt số N"** (từ `nextRoundNumber`) và ghi chú: đợt thứ 2 trở đi là **đợt bổ sung** cho cùng chương trình/năm học. Đây là điểm nghiệp vụ chính — phải nhìn thấy được trên UI.

Validate phía client bằng zod (dự án đã dùng `zod` 4 + `react-hook-form`) cho khung thời gian, nhưng **backend vẫn là nguồn chân lý**.

## B2. Route & điều hướng

- `frontend/src/app/(dashboard)/dashboard/admission-cycles/page.tsx` → `<AdmissionCyclesView />` (file mỏng một dòng, đúng quy ước hiện có).
- `frontend/src/app/(dashboard)/dashboard/admission-cycles/[cycleId]/page.tsx` → `<AdmissionCycleDetailView />`.
- Thêm `{ path: '/dashboard/admission-cycles', requiredPermission: 'PROGRAM_READ' }` vào `PAGE_PERMISSIONS` ([authorization.ts](frontend/src/features/auth/authorization.ts)) — **đặt trước** entry `/dashboard/programs` không cần thiết (không trùng prefix), nhưng phải đặt trước entry `/dashboard` exact.
- Thêm mục **"Đợt xét tuyển"** vào nhóm `CHƯƠNG TRÌNH & ĐÀO TẠO` trong `frontend/src/components/layout/sidebar.tsx`.
- Nút tạo/sửa gate bằng `useRbac().canCreate('PROGRAM')` / `canUpdate('PROGRAM')` (`features/auth/hooks/use-rbac.ts`).

## B3. Sinh viên — sửa `student-application-stepper.tsx`

Component hiện tại giả định **một** đợt duy nhất. Tách thành hai lớp, **giữ nguyên phần lớn markup đã có**:

1. **`admission-cycle-list.tsx` (mới, trong `features/achievements/components/`)** — gọi `/student/admission-cycles`, render **danh sách** thẻ đợt bằng đúng markup thẻ hiện có ở `student-application-stepper.tsx:243-325`. Trạng thái rỗng giữ nguyên khối "Hiện tại không có đợt xét tuyển nào" (`:219-236`). Mỗi thẻ hiện thêm badge **"Đợt N"** và tên chương trình.
2. **`student-application-stepper.tsx`** — nhận prop `cycleId`, mở modal chi tiết như hiện tại.

### Stepper: 3 bước → 4 bước

`['Thông tin đợt', 'Chọn thành tích', 'Kiểm tra và nộp']`
→ `['Thông tin đợt', 'Đơn xin xét tuyển', 'Chọn thành tích', 'Kiểm tra và nộp']`

Cập nhật `applicationScreenReducer` (clamp `1..4`), `initialScreenState`, và bước nhảy khi đã nộp (`step: 4`).

**Bước 2 mới — `application-form-fields.tsx`:** đúng các trường trong PHỤ LỤC 1, theo thứ tự trên đơn: Tôi tên là / Ngày sinh / Nơi sinh / MSSV / Lớp / Khóa học / Ngành / Chuyên ngành / Khoa-Viện / Điện thoại / Kết quả học tập / Chứng chỉ ngoại ngữ / Kết quả rèn luyện / Thành tích học thuật-nghiên cứu / checkbox cam kết.

- Prefill từ `/student/admission-cycles/:cycleId/application-form/prefill`; trường được điền sẵn hiển thị chú thích nguồn ("Lấy từ hồ sơ thành tích") và **SV vẫn sửa được**.
- Dùng lại các primitive form/input sẵn có trong `frontend/src/components/ui/`. Không tạo input mới.

**Chọn hình thức nộp:** radio *Nộp trực tuyến* / *Nộp đơn giấy tại Khoa*, chỉ hiện khi `cycle.allowPaperSubmission`. Khi chọn nộp giấy: hiện hướng dẫn in đơn, và ghi chú rằng minh chứng nộp kèm bản giấy.

**Bước 3** giữ nguyên hoàn toàn — `AchievementSelector` không đổi.

**Bước 4** bổ sung phần tóm tắt đơn cạnh 3 ô thống kê hiện có.

## B4. Cập nhật API client sinh viên

`frontend/src/features/achievements/api/achievements.api.ts` — thay 4 hàm cũ:

| Cũ | Mới |
|---|---|
| `getActiveCycle()` | `getAdmissionCycles()`, `getAdmissionCycle(cycleId)` |
| `getActiveApplication()` | `getMyApplications()`, `getMyApplication(cycleId)` |
| `saveApplicationDraft(selections)` | `saveApplicationDraft(cycleId, { selections, applicationForm, submissionMethod })` |
| `submitActiveApplication()` | `submitApplication(cycleId)` |
| — | `getApplicationFormPrefill(cycleId)`, `withdrawApplication(cycleId)` |

`achievements.queries.ts` — đổi `achievementQueryKeys.activeCycle()`/`activeApplication()` thành dạng có tham số: `cycles()`, `cycle(cycleId)`, `applications()`, `application(cycleId)`, `formPrefill(cycleId)`. Cập nhật mọi `queryClient.setQueryData` trong stepper theo key mới.

## B5. Kiểm tra UI

Xác minh ở cả 3 khổ desktop / tablet / mobile, đúng token của `DESIGN.md`, focus bàn phím và trạng thái lỗi/rỗng/đang tải hoạt động.

---

## Verification

**Backend** (`cd backend`):
```bash
pnpm build && pnpm test
```
Chạy migration index một lần rồi khởi động API; mở Swagger `http://localhost:3000/api/docs` — kiểm nhóm tag mới `Admission Cycles` và nhóm `Student Applications` đã đổi đường dẫn.

Kịch bản end-to-end thủ công (tài khoản demo `Demo@123`, seed bằng `database/run/seed-demo-accounts.mongosh.js`):
1. Đăng nhập `MAJOR_HEAD` → `POST /program-cycles` cho một chương trình `ACTIVE` với version bộ tiêu chí đã PUBLISHED → `PATCH /:id/status` sang `OPEN`.
2. Tạo tiếp **đợt 2 cùng chương trình, cùng năm học** → xác nhận `roundNumber = 2` và không lỗi trùng index.
3. Đăng nhập `STUDENT` **đúng ngành** → `GET /student/admission-cycles` thấy cả 2 đợt. Đăng nhập SV **khác ngành** → không thấy đợt nào.
4. SV lấy prefill → `PUT /student/applications/:cycleId/draft` kèm `applicationForm` + selections → `POST .../submit`.
5. Kiểm tra `applications` trong Mongo: `studentProfileSnapshot` đã được đóng băng, `scoringRuleSetVersionId` khác `null`, thành tích đã chuyển `PENDING`.
6. SV thử nộp vào đợt 2 cùng chương trình → nhận `409 APPLICATION_ALREADY_EXISTS_IN_PROGRAM`.
7. Cán bộ khoa `POST /program-cycles/:id/paper-applications` cho một SV khác → hồ sơ `SUBMITTED` với `submissionMethod: 'PAPER'`, `recordedByUserId` đã ghi.
8. `DELETE /program-cycles/:id` trên đợt đã có hồ sơ → `409 CYCLE_DELETE_BLOCKED`.

**Frontend** (`cd frontend`, bắt buộc theo `AGENTS.md`):
```bash
pnpm exec tsc --noEmit && pnpm build
```
Cả hai phải chạy sạch. Không tự khởi động dev server — người dùng tự chạy ứng dụng.