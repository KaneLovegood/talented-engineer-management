# Student Application Stepper Refactor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Người dùng hiện yêu cầu kế hoạch để chuẩn bị code; tài liệu này chưa triển khai thay đổi.

**Goal:** Rút gọn điều kiện và trách nhiệm trong `student-application-stepper.tsx`, đồng thời thống nhất quy tắc tạm dừng nhận hồ sơ ở frontend và backend.

**Architecture:** Mỗi lần xét tuyển là một bản ghi hồ sơ riêng. Backend giữ nguyên hồ sơ bị từ chối, tạo nháp lần tiếp theo bằng cách sao chép dữ liệu có thể sửa, xác định hồ sơ hiện hành theo số lần xét tuyển và kiểm tra quyền thao tác trong giao dịch. Frontend có đường xem lịch sử theo ID hồ sơ, một hàm suy ra trạng thái màn hình, một bộ validation dùng chung và các khối giao diện có trách nhiệm riêng.

**Tech Stack:** NestJS, Mongoose/MongoDB transactions, Jest; Next.js, React, TypeScript, TanStack Query.

**Spec:** Các yêu cầu đã chốt trong cuộc trao đổi này, được ghi đầy đủ trong phần Quy tắc nghiệp vụ bên dưới. Đây là kế hoạch triển khai tổng thể, không phải yêu cầu chạy implementation ngay.

## Global Constraints

- Nháp là chưa nộp. Chỉ hồ sơ đã nộp thành công mới được xem là đã vào quy trình.
- Hồ sơ `REJECTED` kết thúc vòng đời và không được chuyển về `DRAFT`. “Xét tuyển lại” tạo một bản ghi nháp mới cùng đợt, liên kết về hồ sơ bị từ chối; bản cũ giữ nguyên kết quả, nhận xét, minh chứng, điểm và thời điểm nộp.
- Tạm dừng nhận vẫn cho tạo/lưu bản nháp xét tuyển lại để chuẩn bị; bản nháp mới không được nộp cho tới khi mở nhận lại.
- Tạm dừng nhận chỉ chặn nộp lần đầu; hồ sơ đã nộp vẫn được xét duyệt đậu/rớt và bổ sung minh chứng theo quyền của trạng thái hiện tại.
- Tạm dừng nhận không tự cấp quyền chỉnh sửa hồ sơ đang duyệt hoặc đã được quyết định.
- Giữ kiểm tra hết hạn/kết thúc đợt và phạm vi truy cập hiện có; các trạng thái này khác với tạm dừng nhận.
- Không dùng việc có `id`, có bản ghi trong database, hoặc riêng cờ `requiresCriteriaResubmission` làm bằng chứng đã nộp.
- Không tự khởi động server. Dùng runtime do người dùng vận hành để kiểm tra giao diện.
- Trước khi sửa frontend, đọc `frontend/DESIGN.md` và hướng dẫn Next.js liên quan trong `frontend/node_modules/next/dist/docs/`. Tìm component có sẵn trước khi tạo component mới.
- Thực hiện các gate chính xác trong `.github/workflows/ci-cd.yaml`. Chỉ thị CI/CD trực tiếp của người dùng yêu cầu các gate này dù AGENTS trong từng service có quy tắc hạn chế chạy kiểm tra bổ sung.
- Giữ thay đổi chưa stage/commit để người dùng review. Không thay đổi database thật, publish hay deploy trong nhiệm vụ refactor.

## Quy tắc nghiệp vụ

| Trường hợp khi đợt đang diễn ra nhưng tạm dừng nhận | Hành vi |
| --- | --- |
| Chưa có hồ sơ | Được xem tiêu chí; không nộp lần đầu |
| `DRAFT` hoặc `AWAITING_SUBMISSION` | Không nộp lần đầu, kể cả bản nháp được tạo trước khi tạm dừng |
| Lưu nháp | Có thể lưu dữ liệu chuẩn bị; lưu nháp không phải tiếp nhận hồ sơ và không được tạo thời điểm nộp |
| Đã nộp, đang chờ/đang xét duyệt | Tiếp tục xét duyệt, chấm điểm và quyết định theo quyền hiện có |
| Đã nộp, `NEEDS_SUPPLEMENT` | Được sửa phần được phép và nộp lại minh chứng |
| Đã nộp, cần nộp lại do đổi tiêu chí | Được cập nhật và nộp lại nếu trạng thái nghiệp vụ cho phép |
| Hồ sơ chưa nộp nhưng có cờ cần nộp lại tiêu chí | Vẫn không được nộp lần đầu |
| Bị từ chối và muốn xét tuyển lại | Giữ bản `REJECTED`, tạo bản sao mới ở `DRAFT`; được chuẩn bị lúc tạm dừng nhưng không được nộp đến khi mở nhận lại |
| Hồ sơ giấy đã nộp thành công, chưa xác nhận nhận bản giấy | Vẫn được xác nhận tiếp nhận bản giấy |
| Ghi nhận hồ sơ giấy lần đầu | Bị chặn tương tự hồ sơ trực tuyến |
| Đợt kết thúc hoặc hết hạn | Giữ quy tắc đóng đợt, không được dùng ngoại lệ tạm dừng để vượt qua |

