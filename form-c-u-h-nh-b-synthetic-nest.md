# Gộp bộ tiêu chí và form ứng tuyển thành một

## Context

Form cấu hình tiêu chí hiện chia hai nhánh **Hệ thống định nghĩa sẵn** / **Tự định nghĩa**
(`scoring-criterion-form.tsx:152`, phân biệt bằng `criterionTypeCode != null`). Nhánh hệ thống có 8 loại
cứng trong `backend/src/scoring/criterion-catalog.ts:30-215`, mỗi loại một editor riêng (~8.600 dòng UI).
Sau khi định nghĩa cách chấm, người dùng còn phải định nghĩa **loại thành tích** riêng để sinh form nhận
dữ liệu — đúng chỗ bị lặp công đoạn.

Khảo sát cho thấy sự lặp nghiêm trọng hơn nhiều so với cảm nhận ban đầu:

| Vấn đề | Bằng chứng |
|---|---|
| **Form sinh viên không dùng `inputSchema`** | Backend lưu và trả `criterion.inputSchema` đầy đủ, nhưng `achievement-form.tsx:317-329` lại dựng form từ `AchievementType.attributesSchema`, và `:177-181` fallback về `achievementTypes[0]`. Tab "Xem form sinh viên" đang **hiển thị sai** với mọi tiêu chí hệ thống. Đây là gốc của bad request. |
| **Mapping tiêu chí→loại thành tích lặp 4 nơi** | `system-criterion-fields.ts:3-140`, `scoring.service.ts:2549-2577`, `scoring.service.ts:98-107`, `achievement-selector.tsx:368-428` |
| **Engine chấm điểm lặp 2 nơi** | `applications-view.tsx:503-706` và `admission-cycle-detail-view.tsx:450-690` tự tính GPA/tín chỉ/đào tạo client-side rồi POST lên; backend chỉ ghi đè phần custom → lệch điểm reviewer ↔ engine |
| **Editor trường dữ liệu lặp 3 nơi** | `custom-criterion-fields-editor.tsx` (chuẩn), `standard-achievement-workspace.tsx:81-95`, `language-form-tab.tsx:55` |
| **Sửa tiêu chí làm mất form** | Modal chỉ dùng để **thêm** (`scoring-criteria-view.tsx:686`); sửa đi đường inline `scoring-criterion-card.tsx` qua `getMetricDraft` — không mang `inputDefinition` |
| **Rò rỉ loại thành tích nội bộ** | `achievements.service.ts:413-416 listTypes` không lọc, nên mọi `CUSTOM_<uuid>` sinh tự động lọt vào dropdown của sinh viên |
| **`weight` và `fallbackScore` là code chết** | Lưu trong `scoring-criteria.schema.ts:39-42`, engine không bao giờ đọc |

**Kết quả mong muốn:** một tiêu chí **chính là** form của nó. Người dùng đặt tên, đánh dấu bắt buộc, thêm
từng trường, chọn kiểu dữ liệu, tích "dùng trường này để chấm điểm" rồi cấu hình mức điểm ngay tại chỗ —
và thấy ngay form sinh viên bên cạnh. Admin tạo **tiêu chí mẫu**, người dùng chọn mẫu rồi sửa tự do.

---

## Quyết định đã chốt

| # | Quyết định |
|---|---|
| 1 | **Bỏ hoàn toàn** nhánh SYSTEM/CUSTOM. 8 loại cũ thành mẫu do admin quản lý. |
| 2 | Ba cách chấm mỗi trường: **TIERS** (bậc thang), **LINEAR** (tuyến tính), **MATRIX** (ma trận 2 chiều). |
| 3 | **DB reset được** — không viết code tương thích ngược, không migration. |
| 4 | Full-stack: builder + form sinh viên + engine + dọn code chết. |
| 5 | **Xoá engine client-side của reviewer** trong đợt này. |
| 6 | Xoá UI `language-certificate-workspace`, **giữ** `language-normalization.service.ts` và `previewNormalization`. |
| 7 | Thêm cờ **`disqualifyIfUnmatched`** cho luật loại trực tiếp (nợ quá N tín chỉ → trượt). |

Mặc định tôi tự chốt: cảnh báo (không chặn lưu) khi điểm tối đa lý thuyết ≠ điểm khai báo; `weight` nhân
**sau** khi kẹp trần (khớp chú thích sẵn có ở `scoring-rule-fields.tsx:50`); bỏ `EXACT_VALUE` (không nơi nào
tạo ra nó); chấp nhận 2 bản engine FE/BE cho bộ mô phỏng, ghi comment tham chiếu chéo; xoá 2 trang redirect
`achievements/types` và `achievements/language-normalization`.

---

## Mô hình dữ liệu mới

