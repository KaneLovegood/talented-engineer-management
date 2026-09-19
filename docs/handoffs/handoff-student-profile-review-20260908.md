# Bàn giao: Tách quản lý chương trình và xét duyệt hồ sơ sinh viên

**Ngày:** 2026-09-08 · **Nhánh:** `feat/rework-creating-program`
**Giai đoạn CODE (Claude Opus) đã hoàn tất.** Tài liệu này mô tả những gì đã triển khai để chuyển sang **GPT-5.6 Sol — REVIEW + TEST**.

---

## 1. Hợp đồng API đã thay đổi

| Endpoint | Thay đổi |
|---|---|
| `POST /programs` | Bỏ `scoringRuleSetVersionIds` và `totalKstnYears` khỏi body. Response `version` chỉ còn `{ id, versionCode }`. |
| `GET /programs/creation-options` | Bỏ `scoringRuleSetVersions`. |
| `GET /programs` | Bỏ `scoringRuleSetCount`, `totalKstnYears`. |
| `GET /program-cycles/creation-options` | Nhận `?type=&academicYear=&programId=`. Mỗi program trả `entryCohortCode`, `nextRoundNumber` (đúng `programId+academicYear+type`) và `scoringRuleSetVersions[]` gồm `id, name, versionNumber, criterionCount, templateKind, publicationScope, majorCode, managingDepartment, scoringRuleSetId`. |
| `GET /program-cycles/roster-preview?programId=` | **Mới.** Danh sách sinh viên `ACTIVE` của chương trình (xem trước danh sách bắt buộc). |
| `GET /program-cycles/:id/publication-summary` | **Mới.** Số liệu trước khi công bố theo loại đợt. |
| `GET /program-cycles` | Thêm bộ lọc `type`. |
| `POST/PATCH /program-cycles` | Bỏ `sourceKstnYear`, `targetKstnYear`. `eligibleUniversityYear` optional, chỉ dùng cho `ADMISSION`. Không cho đổi `type` khi sửa. |
| `GET /program-cycles/:id/applications` | Thêm `result`, `enrollmentId`, `decisionReason`. |
| `PUT /reviewer/applications/:id/status` | Thêm `reason`. `result` client gửi phải khớp kết quả suy ra từ loại đợt, nếu không → `400 APPLICATION_RESULT_MISMATCH`. |
| `POST /scoring/rule-sets` | Thêm `templateKind` **bắt buộc**. `PATCH` cho phép cập nhật `templateKind` để phân loại bộ cũ. Response rule set có thêm `templateKind` (null nếu chưa phân loại). |

### Mã lỗi mới

`CYCLE_CRITERIA_NOT_PUBLISHED`, `CYCLE_CRITERIA_KIND_MISMATCH`, `CYCLE_CRITERIA_OUT_OF_SCOPE`, `CYCLE_CRITERIA_EMPTY`, `CYCLE_ROSTER_EMPTY`, `PROGRAM_ROSTER_CYCLE_ALREADY_ACTIVE`, `CYCLE_PENDING_APPLICATIONS`, `CYCLE_ENROLLMENT_CONFLICT`, `CYCLE_STATUS_CONFLICT`, `CYCLE_NOT_IN_ROSTER`, `APPLICATION_DECISION_REASON_REQUIRED`, `ROSTER_APPLICATION_NOT_WITHDRAWABLE`, `ROSTER_APPLICATION_NOT_REAPPLIABLE`.

`CYCLE_CRITERIA_NOT_LINKED` không còn được backend phát ra (frontend vẫn dịch để tương thích client cũ).

---

## 2. Thay đổi dữ liệu

- `applications`: thêm `AWAITING_SUBMISSION` vào enum trạng thái, thêm `enrollmentId`, `decisionReason`.
- `program_cycles`: thêm `rosterLockKey`; `eligibleUniversityYear` nullable; `sourceKstnYear`/`targetKstnYear` giữ nguyên nhưng đánh dấu `@deprecated` (chỉ dữ liệu lịch sử).
- `program_versions`: `totalKstnYears` và `scoringRuleSetVersionIds` không còn bắt buộc; giữ giá trị đã lưu.
- `enrollment_progression_history`: `decision` thêm `REMOVED`; `fromKstnYear`/`toKstnYear` nullable.
- Index mới: `program_cycles_active_roster_lock_unique` (partial unique trên `rosterLockKey`) và `applications_cycle_enrollment_idx`.