Một đợt có thể chứa nhiều **lần xét tuyển** của cùng sinh viên. API theo `cycleId` chọn lần hiện hành; API theo `applicationId` mở đúng hồ sơ lịch sử. Chỉ bản hiện hành được sửa/nộp. Hồ sơ bị từ chối giữ nguyên và hiển thị trong lịch sử. Luồng xét tuyển lại chỉ áp dụng cho đợt tuyển đầu vào; các đợt roster giữ quy tắc một hồ sơ cho mỗi sinh viên.

## Review Focus

1. Nháp đã lưu và bản ghi roster tạo sẵn không được vượt chốt nộp lần đầu — kiểm chứng ở B1, B2 và F1.
2. GV bấm tạm dừng trong lúc sinh viên đang tạo PDF/nộp — chốt transaction phải quyết định, kiểm chứng ở B2.
3. Xác nhận hồ sơ giấy đã nộp không bị hiểu thành tiếp nhận hồ sơ mới — kiểm chứng ở B3.
4. Yêu cầu bổ sung/đổi tiêu chí không làm mất bằng chứng nộp thành công — kiểm chứng ở B1, B2 và F1.
5. Prefill đến muộn hoặc dữ liệu query cập nhật không ghi đè nội dung sinh viên đang nhập — kiểm chứng ở F3.
6. Hai yêu cầu “Xét tuyển lại” đồng thời không tạo hai bản nháp; bản bị từ chối không bị thay đổi — kiểm chứng ở B0 và B2.
7. Mở link hồ sơ cũ không bị điều hướng sang hồ sơ hiện hành; số liệu quản trị không đếm một sinh viên hai lần — kiểm chứng ở B3 và F1.

## Backend

### B0. Cho phép nhiều lần xét tuyển trong cùng một đợt

**Files:**
- Modify: `backend/src/achievements/schemas/application.schema.ts`.
- Modify: `backend/src/achievements/achievement.types.ts`.
- Create: `backend/src/migrations/migrate-application-attempt-indexes.ts`.
- Modify: `backend/package.json` — thêm script chạy migration theo cách các migration hiện có được đăng ký.
- Test: `backend/src/achievements/achievements.service.spec.ts` và test migration theo khuôn mẫu migration hiện có.

**Interfaces:**
- Thêm `attemptNumber: number` (bắt đầu từ 1) và `sourceApplicationId: string | null` vào `ApplicationEntity` và response. `sourceApplicationId` trỏ tới lần bị từ chối được sao chép; không chỉnh bản nguồn.
- Thay unique index `(evaluationCycleId, studentId)` bằng unique index `(evaluationCycleId ASC, studentId ASC, attemptNumber DESC)`; index này cũng phục vụ truy vấn lần hiện hành.
- Mọi hồ sơ đang có được backfill `attemptNumber = 1`, `sourceApplicationId = null`. Không gộp hoặc xóa bản ghi lịch sử.
- Lần hiện hành = bản có `attemptNumber` lớn nhất của sinh viên trong đợt. Không chọn theo `updatedAt`, vì bản lịch sử có thể được cập nhật bởi tác vụ khác.

- [ ] Kiểm tra read-only tên/index thật của collection `applications`, số hồ sơ thiếu `attemptNumber`, và các query/aggregate đang giả định duy nhất `(cycle, student)`.
- [ ] Viết test migration và test unique: hồ sơ cũ được gán lần 1, hai lần xét tuyển có cùng `(cycle, student)` nhưng khác số lần, hai lần cùng số bị chặn; chạy test xác nhận đỏ.
- [ ] Implement migration theo thứ tự: backfill field, tạo index mới, xác thực dữ liệu/index, rồi mới bỏ unique index cũ bằng đúng tên đã xác minh. Có dry-run và bước kiểm tra sau migration; không chạy trên database thật trong giai đoạn code.
- [ ] Kiểm tra migration chạy lại an toàn; kiểm tra rollback trước khi phát hành vì build ứng dụng mới sẽ không tạo được bản sao nếu unique index cũ còn tồn tại.