### Bỏ collection `scoring_rules`, nhúng cấu hình chấm vào tiêu chí

Lý do: builder mới là **theo từng trường**, nên `groups[]` khoá theo `fieldKey` làm state React và document
Mongo trùng hình dạng — không còn phải đoán "trường này đang chấm kiểu gì" như `getMetricKind`
(`scoring-rule-dispatcher.tsx:37-75`). `ScoringValidatorService` nhận DTO chứ không đọc Mongo
(`scoring-validator.service.ts:14`) nên vẫn chạy nguyên. Việc nhúng xoá luôn cơ chế `rulesSourceCriterionId`
(~200 dòng) — vốn có bẫy: sửa luật ở tiêu chí gốc làm đổi mọi bản sao.

Thêm vào `backend/src/scoring/scoring.types.ts`:

```ts
type ScoringMethod = 'TIERS' | 'LINEAR' | 'MATRIX';

type TierRule   = { min?, minInclusive?, max?, maxInclusive?, optionValue?, score };  // score CÓ THỂ âm
type LinearRule = { threshold, baseScore, unitSize, pointsPerUnit, cap? };
type MatrixAxis = { optionValue? } | { min?, minInclusive?, max?, maxInclusive? };
type MatrixCell = { row: MatrixAxis; column: MatrixAxis; score };

type ScoringGroup = {
  id: string;                      // uuidv7, ổn định để scoreBreakdown.details tham chiếu
  label?: string;
  method: ScoringMethod;
  fieldKey: string;                // BẮT BUỘC tồn tại trong criterion.inputSchema[].key
  secondaryFieldKey?: string | null;   // chỉ MATRIX
  tiers?: TierRule[];
  linear?: LinearRule | null;
  matrix?: MatrixCell[];
  disqualifyIfUnmatched?: boolean; // không khớp mức nào → loại hồ sơ
};
```

Hai bất biến do validator đảm bảo, khiến engine đơn giản: **trong một nhóm chỉ khớp tối đa một dòng**
(khoảng số rời nhau, lựa chọn không trùng, ô ma trận không trùng `(row, column)`); và **`mapsTo` bị xoá** —
nhóm gắn thẳng vào `field.key`. `mapsTo` chỉ tồn tại để bắc cầu sang các metric code cứng, mà chúng sắp bị xoá.

### Sửa `scoring-criteria.schema.ts`

- **Thêm** `scoring: CriterionScoringConfig` (`{ groups: [] }`), `templateCode: string | null`.
- **Xoá** `gpaConfig:49`, `creditConfig:58`, `professionalTrainingConfig:70`, `rulesContentHash`,
  `rulesSourceCriterionId`, `categoryCode`, `criterionTypeCode`, và index riêng phần ở `:92-98`
  (hai tiêu chí giờ được phép cùng sinh ra từ một mẫu). **Giữ** index `{versionId, code}` ở `:91`.

### Collection mới `criterion_templates`

Thay **cả** `criterion-catalog.ts` **lẫn** cơ chế `isCriterionDefinition` trên `achievement_types`:

```
_id, code (unique), name, description, category: 'ACADEMIC'|'PERSONAL_ACHIEVEMENT'|'OTHER',
isSystem, publicationScope, ownerUserId, majorCode, facultyCode,
maxScore, weight, fallbackScore, isMandatory,
inputSchema: AchievementAttributeField[], scoring: { groups: ScoringGroup[] },
createdByUserId, deletedAt, createdAt, updatedAt
```

Routes thay cho `GET /scoring/criterion-catalog`, `GET|PUT /scoring/definitions`:

| Route | Quyền |
|---|---|
| `GET /scoring/criterion-templates` (+ `/:id`) | như quyền catalog hiện tại ở `scoring.controller.ts:53`; lọc bằng `criterionDefinitionScopeFilter` (`scoring.service.ts:2400-2409`) `$or` thêm `{ isSystem: true }`, kèm `{ deletedAt: null }` |
| `POST /scoring/criterion-templates` | `MAJOR_HEAD`, `KSTN_PROGRAM_COORDINATOR`, `SYSTEM_ADMINISTRATOR`. `isSystem` **ép** `false` trừ khi là `SYSTEM_ADMINISTRATOR` — chốt phía server, không tin DTO |
| `PUT` / `DELETE (mềm)` | chỉ người tạo; `SYSTEM_ADMINISTRATOR` sửa được `isSystem:true`. Dùng lại kiểm tra sở hữu của `updateCriterionDefinition:185` |

RBAC dùng lại resource `CRITERIA` sẵn có (`backend/src/auth/rbac.types.ts:78-112`) — không thêm mã quyền mới.

---

## Thuật toán chấm điểm

Module thuần mới `backend/src/scoring/criterion-scoring.ts` — **không DI**, chỉ hàm export, để cả
`ScoringModule` và `AchievementsModule` import mà không tạo vòng phụ thuộc.

