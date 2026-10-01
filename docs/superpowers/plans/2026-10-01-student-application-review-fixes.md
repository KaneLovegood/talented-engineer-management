# Student Application Review Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Đây là hướng dẫn bàn giao cho coding agent khác, không phải yêu cầu thực hiện lại toàn bộ refactor.

**Goal:** Sửa 5 lỗi đã review trong luồng hồ sơ/clone, giữ nguyên các task ngoài phạm vi và bổ sung test chứng minh từng lỗi được sửa.

**Architecture:** Backend quyết định riêng quyền xóa nháp, quyền nộp và điều kiện tiếp nhận; kiểm tra lại tại transaction. Frontend tách việc mở hồ sơ hiện hành khỏi xem đúng một hồ sơ theo ID, render lịch sử chỉ đọc và điền dữ liệu mặc định dựa trên giá trị hiện tại.

**Tech Stack:** NestJS, Mongoose, MongoDB transactions, Jest; Next.js, React, TanStack Query, TypeScript, Vitest.

**Spec:** `docs/superpowers/plans/2026-10-01-student-application-stepper-refactor.md`, cộng các phát hiện review và tiêu chí nghiệm thu trong tài liệu này. Chỉ sửa phạm vi dưới đây; không triển khai lại các phần đã hoàn thành của kế hoạch gốc.

## Global Constraints

- Đọc AGENTS.md áp dụng, `C:/Users/nhocn/.codex/RTK.md` và `.github/workflows/ci-cd.yaml` trước khi sửa. Trước thay đổi UI, đọc `frontend/DESIGN.md` và tài liệu Next.js liên quan theo AGENTS của frontend.
- Worktree đang có thay đổi của nhiều task. Ghi nhận `git status --short`, đọc từng diff và giữ nguyên các hunk không liên quan, kể cả trong cùng file. Không reset, checkout, stash toàn bộ hoặc format toàn repo để dọn thay đổi.
- Không stage/commit, không chạy migration vào DB thật, không publish/deploy, không tự khởi động server.
- Nháp chưa nộp không được qua cửa tiếp nhận khi tạm dừng; có ID hoặc có cờ đổi tiêu chí không chứng minh đã nộp.
- Hồ sơ đã nộp tiếp tục quy trình theo quyền trạng thái. Tạm dừng không tự cấp quyền chỉnh sửa/nộp lại hồ sơ đang duyệt.
- REJECTED là kết thúc vòng đời; xét tuyển lại tạo ID mới. Không sửa dữ liệu của bản bị từ chối để sửa lỗi của bản mới.
- Giữ nguyên quy tắc hết hạn/kết thúc đợt, phân quyền, roster, giới hạn số lần xét tuyển lại hiện có. Không thay các chính sách này trong đợt fix.
- Các số dòng trong review là mốc tham khảo; tìm theo tên hàm vì code có thể đã dịch chuyển.
- Mỗi task: thêm test tái hiện lỗi -> chạy để thấy lỗi đúng nguyên nhân -> sửa tối thiểu -> chạy lại. Không chỉ test helper mà bỏ qua call site đang lỗi.

## Review Focus

1. NEEDS_SUPPLEMENT là hồ sơ đã vào quy trình, không phải nháp có thể xóa — B1.
2. Gọi API trực tiếp, hoặc quyền đổi giữa lúc đọc và ghi, không được vượt điều kiện nộp — B2.
3. Prefill đến muộn/refetch không ghi đè dữ liệu đang nhập hoặc reset cam kết — F1.
4. URL có cả id và cycleId, Back/Forward hoặc chuyển giữa hai hồ sơ không được trộn dữ liệu — F2.
5. Hồ sơ lịch sử phải đọc được nội dung, nhưng không được thao tác lên bản hiện hành qua API theo cycleId — F3.

## Backend

### B1. Chỉ cho xóa bản nháp thật sự

**Files:** Modify `backend/src/achievements/achievements.service.ts`; tests tại `backend/src/achievements/achievements.service.spec.ts`.