### B1. Chuẩn hóa khái niệm đã nộp thành công

**Files:**
- Create: `backend/src/achievements/application-workflow.ts`
- Test: `backend/src/achievements/application-workflow.spec.ts`
- Modify: `backend/src/achievements/achievement.types.ts`
- Modify: `backend/src/achievements/achievements.service.ts` — `getMyApplication`, `mapApplication`.
- Reference: `backend/src/achievements/schemas/application.schema.ts` — `APPLICATION_STATUSES`, `submittedAt`.

**Interfaces:**
- `hasSubmittedSuccessfully(application: { status: string; submittedAt?: Date | string | null } | null | undefined): boolean`.
- Thêm `hasSubmittedSuccessfully: boolean` vào `StudentApplicationResponse`; giá trị do backend tính, không nhận từ request.
- `true` khi có `submittedAt` hợp lệ và status thuộc `SUBMITTED`, `PENDING`, `UNDER_REVIEW`, `NEEDS_SUPPLEMENT`, `RESUBMITTED`, `SCORED`, `APPROVED`, `REJECTED`.
- Hồ sơ null, `DRAFT`, `AWAITING_SUBMISSION`, `CANCELLED`, status không biết hoặc thời điểm nộp không hợp lệ trả `false`.

- [ ] Viết test dữ liệu đầu vào: nháp có id vẫn false; roster chưa nộp false; đã nộp true; bổ sung giữ thời điểm nộp true; cờ đổi tiêu chí không tự làm thành true; trạng thái không biết false.
- [ ] Chạy `rtk proxy pnpm.cmd test -- --runInBand application-workflow.spec.ts` từ `backend`, xác nhận test đỏ trước khi viết helper.
- [ ] Cài helper và mapping API. Response hồ sơ chưa tồn tại hiện có `id: null` phải trả `hasSubmittedSuccessfully: false`.
- [ ] Rà các đường ghi `submittedAt`: chỉ tạo sau khi nộp thành công; lưu nháp/bổ sung chưa nộp lại không xóa mốc đã nộp; transaction thất bại không để lại mốc thành công.
- [ ] Kiểm tra dữ liệu cũ theo chế độ chỉ đọc nếu có môi trường dữ liệu: đếm hồ sơ ở trạng thái đã nộp nhưng thiếu `submittedAt`. Không suy đoán thời điểm bằng `updatedAt`; trường hợp bất nhất cần báo riêng và phục hồi từ bằng chứng audit trước khi áp dụng trên dữ liệu đó.
- [ ] Chạy lại test helper và test mapping trong `achievements.service.spec.ts`, xác nhận xanh.

Không dùng `submittedAt` của hồ sơ bị từ chối cho bản sao mới. Mốc này tiếp tục tồn tại trên bản cũ; bản sao mới có `submittedAt: null` cho đến khi chính bản sao được nộp thành công.

### B2. Áp dụng chốt nộp trực tuyến theo bằng chứng đã nộp

**Files:**
- Modify: `backend/src/achievements/achievements.service.ts` — `getMyApplication`, `getMyApplications`, `saveApplicationDraft`, `submitApplication`, `withdrawApplication`, `reapplyApplication`, `lockCycleSubmission` và các truy vấn `(cycle, student)` liên quan.
- Modify: `backend/src/achievements/student-applications.controller.ts` — thêm GET chi tiết theo `applicationId`.
- Test: `backend/src/achievements/achievements.service.spec.ts` và `backend/src/achievements/student-applications.controller.spec.ts` nếu đã có; nếu chưa, thêm test route/controller ở bộ test hiện hành.

**Interfaces:**
- Dùng helper B1; lỗi nộp lần đầu khi tạm dừng là `CYCLE_INTAKE_PAUSED`.
- Đổi tham số boolean `supplement` của `lockCycleSubmission` thành lựa chọn có nghĩa rõ ràng: `{ operation: 'SAVE_DRAFT' | 'SUBMIT' | 'REAPPLY'; hasSubmittedSuccessfully: boolean }`.
- `SAVE_DRAFT`: không kiểm tra intakePaused, vẫn kiểm tra trạng thái/thời gian đợt và quyền sửa.
- `SUBMIT`: kiểm tra intakePaused nếu `hasSubmittedSuccessfully === false`.
- `REAPPLY`: tạo nháp mới nên được phép lúc tạm dừng; vẫn yêu cầu đợt `IN_PROGRESS`, còn thời hạn, đủ tư cách và bản hiện hành là `REJECTED`.
- API `GET /student/applications/:cycleId` trả lần hiện hành (`attemptNumber` lớn nhất); thêm `GET /student/applications/by-id/:applicationId` trả đúng bản lịch sử thuộc sinh viên, kể cả sau khi đợt kết thúc. Khai báo route `by-id` trước route động `:cycleId`; kiểm tra quyền sở hữu theo cả studentId và applicationId.
- API `GET /student/applications` trả mọi lần xét tuyển, mỗi bản có `id`, `attemptNumber`, `sourceApplicationId`, `hasSubmittedSuccessfully`.