```
evaluateGroup(group, inputSchema, attributes) -> { matched, score, detail, disqualified }
  field = inputSchema.find(f => f.key === group.fieldKey)
  v = attributes[field.key];  rỗng/undefined/null -> unmatched

  TIERS + number  : n = Number(v); tier = tiers.find(t => inRange(n, t))    // min/max null = ±∞
  TIERS + select  : tier = tiers.find(t => norm(t.optionValue) === norm(v)) // trim().toLocaleUpperCase('vi')
  LINEAR          : n < threshold -> unmatched
                    steps = floor((n - threshold) / unitSize + 1e-9)
                    score = min(baseScore + steps * pointsPerUnit, cap ?? +∞)
  MATRIX          : cần cả v và v2; cell = matrix.find(c => axisMatch(c.row, v) && axisMatch(c.column, v2))

  không khớp && group.disqualifyIfUnmatched -> { disqualified: true }

scoreAchievement(criterion, achievement)
  results = criterion.scoring.groups.map(evaluateGroup)
  nếu bất kỳ result.disqualified -> { raw: 0, disqualified: true, details }
  matched = results.filter(matched)
  matched rỗng -> { raw: criterion.fallbackScore, fellBack: true }
  raw = clamp(sum(matched.score), 0, criterion.maxScore)        // KẸP TRẦN TRƯỚC, rồi mới nhân trọng số

scoreCriterion(criterion, approvedAchievements)
  không có thành tích -> raw = fallbackScore, sourceAchievementId = null
  ngược lại -> best = argmax(raw), hoà thì lấy createdAt sớm nhất
  score = round4(raw * criterion.weight)
  -> { criterionId, criterionCode, criterionName, rawScore, weight, score,
       maxScore, maxWeightedScore, isAutoScored, fellBack, disqualified, sourceAchievementId, details }

theoreticalMaxScore(criterion) -> number | null      // null = không giới hạn
  TIERS/MATRIX -> max(0, max(score))
  LINEAR       -> cap ?? (field.validation.max != null && pointsPerUnit > 0
                          ? baseScore + floor((validation.max - threshold)/unitSize)*pointsPerUnit
                          : null)                    // null lan ra -> cả tiêu chí không giới hạn
```

Ba điểm cần nêu rõ trong UI: các **nhóm cộng dồn**; các **dòng trong một nhóm loại trừ nhau**; nhiều
**thành tích thì lấy cái cao nhất**. `theoreticalMaxScore` trả `null` chính là thứ kích hoạt cảnh báo
"không giới hạn — hãy đặt trần hoặc giới hạn tối đa cho trường số", thay cho phép màu `derivedMaxScore`
đang ẩn ở `scoring-criterion-card.tsx:100-130`.

---

## 8 mẫu hệ thống

Seed bằng `OnModuleInit` + `bulkWrite` upsert theo `code` (mẫu có sẵn ở `roles.service.ts:50-66`).
Dùng `$setOnInsert` cho phần `scoring` để admin sửa xong không bị ghi đè khi khởi động lại.

| Mẫu | Trường | Nhóm chấm |
|---|---|---|
| **GPA** (4đ) | `GPA` số `{min:0,max:4,step:0.01}` | LINEAR `{threshold:3.2, baseScore:1, unitSize:0.1, pointsPerUnit:0.25, cap:4}` |
| **CONDUCT_SCORE** (2đ) | `CONDUCT_SCORE` số `{0..100,integer}` | TIERS `[90,100]→2`, `[80,90)→1`, `[70,80)→0.5` |
| **CREDIT_REGULATION** (2đ) | `CREDITS_PASSED`, `CREDITS_FAILED` số | TIERS passed `[30,60)→1`, `[60,∞)→2`; TIERS failed `[0,1)→0`, `[1,4)→-1`, `[4,∞)→-5` **+ `disqualifyIfUnmatched`** |
| **PROFESSIONAL_TRAINING** (1đ) | `TRAINING_HOURS` số; `TRAINING_TYPE` select | TIERS giờ `[30,60)→0.5`, `[60,∞)→1` |
| **FOREIGN_LANGUAGE_CERTIFICATE** (2đ) | `CERTIFICATE_TYPE` select `[IELTS, TOEIC, TOEFL iBT, VSTEP]`; `CERTIFICATE_SCORE` số | MATRIX loại × khoảng điểm — IELTS `[5.5,6.5)→1 / [6.5,7.5)→1.5 / [7.5,∞)→2`; TOEIC `[600,750)→1 / …`; TOEFL `[60,80)→1 / …`; VSTEP `[5,6)→1 / …` |
| **SCIENTIFIC_PUBLICATION** (3đ) | `PUBLICATION_RANK` select; `AUTHOR_ROLE` select | 2 nhóm TIERS cộng dồn: hạng `2/1.5/1/0.75/0.5`; vai trò `1/1/0.5` |
| **COMPETITION_AWARD** (3đ) | `AWARD_LEVEL` select 4 mức; `AWARD_RANK` select 4 hạng | MATRIX 4×4, Quốc tế×Nhất `3` … Trường×KK `0.25` |
| **EXTRACURRICULAR_ACTIVITY** (1đ) | `ACTIVITY_TYPE`, `ACTIVITY_LEVEL` select | TIERS theo cấp `1 / 0.5 / 0.25` |