**Điểm lỗi:** `withdrawApplication` dùng `DRAFT_APPLICATION_STATUSES`, trong đó có NEEDS_SUPPLEMENT; sau đó xóa application và application_achievements.

**Interface:** Giữ nguyên `withdrawApplication(user: AuthUser, cycleId: string): Promise<null>` và route DELETE hiện tại.

- [ ] Thêm test bảng trạng thái: NEEDS_SUPPLEMENT, SUBMITTED, UNDER_REVIEW, RESUBMITTED, SCORED, APPROVED, REJECTED đều bị từ chối; assert cả `deleteOne` và `deleteMany` không được gọi.
- [ ] Giữ test xóa DRAFT hiện hành thành công, không xóa bản REJECTED trước đó. Giữ test roster không được rút.
- [ ] Chạy `rtk proxy pnpm.cmd test --runInBand achievements.service.spec.ts` tại backend; xác nhận case NEEDS_SUPPLEMENT fail trước fix.
- [ ] Trong withdraw, yêu cầu chính xác `status === 'DRAFT'`; không dùng danh sách trạng thái có thể chỉnh sửa. Không bỏ NEEDS_SUPPLEMENT khỏi quyền lưu phần bổ sung ở nơi khác.
- [ ] Kiểm tra trạng thái lại trong transaction hoặc dùng conditional delete theo ID, studentId và DRAFT, kiểm tra deletedCount. Xóa links trong cùng transaction và bảo đảm rollback nếu conditional delete không thành công. Không để kiểm tra ngoài transaction rồi xóa chỉ theo ID.
- [ ] Thêm case trạng thái đổi DRAFT -> SUBMITTED trước thao tác xóa: từ chối và không commit xóa links. Mock rollback phải phản ánh transaction hoặc dùng integration fixture hiện có; không coi mock callback đơn thuần là bằng chứng rollback thật.
- [ ] Chạy lại suite; tất cả case trên phải pass.

### B2. Chặn submit không có quyền nộp lại

**Files:** Modify `backend/src/achievements/achievements.service.ts`; có thể bổ sung policy tại `backend/src/achievements/application-workflow.ts`; tests tại các file `.spec.ts` tương ứng.

**Điểm lỗi:** `SUBMITTABLE_APPLICATION_STATUSES` chứa tất cả trạng thái đang xử lý, nhưng `submitApplication` không kiểm tra requiresCriteriaResubmission. API trực tiếp có thể đổi UNDER_REVIEW/SCORED về SUBMITTED và reset metadata.

**Interface:** Giữ nguyên `submitApplication(user: AuthUser, cycleId: string): Promise<StudentApplicationResponse>`. Nếu tách policy, dùng `canSubmitApplication(application: { status: string; requiresCriteriaResubmission?: boolean }): boolean`.

Quyền nộp, trước khi xét cửa tiếp nhận:

| Trạng thái | Cho nộp? |
| --- | --- |
| DRAFT, AWAITING_SUBMISSION | Có, nhưng vẫn phải qua kiểm tra tiếp nhận lần đầu |
| NEEDS_SUPPLEMENT | Có, theo luồng bổ sung |
| SUBMITTED, PENDING, UNDER_REVIEW, RESUBMITTED, SCORED | Chỉ khi requiresCriteriaResubmission === true |
| APPROVED, REJECTED, CANCELLED, trạng thái lạ | Không, kể cả có cờ đổi tiêu chí |