- [ ] Viết test: nháp tạo trước/sau lúc tạm dừng đều không nộp lần đầu; lưu nháp không làm `hasSubmittedSuccessfully` thành true.
- [ ] Viết test: hồ sơ đã nộp được bổ sung; hồ sơ đã nộp cần đổi tiêu chí được nộp lại; nháp chỉ có cờ đổi tiêu chí vẫn bị chặn.
- [ ] Viết test: hồ sơ đang duyệt/đã duyệt không được tự chỉnh sửa chỉ vì đã nộp; `APPROVED`, `REJECTED`, `CANCELLED` không được đi thẳng qua endpoint nộp bổ sung ngoài luồng hiện có.
- [ ] Viết test: clone từ hồ sơ `REJECTED` tạo `_id` mới, `attemptNumber + 1`, `sourceApplicationId` là ID bản cũ và `submittedAt: null`; bản cũ giữ nguyên status, kết quả, điểm, nhận xét, file và mốc nộp.
- [ ] Viết test: clone dữ liệu được sửa (`applicationForm`, `studyPlan`, `submissionMethod`, các lựa chọn minh chứng tương thích tiêu chí hiện hành) sang bản mới; tạo các link minh chứng với `applicationId` mới và trạng thái review `PENDING`. Không copy PDF/bản giấy đã ký, kết quả chấm, điểm, nhận xét hoặc quyết định sang bản mới.
- [ ] Viết test: clone được lúc tạm dừng để chuẩn bị, nhưng bản `DRAFT` vừa clone không được nộp; khi mở nhận thì được nộp. Chỉ bản bị từ chối hiện hành được clone; một yêu cầu clone thứ hai hoặc hai yêu cầu đồng thời không tạo thêm bản nháp.
- [ ] Viết test: API theo `cycleId` luôn trả lần mới nhất; API theo `applicationId` trả đúng bản cũ và không cho sửa/nộp nó; không có hồ sơ thì vẫn trả object mới với `id: null`.
- [ ] Viết test: bản `REJECTED` cũ vẫn đọc được sau khi đợt kết thúc; sinh viên khác không thể đọc bằng cách đoán `applicationId`.
- [ ] Viết test: rút nháp hiện hành chỉ xóa bản nháp và link của nó; hồ sơ `REJECTED` trước đó vẫn xem được và lại trở thành bản hiện hành. Nếu clone lại, `attemptNumber` được tính từ các bản còn tồn tại, còn `_id` mới luôn khác bản đã rút.
- [ ] Viết test đồng thời: pre-check thấy đợt mở nhưng update chốt transaction không match vì vừa tạm dừng => nộp lần đầu không commit; nộp bổ sung vẫn phải bị chặn nếu đợt đã kết thúc.
- [ ] Chạy `rtk proxy pnpm.cmd test -- --runInBand achievements.service.spec.ts`, xác nhận các case mới đỏ.
- [ ] Thay ngoại lệ chỉ dựa vào `NEEDS_SUPPLEMENT` bằng helper B1 tại cả pre-check và chốt transaction. Giữ cập nhật có điều kiện theo status để phát hiện hồ sơ đổi trạng thái đồng thời.
- [ ] Tạo bản sao và các link minh chứng trong cùng transaction. Dùng unique index ở B0 và điều kiện `attemptNumber/status` trên hồ sơ nguồn để ngăn clone đồng thời; khi đụng unique, trả conflict có nghĩa và cho frontend refresh bản hiện hành.
- [ ] Sửa mọi đường đọc/sửa/xóa dùng `findOne({ evaluationCycleId, studentId })` để chọn bản hiện hành xác định, rồi dùng `_id` của bản đó. Các tác vụ xem lịch sử, review theo ID vẫn xử lý đúng bản được chọn.
- [ ] Đồng bộ quyền lưu/nộp hồ sơ cần đổi tiêu chí: chỉ cho phép trạng thái đang xử lý (`SUBMITTED`, `PENDING`, `UNDER_REVIEW`, `RESUBMITTED`, `SCORED`) có cờ yêu cầu nộp lại; giữ `submittedAt` khi lưu; không hạ về `DRAFT` khiến mất quyền nộp tiếp lúc tạm dừng.
- [ ] Kiểm tra chuyển trạng thái sau thành công: nộp lần đầu -> `SUBMITTED`; bổ sung -> `RESUBMITTED`; nộp lại tiêu chí -> `SUBMITTED` (hoặc `RESUBMITTED` nếu đồng thời đang `NEEDS_SUPPLEMENT`), xóa cờ chỉ trong transaction thành công.
- [ ] Chạy lại test service và helper; kết quả mong đợi là không còn trường hợp frontend được phép nhưng backend chặn riêng vì intakePaused.