LINEAR là tổng quát hoá đúng của `gpaConfig`: `minimumGpa→threshold`, `gpaIncrement→unitSize`,
`pointsPerIncrement→pointsPerUnit`, `calculateGpaMaximumScore:3218→cap`. Trường `scale: 4|10` biến mất vì
nó chỉ để ép `maximumGpa === scale` (`validateGpaConfig:2741`) — giờ là `field.validation.max`.

**Hai thứ không bảo toàn được 1-1, cần biết trước:**

- `professionalTrainingConfig.allowOnline/allowOffline` không phải điểm mà là **điều kiện hợp lệ**. Mô hình
  đúng: bỏ luôn giá trị không cho phép khỏi `options` của `TRAINING_TYPE` — sinh viên không khai được, rõ
  hơn là âm thầm cho 0 điểm.
- TOEIC 4 kỹ năng (Nghe/Đọc/Nói/Viết, trần 495/495/200/200) là bộ 4 ngưỡng, ma trận chỉ có 2 trục. Seed dùng
  một trường "TOEIC 4 kỹ năng — tổng"; ai cần tách 4 kỹ năng thì tự thêm 4 trường số + 4 nhóm TIERS trong
  builder.

---

## Giao diện builder

Một component duy nhất cho **cả tạo lẫn sửa** — đây là điều kiện để form không bị mất khi sửa.
Bố cục `grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(380px,420px)]`:

**Cột trái** — ba thẻ `rounded-xl border border-[#c4c6d2] bg-white p-5` xếp dọc:
1. **Thông tin tiêu chí** — tên, mô tả, `isMandatory`, và `maxScore` / `weight` / `fallbackScore` trong
   `grid gap-4 sm:grid-cols-3` dùng `Field` + `NumberInput` + `WeightField` sẵn có.
2. **Thông tin sinh viên cần nộp** — `CustomCriterionFieldsEditor`, và **`CriterionScoringGroupEditor` render
   ngay bên dưới từng trường được tích chấm điểm** (không tách thành mục riêng — chính chỗ này khiến nó cảm
   giác là một thứ liền mạch chứ không phải hai công đoạn).
3. **Chấm điểm kết hợp 2 trường (ma trận)** — mục thu gọn, "+ Thêm bảng ma trận", hai ô chọn trường.

**Cột phải** — `CriterionStudentFormPreview` `sticky top-4`, **luôn hiện**, không còn là tab ẩn. Kèm dải
"Điểm tối đa lý thuyết: X — Điểm tối đa khai báo: Y"; lệch thì hiện chú ý màu hổ phách
`border-[#e7c76b] bg-[#fff9e8]` (mẫu đã có ở `scoring-criterion-form.tsx:729-734`); X là `null` thì ghi
"không giới hạn".

**Thanh trên** — "Bắt đầu từ mẫu" (mở bộ chọn mẫu) khi tạo mới; "Lưu thành mẫu" cho ai có `canCreate('CRITERIA')`.

**Chọn cách chấm** — pill 3 nút `role="radio"` (`Bậc thang` / `Tuyến tính` / `Ma trận 2 chiều`), đúng mẫu
đã dùng ở `scoring-criterion-form.tsx:599-622`. Thân nhóm đổi theo phương pháp:
- *TIERS/số* — dùng lại nguyên markup dòng khoảng ở `custom-criterion-rules-editor.tsx:218-271`. Khác biệt:
  min/max để trống = ±∞, và ô điểm **bỏ `min="0"`** để nhập được điểm âm (`:296`).
- *TIERS/lựa chọn* — **tự sinh sẵn một dòng cho mỗi `field.options`**, chỉ còn ô điểm. Đây là cải thiện lớn
  nhất so với `custom-criterion-rules-editor.tsx:274-290` đang bắt chọn lại option cho từng dòng.
- *LINEAR* — 4 ô (Mốc bắt đầu / Điểm tại mốc / Mỗi bước tăng / Điểm cộng mỗi bước) + `cap` tuỳ chọn, kèm câu
  mô tả sống: *"Từ 3.2 được 1 điểm; mỗi 0.1 GPA tăng thêm +0.25 điểm; tối đa 4 điểm."*