- [ ] Thêm test gọi trực tiếp service submit với các trạng thái xử lý và cờ false/undefined: phải trả APPLICATION_NOT_SUBMITTABLE, không ghi application/achievement. Dùng fixture form/minh chứng hợp lệ để không fail nhầm vì validation khác.
- [ ] Thêm test cờ true cho hồ sơ đang xử lý: được nộp lại; NEEDS_SUPPLEMENT vẫn chuyển RESUBMITTED. DRAFT có cờ true vẫn bị chặn khi intakePaused; bản clone DRAFT cũng vậy.
- [ ] Chạy suite để thấy test API trực tiếp fail trên code hiện tại.
- [ ] Áp dụng policy trên ở service, không chỉ ở frontend. Có thể dùng chung logic quyền chỉnh sửa nếu khớp chính xác bảng, nhưng không gộp với quyền xóa nháp.
- [ ] Trong transaction, đọc lại hồ sơ hiện hành và kiểm tra ID/trạng thái/cờ cho phép nộp. Tính bằng chứng đã nộp từ bản đọc trong transaction để kiểm tra intakePaused. Conditional update hoặc transaction conflict phải bảo vệ quyền vừa kiểm tra, không chỉ dùng snapshot ngoài transaction.
- [ ] Thêm test cờ đổi true -> false trong khi status giữ nguyên trước transaction: không được reset status/result/submittedAt/paperReceivedAt. Giữ kiểm tra cycle version, deadline và cycle lock hiện có.
- [ ] Với request bị từ chối, assert không có thay đổi metadata; với request hợp lệ, giữ semantics metadata hiện tại, không tự thiết kế lại lịch sử thời điểm nộp.
- [ ] Chạy lại suite policy và service; giữ test clone không làm thay đổi hồ sơ gốc.

## Frontend

### F1. Sửa prefill và thứ tự merge trong reducer

**Files:** Modify `frontend/src/features/achievements/components/student-application-stepper.tsx`; Create `frontend/src/features/achievements/lib/student-application-prefill.ts` và `student-application-prefill.test.ts` nếu cần tách helper để test trực tiếp.

**Điểm lỗi:** `pickEmptyFormFields` kiểm tra `value` thay vì `existing`; reducer tiếp tục để trường rỗng hiện tại ghi đè trường vừa được prefill. Họ tên/MSSV/ngày sinh trong ApplicationFormFields không có input để người dùng tự khắc phục.

**Interface đề xuất:** `applyEmptyFormDefaults(current: Partial<ApplicationFormData>, defaults: Partial<ApplicationFormData>): Partial<ApplicationFormData>` trả form sau merge, không mutate input. Import ApplicationFormData từ nguồn type hiện có, không tạo type trùng.

- [ ] Test form `{}` + defaults có fullName/studentCode/dateOfBirth -> nhận đủ chuỗi mặc định.
- [ ] Test current chứa undefined/null/chuỗi trắng -> điền giá trị hợp lệ; current chứa chuỗi không rỗng -> giữ nguyên; defaults undefined/chuỗi trắng -> không xóa giá trị đã có.
- [ ] Test false của commitmentAccepted không bị đổi thành true bởi prefill; không dùng `!existing` như định nghĩa chung của trường rỗng. Không tự động tick cam kết.
- [ ] Chạy test để chứng minh lỗi trước khi sửa; tách helper hiện tại trước nếu cần để test chạm đúng implementation.
- [ ] Sửa helper theo giá trị hiện tại. Dùng helper ở reducer `form_prefill`, áp dụng defaults lên state mới nhất tại thời điểm reducer xử lý action. Không merge ngược khiến `''` trong state thắng defaults hợp lệ.
- [ ] Effect chỉ gửi dữ liệu defaults khi đủ điều kiện; reducer trả lại cùng state nếu không có thay đổi để tránh vòng lặp render. Không prefill hồ sơ lịch sử/đã khóa.
- [ ] Test event order: prefill A -> nhập tay B -> refetch A vẫn giữ B; initialize saved form -> prefill giữ nội dung đã lưu; cùng defaults dispatch lần hai không thay đổi state.
- [ ] Kiểm tra flow hồ sơ mới: các trường hồ sơ tự hiện đầy đủ và bước 1 đi tiếp được sau khi sinh viên tự xác nhận cam kết.

### F2. Mở đúng hồ sơ mà URL chỉ định

**Files:** Modify `frontend/src/features/applications/components/applications-view.tsx`, `frontend/src/features/achievements/components/student-application-stepper.tsx`; kiểm tra link trong `admission-cycle-list.tsx`. Có thể tạo `frontend/src/features/achievements/lib/student-application-target.ts` và `.test.ts` để test resolver.