### B3. Đồng bộ hồ sơ giấy và bảo vệ luồng xét duyệt

**Files:**
- Modify: `backend/src/cycles/program-cycles.service.ts` — `recordPaperApplication`, `confirmPaper`, `lockPaperIntake`.
- Modify: `backend/src/achievements/achievements.service.ts` — danh sách reviewer, cập nhật quyết định, thống kê hồ sơ nếu các query hiện tại đếm tất cả lần xét tuyển.
- Test: `backend/src/cycles/program-cycles.service.spec.ts`.
- Test: `backend/src/achievements/achievements.service.spec.ts` — luồng review/decision.

**Interfaces:** Dùng helper B1; `lockPaperIntake` nhận `hasSubmittedSuccessfully` thay cho boolean suy từ loại thao tác. Query lấy hồ sơ giấy phải có cả `status` và `submittedAt`.

- [ ] Viết test: ghi nhận giấy lần đầu/nháp roster bị chặn khi tạm dừng; xác nhận nhận bản giấy của hồ sơ đã nộp vẫn thành công; bổ sung giấy hợp lệ được tiếp tục.
- [ ] Viết test: xác nhận giấy cho bản nháp không tạo đường vượt chốt nộp lần đầu; cờ đổi tiêu chí không đủ để miễn chặn nếu chưa nộp.
- [ ] Viết test review: duyệt đậu, duyệt rớt, yêu cầu bổ sung vẫn hoạt động khi đợt `IN_PROGRESS` và intakePaused; mọi nhánh vẫn chặn khi đợt kết thúc.
- [ ] Viết test lịch sử: reviewer xem được bản `REJECTED` cũ nhưng không sửa quyết định/kết quả của bản cũ sau khi có lần xét tuyển mới; số lượng sinh viên trong tổng quan đợt dùng số sinh viên/bản hiện hành theo định nghĩa màn hình, không vô tình đếm cả bản cũ và mới như hai sinh viên.
- [ ] Chạy `rtk proxy pnpm.cmd test -- --runInBand program-cycles.service.spec.ts achievements.service.spec.ts`, xác nhận case lỗi hiện tại.
- [ ] Sửa kiểm tra ở hồ sơ giấy, giữ phân quyền, validation minh chứng và side effect quyết định hiện có.
- [ ] Sửa đường ghi nhận hồ sơ giấy lần đầu và tra cứu `(cycle, student)` để chọn bản hiện hành. Nếu bản hiện hành đã `REJECTED`, thao tác ghi nhận giấy không được ghi đè bản cũ; phải đi qua luồng clone riêng rồi ghi vào bản nháp mới.
- [ ] Chạy lại hai file test, xác nhận xanh.

## Frontend

### F1. Một nơi xác định trạng thái và quyền của màn hình

**Files:**
- Modify: `frontend/src/features/achievements/types/achievement.types.ts` — thêm field API từ B1, khai báo union status theo schema backend.
- Modify: `frontend/src/features/achievements/api/achievements.api.ts` và `frontend/src/features/achievements/hooks/achievements.queries.ts` — thêm query hồ sơ theo ID, tách query key hồ sơ hiện hành và lịch sử.
- Create: `frontend/src/features/achievements/lib/student-application-state.ts`.
- Modify: `frontend/src/features/achievements/components/student-application-stepper.tsx`.
- Inspect/update affected callers: `frontend/src/features/achievements/components/admission-cycle-list.tsx`, `frontend/src/features/applications/components/applications-view.tsx`.