- *MATRIX* — lưới thật: hàng = options trường 1, cột = options trường 2 (hoặc dải số), mỗi ô một input số.
  Cuộn ngang trong `overflow-x-auto`, cột đầu `sticky`.

**Responsive** (bắt buộc theo `DESIGN.md`): dưới `lg` cột phải thu lại, header mọc nút `Eye` mở xem trước
toàn màn dùng lại vỏ `criterion-preview-dialog.tsx:28-74`. Mobile: lưới ma trận đổi thành accordion xếp chồng.
Ô "Dùng trường này để chấm điểm" là `<input type="checkbox">` thật, có `focus-visible:ring-3
focus-visible:ring-[#395ca5]/20` và icon lucide — không dùng ký tự "✓" làm nút.

---

## Các bước triển khai

Mỗi bước kết thúc ở trạng thái build được, trừ khối đánh dấu **[nguyên khối]**.

### Giai đoạn 1 — Hợp đồng & schema backend

1. `scoring.types.ts` — thêm `ScoringMethod`, `TierRule`, `LinearRule`, `MatrixAxis`, `MatrixCell`,
   `ScoringGroup`, `CriterionScoringConfig`, `CriterionTemplateResponse`, `CriterionScoreBreakdownRow`.
   Giữ nguyên export cũ tạm thời.
2. `scoring-criteria.schema.ts` — thêm `scoring`, `templateCode`; bỏ index riêng phần `:92-98`.
3. Mới: `scoring/schemas/criterion-template.schema.ts`; đăng ký ở `scoring.module.ts:38-52`.
4. `achievement-type.schema.ts` — thêm `isCriterionLocal: boolean` (chưa xoá field cũ).
5. Mới: `scoring/criterion-scoring.ts` — engine thuần ở trên + `theoreticalMaxScore`. Chưa ai import.

### Giai đoạn 2 — DTO, validator, service **[nguyên khối, bước 6-10]**

6. Mới `dto/scoring-group.dto.ts`. `score` là `@IsNumber({maxDecimalPlaces:4})` **bỏ `@Min(0)`** —
   `scoring-rule.dto.ts:49` hiện chặn số âm nên điểm phạt tín chỉ chưa bao giờ biểu diễn được.
   `ArrayMaxSize(60)` cho `tiers`/`matrix`, `ArrayMaxSize(12)` cho `groups`.
7. Viết lại `dto/criterion.dto.ts` còn `{ code?, name, description, maxScore, weight?, fallbackScore,
   isMandatory?, templateCode?, inputDefinition: { fields }, scoring: { groups } }`. Xoá 3 config DTO
   (`:21`, `:52`, `:91`), `UpdateCriterionDefinitionDto:137`, `categoryCode:165`, `criterionTypeCode:171`,
   `rules:232`. Mới `dto/criterion-template.dto.ts`.
8. Viết lại `scoring-validator.service.ts` — giữ nguyên chữ ký công khai, thân duyệt `dto.scoring.groups`:
   `fieldKey`/`secondaryFieldKey` phải tồn tại; TIERS trên `number` cần khoảng, trên `select` cần
   `optionValue ∈ field.options`, các kiểu `text`/`date`/`textarea` **không được** chấm điểm; LINEAR cần
   `number` + `unitSize > 0` + `cap >= baseScore`; MATRIX cần 2 trường khác nhau, ≥1 ô, không trùng
   `(row,column)`. Dùng lại quét chồng lấn `:92-123` nhưng theo nhóm, và **hạ kiểm tra "gap" xuống mức cảnh
   báo** (cấu hình hợp lệ có thể chỉ có `[90,100]` mà không có gì dưới 70). Thêm `0 <= fallbackScore <= maxScore`.
9. `scoring.service.ts` — nhát cắt lớn. Xoá `criteriaProfileModel:124-132`,
   `SYSTEM_ACHIEVEMENT_TYPE_CODES:98-107`, `getCriterionCatalog:163`, `listCriterionDefinitions:175`,
   `updateCriterionDefinition:185`, `systemInputSchema:2549`, `validateRulesForInput:2579`,
   `validateGpaConfig:2732`, `validateCreditConfig:2953`, `validateProfessionalTrainingConfig:2977`,
   `normalizeCriterionForDefinition:2998`, `validateScientificPublicationConfig:3054`,
   `validateForeignLanguageConfig:3100`, `calculateGpaMaximumScore:3218`, `resolveSystemCriteria:3240`,
   `insertRules:3273`, `computeRulesContentHash:3401`, `deleteCriteriaWithOwnershipTransfer:3436`,
   `mapRule:3579`. `createRuleSet:1174` bỏ `:1176-1188`, `:1210-1226`, `:1260-1276`.
   `resolveCriterionInput:2411` rút gọn: luôn tạo type nội bộ `isCriterionLocal:true`; khi sửa mà schema
   giống hệt (`sameInputSchema:2511`) thì giữ `achievementTypeId` cũ, khác thì mint type mới để thành tích
   đã nộp vẫn validate được theo schema của chính nó. `criterionFields:2602` bỏ 3 nhánh config và bậc thang
   suy ra maxScore `:2615-2622`. `createCriterionSnapshot:3300` thành deep clone. `mapCriterion:3552` trả
   thêm `inputSchema`, `scoring`, `templateCode`, `theoreticalMaxScore`.