**Điểm lỗi:** Effect xử lý cycleId trước rồi set applicationId = null, trong khi link từ danh sách chứa cả id và cycleId.

**Contract:** Có application ID cụ thể -> mở đúng record bằng by-id. Chỉ có cycleId -> mở hồ sơ hiện hành và workflow chỉnh sửa bình thường. ID không hợp lệ/không thuộc user -> lỗi rõ ràng, không fallback sang hồ sơ hiện hành.

- [ ] Thêm tests: `?id=A&cycleId=C` mở A; `?id=A` mở A; `?cycleId=C` mở current của C; không query -> danh sách. Fixture có A REJECTED lần 1 và B DRAFT lần 2 cùng C.
- [ ] Test danh sách applications đang loading rồi mới đến: không render nhầm B trong thời gian chờ xác định A. Nếu ID và cycleId không khớp, lấy cycle từ record đã xác minh hoặc báo lỗi, không ghép A với tiêu chí đợt khác.
- [ ] Nếu giữ tương thích `id=<cycleId>` từ link cũ, chỉ fallback sau khi đã phân biệt ID hồ sơ và ID đợt; không để fallback che lỗi không tìm thấy hồ sơ thật.
- [ ] Sửa resolver/effect để ưu tiên id. Cập nhật chỗ tạo link: xem một hồ sơ dùng exact ID; tiếp tục chỉnh sửa hồ sơ hiện hành dùng cycle-only. Không chuyển tất cả link thành history vì sẽ khóa cả bản nháp hiện hành.
- [ ] Xử lý đổi A -> B hoặc đổi cycle khi component không unmount: reset/initialize state theo identity. Có thể dùng key theo `applicationId` hoặc `current:cycleId`; không chỉ giữ boolean initialized cho mọi hồ sơ. Refetch cùng identity không được ghi đè phần đang nhập.
- [ ] Test click row, refresh URL và Back/Forward; assert đúng API/query key được dùng, không chỉ đúng giá trị helper.

### F3. Hiển thị lịch sử ở chế độ chỉ đọc

**Files:** Modify `frontend/src/features/achievements/components/student-application-stepper.tsx`; bổ sung test component theo test harness React/browser hiện có. Đọc config trước khi chọn harness; test helper thuần không đủ chứng minh nội dung được render.

**Điểm lỗi:** `activeTab === 'CRITERIA_INFO' || viewState?.profileBlocked || isHistory` khiến mọi history render danh sách tiêu chí, thay vì nội dung hồ sơ.

- [ ] Thêm case history A có form/minh chứng/nhận xét/kết quả: tab hồ sơ phải thấy dữ liệu A, không chỉ tiêu chí đợt; initialTab APPLY_STEPPER phải được tôn trọng.
- [ ] Bỏ isHistory khỏi điều kiện ép tab tiêu chí. Giữ readOnly khi history; profile hiện tại thiếu thông tin không được che hồ sơ lịch sử đã nộp. Dùng dữ liệu record/snapshot lịch sử, không thay bằng hồ sơ sinh viên mới nhất.
- [ ] Kiểm tra điều hướng bước: xem hồ sơ read-only không bị validation bắt nhập/chọn lại minh chứng trước khi chuyển bước.
- [ ] Ẩn/disable lưu, nộp, rút, đổi minh chứng và xét tuyển lại trực tiếp ở history. API mutation dùng cycleId nên không được cho thao tác từ A rồi tác động lên B. Có thể cung cấp link rõ ràng sang hồ sơ hiện hành để thao tác, không mutation ngay trong history.
- [ ] Test các hành động history không gọi mutation; nếu giữ export/in, dữ liệu phải thuộc A. Tab tiêu chí vẫn hoạt động độc lập, không tự giả định tiêu chí hiện tại là snapshot cũ.
- [ ] Test end-to-end tương tác F2 + F3: A bị từ chối -> clone B -> mở A -> xem nội dung A chỉ đọc -> mở current -> chỉnh sửa B; A không đổi.

## Verification và bàn giao