**Interfaces:** `deriveStudentApplicationState(input: { cycle: ActiveCycle; application: StudentApplication | null; profileComplete: boolean; now: number }): StudentApplicationViewState`. Khai báo `StudentApplicationViewState` cùng file với `mode` theo union bên dưới, `initialStep: 1 | 2 | 4`, các boolean `readOnly`, `isIntakeBlocked`, `profileBlocked`, `canReapply`, và `statusPresentation: { label: string; badgeClassName: string; dotClassName: string }`.
- `mode`: `NEW | DRAFT | SUBMITTED | SUPPLEMENT | CRITERIA_RESUBMISSION | REJECTED | CANCELLED | UNKNOWN`.
- `isIntakeBlocked = cycle đang tạm dừng && !application?.hasSubmittedSuccessfully`; với bản lịch sử, trạng thái chỉ xem được ưu tiên hơn điều kiện nộp.
- `readOnly`: đóng đợt hoặc trạng thái không cho sửa; intakePaused không tự khóa hồ sơ đã nộp đang được yêu cầu sửa.
- `statusPresentation`: label, class của badge, class của chấm trạng thái. Resolve một lần với thứ tự ưu tiên rõ ràng; hiển thị tạm dừng bằng badge riêng.
- `initialStep`: mới/nháp -> 1; cần đổi tiêu chí -> 2; đã nộp/bổ sung/xem kết quả -> 4 như hành vi khởi tạo hiện tại. Đợt đóng vẫn cho điều hướng xem.

- [ ] Dùng `id` để phân biệt hồ sơ mới với hồ sơ nháp đã lưu; không dùng truthiness của object API vì API trả object nháp với `id: null`.
- [ ] Truyền `applicationId?: string` cho stepper: có ID thì tải đúng bản lịch sử ở chế độ chỉ xem, không cho nút nộp/chỉnh sửa/xét tuyển lại bản cũ; không có ID thì tải hồ sơ hiện hành theo `cycleId`.
- [ ] Danh sách đợt chọn bản hiện hành theo `attemptNumber` lớn nhất trước khi tạo `appByCycleId`; danh sách hồ sơ hiển thị mọi lần xét tuyển với số lần, trạng thái và link theo `applicationId`. URL `?id=...&cycleId=...` phải mở đúng ID thay vì chỉ mở `cycleId`.
- [ ] Sau `reapplyApplication`, chuyển sang nháp mới có ID mới, refresh cả query hiện hành, danh sách lịch sử và danh sách đợt. Giữ bản bị từ chối trong lịch sử, không dùng cùng cache key cho hai bản.
- [ ] Nút “Xét tuyển lại” chỉ xuất hiện ở bản `REJECTED` hiện hành và đợt còn thời hạn; được tạo nháp lúc intakePaused, kèm thông báo rõ rằng chưa thể nộp cho đến khi mở nhận lại.
- [ ] Viết helper thuần và dùng chung kết quả cho reducer khởi tạo, nút đầu trang, banner, footer, handler nộp. Loại `submitted` với nhiều ý nghĩa; dùng tên riêng cho “đã nộp thành công”, “chỉ xem” và “được sửa”.
- [ ] Không thêm state React cho giá trị suy ra. Query loading/error được xử lý riêng; query thất bại không được khởi tạo hồ sơ nháp giả hay spinner vô hạn.
- [ ] Thay ba chuỗi ternary của badge bằng `statusPresentation`. Giữ chữ/màu hiện có trong bước refactor; mọi thay đổi nhãn phải có lý do nghiệp vụ.
- [ ] Tách điều kiện hồ sơ cá nhân thiếu thông tin thành `profileBlocked`; giữ quyền truy cập hồ sơ đã nộp, đồng thời thống nhất validation phía server cho thao tác cần dữ liệu hồ sơ cá nhân.
- [ ] Khi intakePaused đổi sau khi đã mở màn hình, cập nhật query theo cơ chế hiện có; khi server trả `CYCLE_INTAKE_PAUSED`, refresh cycle/application và giữ dữ liệu đang nhập.
- [ ] Kiểm chứng các hàng trong bảng nghiệp vụ tại cả hai nơi gọi stepper; so sánh chế độ ban đầu và điều hướng của từng trạng thái.

### F2. Gom validation và thông báo lỗi

**Files:**
- Create: `frontend/src/features/achievements/lib/student-application-validation.ts`.
- Modify: `frontend/src/features/achievements/components/student-application-stepper.tsx`.
- Reuse: `frontend/src/features/achievements/utils/criterion-floor.ts`.

**Interfaces:** `validateApplicationSteps(input: { applicationForm: Partial<ApplicationFormData>; studyPlan: StudyPlanData; criteria: ActiveCycleCriterion[]; selections: Record<string, string[]>; achievements: StudentAchievement[] }): ApplicationStepValidation`. Khai báo `ApplicationStepValidation` cùng file gồm `missingFormFields: string[]`, `missingMandatoryCriteria: ActiveCycleCriterion[]`, `belowFloorEvidence: Array<{ criterionCode: string; criterionName: string; achievementId: string; title: string; floor: number }>`, `studyPlanComplete: boolean`.