10. Mới `criterion-template.service.ts` (seed 8 mẫu) + `criterion-template.controller.ts`.
    Xoá `criterion-catalog.ts`, `schemas/scoring-rule.schema.ts`, `dto/scoring-rule.dto.ts`;
    gỡ `ScoringRuleEntity` khỏi `scoring.module.ts:42` và `achievements.module.ts:102`;
    gỡ route catalog/definitions khỏi `scoring.controller.ts:52-72`.

### Giai đoạn 3 — Khép vòng backend

11. `achievements.service.ts`: `listTypes:413` lọc `{ isCriterionLocal: { $ne: true } }`;
    `calculateCustomCriterionScores:2999` → `calculateCriterionScores`, **bỏ lọc `criterionTypeCode: null`**
    để mọi tiêu chí đều tự chấm, uỷ quyền cho `criterion-scoring.ts`; xoá `scoreCustomAchievement:3047-3109`;
    `updateApplicationStatus:2953-2985` lấy `scoreBreakdown` hoàn toàn từ engine, chỉ nhận dòng thủ công khi
    reviewer đánh dấu `isAutoScored:false`; `getApplicationDetails:2712` trả thêm `computedBreakdown`;
    `mapActiveCycle:2275-2296` bỏ nhánh config ở `:2277-2283`; `saveApplicationDraft:2018-2040` bỏ
    `!criterion.criterionTypeCode &&` — giờ **mọi** tiêu chí đều ghim `achievementTypeId`.
12. `achievement-type.schema.ts` xoá `isCriterionDefinition:38`, `publicationScope:41`, `majorCode:44`,
    `facultyCode:47`, `createdByUserId:50` và index `:65`. `update-application-decision.dto.ts:25-26` thay
    `Array<Record<string, unknown>>` bằng `ScoreBreakdownRowDto[]` có validate lồng.
    `application.schema.ts:85-86` gán kiểu `CriterionScoreBreakdownRow[]`.
13. Sửa `scoring.reuse.spec.ts:160` (đang assert `ruleModel.find`).

### Giai đoạn 4 — Hợp đồng frontend

14. `scoring.types.ts` — mirror kiểu mới; xoá `RuleType:3`, `ScoringRuleInput:31`, `GpaIncrementConfig:102`,
    `CreditRegulationConfig:111`, `ProfessionalTrainingConfig:121`, `CriterionTypeDefinition:138`,
    `CriterionDefinition:286`; bỏ `categoryCode`/`criterionTypeCode`; `inputSchema` thành **bắt buộc**.
15. `scoring.api.ts` / `scoring.queries.ts` — xoá `getCriterionCatalog:24`, `listCriterionDefinitions:28`,
    `updateCriterionDefinition:32` và query keys tương ứng; thêm bộ CRUD `criterionTemplates`.

### Giai đoạn 5 — Builder

16. Chuyển `scoring-rules/shared/scoring-rule-fields.tsx` → `components/shared/criterion-form-fields.tsx`
    nguyên vẹn (chỉ re-export `form-field`/`input` + `NumberInput`/`WeightField`), để xoá cả cây
    `scoring-rules/` trong một nhát.
17. **Mới** `criterion/criterion-scoring-group-editor.tsx` (~450 dòng) — như mô tả ở trên.
18. **Tiến hoá** `criterion/custom-criterion-fields-editor.tsx` (giữ file, đây là bản chuẩn): xoá
    `isSystemMode`/`protectedKeys` (`:66,69,99,157,236,274,286,311,330,434,487`), xoá `mapsTo`
    (`:126,232,247,253,268,275,312`), đổi `onToggleScoringField(key, enabled)` →
    `onScoringChange(key, method | null)` để tích xong chọn ngay TIERS/LINEAR. Giữ nguyên `slugifyKey:28`,
    `generateUniqueKey:44`, `FIELD_TYPE_LABELS:56`, hàng thao tác `:310-388`, modal ràng buộc `:392-599`.