### Baseline từ review trước, không phải kết quả kiểm chứng sau fix

- Backend và Frontend `pnpm typecheck` đã pass.
- Hai file test state/validation Frontend đã pass 29 tests; chưa bao phủ routing/render/prefill.
- Backend `pnpm test`: 347 pass, 18 fail trong program-cycles.service.spec.ts. Fixture applicationEndAt cố định 2026-10-01 và dùng thời gian thật là nguyên nhân được quan sát. Agent phải chạy lại, không mặc định số lượng này còn đúng.

### Test thời gian và giới hạn scope

- [ ] Nếu tái hiện failure do fixture hết hạn, cố định đồng hồ trong suite bằng fake Date/system time tại một ngày thuộc tháng 09/2026, restore sau test; tránh fake các timer async không cần thiết. Test deadline phải tự đặt thời gian trước/sau hạn và assert tương ứng.
- [ ] Không sửa production deadline, đổi ngày fixture sang một mốc xa tùy ý, skip test hay đổi expected error để làm xanh. Đây là chỉnh test hỗ trợ kiểm chứng; giữ nguyên các test/chức năng không liên quan.
- [ ] Nếu gate còn fail vì task ngoài phạm vi hoặc môi trường, ghi lệnh, lỗi và phạm vi; không tự sửa rộng và không tuyên bố hoàn tất CI. Yêu cầu hướng xử lý khi cần mở rộng scope.

### Lệnh kiểm chứng

Các job bị ảnh hưởng: `ci-backend`, `ci-frontend`; các job build/push/deploy phụ thuộc phía sau, không chạy publish/deploy trong nhiệm vụ này. Workflow dùng Node.js 22 và pnpm 9. Kiểm tra phiên bản thực tế và báo chênh lệch; không tự đổi lockfile/toolchain toàn cục.

Chạy từng lệnh riêng, tại **backend** (Windows dùng pnpm.cmd; phần sau tương đương chính xác pnpm trong workflow):

```powershell
rtk proxy pnpm.cmd install --frozen-lockfile
rtk proxy pnpm.cmd format:check
rtk proxy pnpm.cmd lint
rtk proxy pnpm.cmd typecheck
rtk proxy pnpm.cmd test
rtk proxy pnpm.cmd build
```

Chạy tại **frontend**:

```powershell
rtk proxy pnpm.cmd install --frozen-lockfile
rtk proxy pnpm.cmd format:check
rtk proxy pnpm.cmd lint
rtk proxy pnpm.cmd typecheck
rtk proxy pnpm.cmd exec vitest run --config vitest.auth.config.ts src/features/achievements/lib
```

Lệnh Vitest là bổ sung cho task, không phải gate có sẵn trong workflow. Ghi riêng lệnh chạy test component/browser mới theo harness đã chọn. Chạy build với đúng biến môi trường workflow, ví dụ từ PowerShell:

```powershell
rtk proxy cmd /d /c "set NEXT_PUBLIC_APP_URL=https://kstn.fit.iuh.edu.vn&& pnpm.cmd build"
```

Không lấy việc unit test pass thay cho build/lint. Nếu install/build bị khóa file hoặc phụ thuộc mạng, báo blocker; không xóa thư mục/user data để vượt qua.

### Definition of Done

- [ ] Cả 5 lỗi có test hồi quy chạy được và test gọi đúng implementation/call site.
- [ ] Luồng nháp mới, clone khi tạm dừng, bổ sung khi tạm dừng, mở lịch sử và chuyển về bản hiện hành hoạt động đúng.
- [ ] Các gate liên quan đã pass; nếu có blocker thì ghi rõ phần chưa xác nhận, không đánh dấu toàn bộ hoàn thành.
- [ ] `git diff --check` sạch; so sánh diff cuối với baseline, không mất hunk ngoài task, không stage/commit.
- [ ] Bàn giao: từng lỗi -> file sửa -> test chứng minh; danh sách lệnh và kết quả; blocker còn lại; mọi kiểm tra UI chưa thực hiện. Không chỉ ghi “đã fix”.