- [ ] Một danh sách field bắt buộc + kiểm tra cam kết sinh cả danh sách lỗi bước 1 và trạng thái hoàn thành; loại bản kiểm tra Boolean trùng.
- [ ] Tính một lần các tiêu chí bắt buộc thiếu minh chứng và minh chứng đã chọn dưới điểm sàn. Giữ hai quy tắc riêng: tiêu chí bắt buộc cần ít nhất một minh chứng hợp lệ; mọi minh chứng được chọn đều phải đạt điểm sàn, kể cả tiêu chí tùy chọn.
- [ ] `handleNext` chỉ kiểm tra bước hiện tại; `handleSubmit` kiểm tra lại toàn bộ theo thứ tự 1 -> 2 -> 3 để không bỏ sót dữ liệu đổi sau điều hướng.
- [ ] Chuẩn hóa lỗi `{ step, message, criterionCode? }`; một hàm hiển thị toast/message, chuyển bước và mở tiêu chí liên quan. Không gửi mọi lỗi API về bước 2: lỗi đợt/quyền/network giữ nguyên bước và có thông báo đúng.
- [ ] Bỏ các kiểm tra dư có thể chứng minh: `busy || isSubmittingApplication` khi busy đã chứa cờ đó; điều kiện resubmission trùng trong readOnly; `isStep2Complete` không dùng; `items.length > 0` trước `some` nếu kiểu dữ liệu đã bảo đảm array.
- [ ] Kiểm chứng: form trắng, chỉ thiếu cam kết, tiêu chí bắt buộc thiếu, tiêu chí tùy chọn dưới sàn, mixed minh chứng đạt/không đạt, kế hoạch học tập trắng, gửi request lỗi sau khi tạo PDF.

### F3. Tách trách nhiệm và dọn code không dùng

**Files dự kiến tạo sau khi tìm component tái sử dụng:**
- `frontend/src/features/achievements/hooks/use-student-application.ts` — queries, reducer, đồng bộ dữ liệu, mutations; không chứa JSX.
- `frontend/src/features/achievements/components/student-application-header.tsx` — tiêu đề, badge và hành động đầu trang.
- `frontend/src/features/achievements/components/student-application-criteria.tsx` — nội dung tab giới thiệu tiêu chí.
- `frontend/src/features/achievements/components/student-application-review.tsx` — preview/PDF và trạng thái nộp ở bước 4.
- Modify: `frontend/src/features/achievements/components/student-application-stepper.tsx` — điều phối tab/bước, truyền props và render footer.

- [ ] Tách hook sau F1/F2 để không chỉ di chuyển nguyên khối điều kiện rối sang file khác. Giữ các component form/minh chứng/kế hoạch học tập đang có.
- [ ] Gom danh sách field prefill, quy định ưu tiên: dữ liệu người dùng đang nhập > dữ liệu hồ sơ đã lưu > prefill > profile fallback. Chỉ điền field trống và không dispatch khi không có thay đổi; không đổi dữ liệu hồ sơ đã nộp khi refetch profile.
- [ ] Tách normalizer minh chứng snapshot có kiểu rõ ràng; giữ snapshot của minh chứng không còn trong danh sách cá nhân; dùng Map/Set theo id để tránh `some` lặp trong vòng lặp.
- [ ] Thay object hồ sơ giả ép `as unknown as StudentApplication` bằng action khởi tạo hồ sơ mới có type riêng. Chỉ khởi tạo sau query thành công; đảm bảo đổi cycleId reset đúng mà refetch không xóa bản đang sửa.
- [ ] Rà tham chiếu và loại `handleSaveDraft`/mutation riêng nếu vẫn không có nơi gọi; giữ `saveApplicationDraft` bên trong mutation nộp vì đây là bước lưu dữ liệu cần thiết.
- [ ] Rà modal rút hồ sơ không có đường mở và reducer action `submission_method` không có dispatch; loại phần unreachable nếu không được UI hiện hành dùng. Vẫn giữ đọc/hiển thị hồ sơ PAPER đã lưu.
- [ ] Giữ nguyên DOM id dùng tạo PDF, thứ tự lưu -> nộp, chống double submit, invalidation cache và callback cập nhật danh sách.
- [ ] Kiểm chứng hai đường vào stepper, prefill/query đến muộn, back/next, chỉ xem không bị validation chặn, PDF, lỗi submit, desktop/tablet/mobile trên runtime của người dùng.

## Kiểm chứng và thứ tự triển khai

Thứ tự code: **B0 -> B1 -> B2 -> B3 -> F1 -> F2 -> F3 -> nghiệm thu toàn luồng**. Chạy migration index ở môi trường triển khai theo bước B0 trước khi bật đường tạo bản clone; kiểm tra dữ liệu và index sau migration. Hoàn thành sửa quy tắc nghiệp vụ trước khi chia component để dễ phát hiện hồi quy.