19. **Viết lại** `criterion/scoring-criterion-form.tsx` (1.211 → ~600 dòng) — bố cục ở trên. Xoá
    `criterionBranch:152`, bộ chuyển nhánh `:660-705`, toàn bộ nhánh SYSTEM `:707-985`, `HierarchyTrail:1173`,
    8 biến `is*Criterion` `:189-196`, `criterionForValidation:210-250`, `selectCategory:346`,
    `selectCriterionType:362-418`, `patchRule:420`, hai nhánh `submit:459-559`.
20. **Mới** `criterion/criterion-template-picker.tsx` (~200 dòng), thay
    `custom-definition-library-modal.tsx` + `system-template-detail-dialog.tsx`. Dùng lại markup thẻ/tìm
    kiếm/badge phạm vi ở `scoring-definitions-library-view.tsx:41-62`. Chọn mẫu = **sao chép** vào state và
    ghi `templateCode`, không phải liên kết sống.
21. `scoring-criterion-card.tsx` (525 → ~180 dòng) — xoá toàn bộ đường sửa inline (`getMetricDraft:80`,
    `derivedMaxScore:100-130`, `handleSave:132-243`, `CriterionConfigurationDetails:440-497`,
    `ScoringRuleInspector:513`). Nút "Chỉnh sửa" `:395` mở **cùng** dialog builder. Thân thẻ thành tóm tắt
    chỉ đọc + `criterion-scoring-summary.tsx` mới (~120 dòng).
22. `scoring-criteria-view.tsx` — đổi cổng `:686` từ `showForm && isDraft && !editing` thành
    `(showForm || editing) && isDraft`, truyền `criterion={editing}`. Xoá `toSystemTemplateCriterion:88`
    (và 3 bản chết còn lại ở `scoring-criteria-subviews.tsx:132`,
    `scoring-criterion-score-example.tsx:29`, `metric-inspectors.tsx:165`), `metricLabels:69`.
23. `scoring-criterion-score-example.tsx` (439 → ~200 dòng) — bộ mô phỏng thật: render `inputSchema`, chạy
    bản port `frontend/src/features/scoring/utils/criterion-scoring.ts`, hiện `raw → kẹp trần → × trọng số →
    điểm cuối`. Ghi comment tham chiếu chéo ở **cả hai** file port.
24. `scoring-definitions-library-view.tsx` → thành màn **quản lý mẫu tiêu chí** (giữ tab `?tab=definitions`,
    đổi tên "Thư viện mẫu tiêu chí"). Modal sửa nhúng thêm `CriterionScoringGroupEditor`.
    `reusable-criterion-card.tsx:192` thay `ScoringRuleInspector` bằng `CriterionScoringSummary`.

### Giai đoạn 6 — Khép vòng sinh viên & reviewer

25. `achievement-form.tsx` — thêm prop `criterion?: { achievementTypeId, inputSchema, name, description?,
    isMandatory? }`. `selectedInitialType:177-181` **bỏ fallback `achievementTypes[0]?.id`**.
    `activeSchema:317-329` và `dynamicResolver:200-230`: có `criterion` thì dùng `criterion.inputSchema`.
    Dropdown loại ở `:750` khoá lại thành dòng chỉ đọc. Giữ nhánh `typeCode` `:503-598` cho luồng khai báo
    thành tích độc lập (7 loại seed vẫn là loại khai báo thật).
26. `achievement-selector.tsx` — xoá `CRITERION_TYPE_MAPPING:45-58`, thang đoán
    `isAchievementMatchingCriterion:60-329`, `defaultTypeId:368-428`. So khớp thành
    `a.achievementType?.id === criterion.achievementTypeId`. Truyền `criterion` xuống `AchievementForm:845`.
27. Xoá engine client-side: `applications-view.tsx:472-731` và `admission-cycle-detail-view.tsx:450-690` —
    xoá thân hai `useMemo`, tiêu thụ `detail.computedBreakdown` từ bước 11. **Giữ** công tắc
    "Tự động / Thủ công" mỗi tiêu chí (`applications-view.tsx:481`) và ô nhập điểm thủ công; khi thủ công thì
    POST dòng đó với `isAutoScored:false`.

---

## Danh sách xoá