**Migration:** `pnpm --filter backend migrate:roster-cycle-indexes` (`backend/src/migrations/create-roster-cycle-indexes.ts`). Chỉ tạo index + đồng bộ `rosterLockKey`, chạy lại an toàn. Preflight **dừng** nếu còn chương trình có hơn một đợt `PROMOTION`/`COMPLETION` đang chạy — phải xử lý thủ công trước, migration không tự hủy.

Triển khai Backend/Frontend đồng bộ vì hợp đồng `POST /programs` thay đổi.

---

## 3. Điểm cần soi kỹ khi review

1. **`ProgramCyclesService.assertSelectableCriteria` / `buildCriteriaScopeFilter`** (`backend/src/cycles/program-cycles.service.ts`): một bộ lọc dùng chung cho liệt kê, tạo, sửa và thay phiên bản. Điều kiện: `deletedAt: null`, `isActive != false`, không phải mẫu hệ thống, `programId === program.entryCohortCode`, và scope `SCHOOL_WIDE` / `SECTOR+majorCode` / `DEPARTMENT+managingDepartment` (khớp theo **tên khoa** hoặc mã khoa — `managingDepartment` được lưu là tên khoa).
2. **`ensureMandatoryRoster`**: chạy trong cùng transaction với chuyển `OPEN`; bỏ qua nếu đã có application (mở lại không tạo lại); chặn khi danh sách rỗng.
3. **Khóa đồng thời**: `rosterLockKey` được set/clear trong `resolveRosterLockKey`; lỗi `11000` được dịch thành `PROGRAM_ROSTER_CYCLE_ALREADY_ACTIVE`.
4. **`updateStatus`**: đọc lại cycle trong transaction, so trạng thái, và cập nhật có điều kiện `{ _id, status: cycle.status }` → chặn quyết định đổi sau khi khóa.
5. **`publishRosterOutcomes`**: chỉ tác động đúng `enrollmentId` đã chốt; chặn toàn bộ nếu có enrollment không còn `ACTIVE`; `EnrollmentsService.applyRosterOutcome` idempotent qua unique index `(enrollmentId, evaluationCycleId, decision)`.
6. **`AchievementsService.loadCycleForStudent`**: nhánh roster kiểm tra cả application lẫn enrollment thuộc sinh viên, trả về **trước** kiểm tra "cùng ngành" và trước `checkUniqueActiveProgramApplication`.
7. **`resolveDecisionResult`**: bảng kết quả theo loại đợt; chặn duyệt đạt hồ sơ `AWAITING_SUBMISSION`; bắt buộc lý do cho `REJECTED`/`NEEDS_SUPPLEMENT` ở đợt roster.
8. **Hồ sơ giấy**: `recordPaperApplication` cập nhật application có sẵn nếu có, và từ chối sinh viên ngoài danh sách ở đợt roster.

---

## 4. Trạng thái kiểm thử tại thời điểm bàn giao

| Lệnh | Kết quả |
|---|---|
| `backend: tsc --noEmit` | PASS |
| `backend: nest build` | PASS |
| `backend: jest` | 175/180 pass. **5 fail trong `scoring/scoring.published-edit.spec.ts` là lỗi có sẵn trước thay đổi này** (đã xác nhận bằng cách stash toàn bộ thay đổi và chạy lại — vẫn fail 5). |
| `frontend: tsc --noEmit` | PASS |
| `frontend: next build` | PASS |
| `frontend: eslint src` | 8 error, **đều có sẵn từ trước** (unused imports, `import/first`) — đã xác nhận bằng stash. |
| `git diff --check` | PASS |
| `frontend: vitest run` | **CHƯA CHẠY ĐƯỢC** — cấu hình vitest chỉ có project `storybook` chạy trên Playwright, và trình duyệt Playwright chưa được cài trong môi trường (`npx playwright install`). `src/features/admission-cycles/api/admission-cycles.api.test.ts` không thuộc project nào nên không được chạy. |

**Test mới đã thêm** (`backend/src/cycles/program-cycles.service.spec.ts`, 8 case): sai `templateKind`, ngoài scope, đóng băng danh sách khi mở lần đầu, mở lại không tạo lại, chặn mở khi danh sách rỗng, chặn `RESULT_READY` khi còn hồ sơ chưa kết luận, áp dụng `PROMOTED`/`REMOVED` đúng enrollment khi công bố, chặn công bố khi enrollment không còn `ACTIVE`.

**Chưa có test tự động cho** (Sol cần bổ sung): tạo chương trình khi chưa có bộ tiêu chí nào; hai yêu cầu mở đợt roster đồng thời; sinh viên ngoài danh sách không nộp được; luồng bổ sung + lý do; công bố lặp/đồng thời; hồi quy tuyển đầu vào, sức chứa lớp, hồ sơ giấy, phân quyền; UI responsive.