### CI/CD bắt buộc

Node.js 22; workflow cài pnpm 9. `package.json` hiện khai báo pnpm 10.25.0 ở frontend: kiểm tra phiên bản thực chạy khi tái hiện CI, không tự sửa lockfile/package manager trong refactor này.

Từ `backend`, chạy tuần tự đúng các lệnh trong job `ci-backend`:

```powershell
rtk proxy pnpm.cmd install --frozen-lockfile
rtk proxy pnpm.cmd format:check
rtk proxy pnpm.cmd lint
rtk proxy pnpm.cmd typecheck
rtk proxy pnpm.cmd test
rtk proxy pnpm.cmd build
```

Từ `frontend`, chạy đúng các lệnh trong job `ci-frontend`:

```powershell
rtk proxy pnpm.cmd install --frozen-lockfile
rtk proxy pnpm.cmd format:check
rtk proxy pnpm.cmd lint
rtk proxy pnpm.cmd typecheck
rtk proxy pnpm.cmd build
```

Lệnh build frontend cần môi trường `NEXT_PUBLIC_APP_URL=https://kstn.fit.iuh.edu.vn` như workflow. `pnpm typecheck` ở cả hai service đã gọi `tsc --noEmit`, tương ứng yêu cầu trong AGENTS. Chạy từng lệnh; khi gate lỗi, sửa nguyên nhân và chạy lại gate cần thiết. Nếu vướng môi trường, ghi rõ gate chưa chạy/pass và nguyên nhân.

Frontend hiện không có script unit-test tổng quát; cấu hình Vitest mặc định dành cho Storybook. Không giả định `pnpm test` chạy được và không mở rộng cấu hình kiểm thử trong nhiệm vụ này. Kiểm chứng frontend bằng typecheck/build và checklist tương tác ở F1–F3; các test nghiệp vụ tự động đặt ở backend.

Luồng phát hành downstream có `prepare`, `build-and-push-backend`, `build-and-push-frontend`, `deploy`. Docker build dùng `backend/docker/Dockerfile` và `frontend/docker/Dockerfile`; deploy kiểm tra `docker compose -f docker-compose.prod.yml config -q`, health backend/frontend và rollback. Các job này chạy theo workflow khi phát hành, không chạy push/deploy để kiểm chứng kế hoạch hoặc refactor local.

### Tiêu chí hoàn thành

- [ ] Nháp tạo trước khi tạm dừng vẫn không nộp lần đầu được; thử gọi API trực tiếp cũng bị chặn.
- [ ] Hồ sơ đã nộp vẫn duyệt đậu/rớt, yêu cầu bổ sung và nộp lại hợp lệ khi tạm dừng.
- [ ] “Xét tuyển lại” tạo bản nháp mới có ID/số lần mới; hồ sơ `REJECTED` cũ xem được nguyên trạng. Tạo nháp được lúc tạm dừng, nộp nháp mới bị chặn cho đến khi mở nhận lại.
- [ ] Link lịch sử mở đúng hồ sơ theo ID; hồ sơ cũ không bị chỉnh qua API, không bị thay thế bởi bản hiện hành trong cache hoặc UI.
- [ ] Unique index mới ngăn hai bản cùng số lần; thống kê đợt phân biệt số lượt xét tuyển và số sinh viên theo ý nghĩa từng màn hình.
- [ ] Xác nhận giấy đã nộp hoạt động; hồ sơ giấy lần đầu bị chặn.
- [ ] Không thể vượt chốt bằng cờ đổi tiêu chí, bản ghi roster, cache cũ hay request đồng thời.
- [ ] Đợt kết thúc vẫn khóa thao tác đúng quy tắc.
- [ ] Component chính không tự lặp policy ở reducer, JSX và handler; các helper có trách nhiệm và type rõ ràng.
- [ ] Prefill, điều hướng, chỉ xem, PDF và trạng thái PAPER được giữ đúng; không mất dữ liệu người dùng nhập.
- [ ] Các gate CI liên quan xanh hoặc có báo cáo blocker môi trường cụ thể; không tuyên bố CI xanh từ kiểm tra một file.

## Handoff

Đây là kế hoạch để người dùng chuẩn bị code. Chưa sửa source, chưa chạy gate implementation và chưa commit. Khi triển khai, review riêng bốn nhóm diff: dữ liệu/index và API lịch sử; quy tắc nộp backend; trạng thái/validation frontend; tách component và dọn code. Không lấy số dòng giảm làm tiêu chí thay cho tính đúng đắn và mức độ dễ đọc.