**Frontend (~8.600 dòng):** cả cây `features/scoring/components/scoring-rules/**` **trừ**
`shared/scoring-rule-fields.tsx` đã chuyển ở bước 16 — `inspectors/metric-inspectors.tsx` (2.765),
`metrics/achievement/foreign-language-metric.tsx` (1.710), `scientific-publication-metric.tsx` (858),
`competition-award-metric.tsx` (479), `extracurricular-metric.tsx` (393), `metrics/standard/*` (319),
`metrics/academic/*` (923), `scoring-rule-dispatcher.tsx` + test (246).
Cộng: `utils/system-criterion-fields.ts` (149), `dialogs/custom-definition-library-modal.tsx` (212),
`dialogs/system-template-detail-dialog.tsx` (144), `achievement-types-management.tsx` (558),
`language-normalization-management.tsx` (7), `workspaces/standard-achievement-workspace.tsx` (794),
`workspaces/language-certificate-workspace/**` (2.585 — theo quyết định #6),
`programs/components/criteria-profile-detail-dialog.tsx` + `CriteriaProfileDetail` trong
`programs.types.ts:28-45` + `getCriteriaProfile(s)` trong `programs.api.ts:21-28`,
và 2 trang redirect `achievements/types/page.tsx`, `achievements/language-normalization/page.tsx`.

**Backend (~1.300 dòng):** `criterion-catalog.ts` (221), `schemas/scoring-rule.schema.ts` (41),
`dto/scoring-rule.dto.ts` (51), ~25 thành viên của `scoring.service.ts` liệt kê ở bước 9,
các kiểu chết trong `scoring.types.ts` (`RULE_TYPES:4`, `CriterionCatalogResponse:93`,
`GpaIncrementConfigResponse:65`, `CreditRegulationConfigResponse:74`,
`ProfessionalTrainingConfigResponse:84`, `CriterionDefinitionResponse:217`),
`scoring-criteria.schema.ts:48-83`, `achievement-type.schema.ts:38-51`,
`create-rule-set.dto.ts:70,78`, `achievements.service.ts:3047-3109` + injection `:344-345`,
và `database/migrate-scoring-rules-dedup.ts` cùng script `migrate:scoring-rule-snapshots` trong `package.json`.

**Giữ lại:** `language-normalization.service.ts` (1.030) và `previewNormalization` mà
`achievement-form.tsx:351-425` đang gọi — theo quyết định #6, chỉ xoá UI quản trị.

---

## Kiểm chứng

Sau mỗi giai đoạn (theo `frontend/AGENTS.md` — không chạy unit/e2e/lint trừ khi được yêu cầu, không tự khởi
động dev server):

```bash
cd backend && pnpm exec tsc --noEmit && pnpm build
```

```bash
cd frontend && pnpm exec tsc --noEmit && pnpm build
```

**Kịch bản đầu-cuối thủ công** (chụp màn hình làm bằng chứng):

1. Reset DB, khởi động backend → `criterion_templates` có đúng 8 bản ghi `isSystem:true`.
2. MAJOR_HEAD: tạo bộ tiêu chí → "Thêm tiêu chí" → "Bắt đầu từ mẫu" → **GPA** → editor LINEAR hiện
   `3.2 / 1 / 0.1 / 0.25`, khung phải hiện 1 trường số, điểm tối đa lý thuyết `4` khớp điểm khai báo.
3. Sửa: đổi mốc thành 3.0, thêm trường "Học kỳ" (select), tích chấm TIERS. Lưu, **mở lại bằng "Chỉnh sửa" và
   xác nhận cả 2 trường lẫn 2 nhóm quay về nguyên vẹn** — đây chính là lỗi ở `scoring-criteria-view.tsx:686`.
4. Thêm tiêu chí từ mẫu **COMPETITION_AWARD** → lưới ma trận 4×4 render đúng, sửa 1 ô và lưu được.
5. Tạo tiêu chí từ đầu (select + TIERS) → "Lưu thành mẫu" → xuất hiện trong bộ chọn mẫu đúng phạm vi ngành.
6. Publish version, gắn vào một đợt xét.
7. SINH VIÊN: mở đợt xét — thẻ tiêu chí hiện **đúng các trường như khung xem trước ở bước 2**, dropdown loại
   bị khoá, nộp **không 400**. Dropdown ở `/dashboard/achievements` **không còn** mục `CUSTOM_*` nào.
8. REVIEWER: duyệt thành tích, mở hồ sơ — điểm tự động khớp với bộ mô phỏng trong builder cho cùng đầu vào,
   và khớp `application.scoreBreakdown` sau khi lưu.
9. Điểm âm: CREDIT_REGULATION khai 5 tín chỉ nợ → tiêu chí sàn ở 0, không âm.
10. Loại trực tiếp: khai 6 tín chỉ nợ với nhóm có `disqualifyIfUnmatched` → hồ sơ bị đánh dấu loại, reviewer
    thấy lý do.
11. Fallback: tiêu chí không có thành tích nào → ra đúng `fallbackScore`, không phải 0 do vô tình.
12. Trọng số: tiêu chí 3 điểm, trọng số 2, đạt tối đa → breakdown hiện `rawScore 3, weight 2, score 6`.
    **Lưu ý:** thanh tổng `criteria-summary-sticky-bar.tsx:66` phải đổi sang cộng `maxScore × weight`.
13. Responsive: builder ở 1440 / 768 / 375px — khung xem trước, lưới ma trận, thẻ trường.
