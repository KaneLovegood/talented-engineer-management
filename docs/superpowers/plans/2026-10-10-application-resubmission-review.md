# Application resubmission and review implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement task by task when implementation is requested. Steps use checkboxes. This document authorizes no commit, push, deployment, or production migration.

**Goal:** Đồng bộ luồng nộp, duyệt, nộp lại theo từng thành tích và chặn xét tuyển đầu vào cho sinh viên hiện đang có lớp KSTN.

**Architecture:** Bản nháp độc lập với bản nộp; mỗi lần nộp tạo revision tăng dần. Kết quả duyệt gắn với nội dung và minh chứng của từng thành tích trong một hồ sơ. Backend kiểm tra revision và tư cách nộp trong transaction; Frontend phát hiện bản mới rồi cho GV tải lại có chủ đích.

**Tech Stack:** NestJS, Mongoose/MongoDB transactions, Next.js/React, TanStack Query, pnpm.

**Spec:** Yêu cầu của người dùng trong cuộc trao đổi ngày 2026-10-10; quy tắc và phạm vi chi tiết được ghi ngay dưới đây. Đây là kế hoạch đề xuất, chưa triển khai.

## Quy tắc và phạm vi

- Giữ nguyên quy trình tạo chương trình, tạo bộ tiêu chí và chọn bộ tiêu chí khi tạo đợt.
- Cùng hồ sơ, cùng đợt: thành tích không đổi giữ kết quả và nhận xét; không tự bảo lưu kết quả giữa các đợt.
- Nộp lần đầu/nộp lại thành công đều đặt hồ sơ PENDING. APPROVED, NEEDS_SUPPLEMENT, REJECTED được sửa/nộp lại khi còn hạn và còn đủ điều kiện.
- CLASS_ASSIGNED, CONTINUED, COMPLETED không thuộc tập SV được tự mở lại. Không tự đảo tác động xếp lớp/xác nhận học tiếp/hoàn thành.
- Thành tích mới là PENDING; thành tích đã có kết quả được thay đổi hoặc chủ động yêu cầu duyệt lại là PENDING với nhãn Nộp lại. Kết quả cũ mất hiệu lực trong bản mới nhưng còn lịch sử.
- Lưu nháp không hủy quyết định và không thay đổi dữ liệu GV đang xem. Hủy hiệu lực chỉ xảy ra khi transaction nộp lại thành công.
- Chỉ các bản đã nộp mới xuất hiện trong hàng đợi duyệt. Trạng thái xét duyệt hồ sơ, trạng thái thành tích và trạng thái enrollment là ba khái niệm riêng.
- Hết hạn hoặc kết thúc đợt chặn SV chỉnh sửa/nộp; quyền xử lý của GV tuân theo quy tắc hiện có, không dùng chung guard deadline của SV.
- Đã chốt với người dùng: chỉ chặn mọi đợt ADMISSION khi SV hiện có phân lớp KSTN. Đọc liên kết classId hiện hành trong database; không dùng lastClassId, lịch sử từng xếp lớp, application.status hoặc dữ liệu token để suy ra đang có lớp. ACTIVE với classId null không bị chặn bởi quy tắc này; sau bỏ lớp quyền nộp được xét lại theo ngành/khóa/hạn và điều kiện đợt.
- Mỗi ngành + khóa chỉ có một chương trình; chương trình có thể mở nhiều đợt ADMISSION để bổ sung sĩ số. Không tạo chương trình mới để phục vụ tái xét tuyển.
- SV bị loại khỏi lớp vì không hoàn thành xét học tiếp được nộp hồ sơ ở đợt ADMISSION tương lai khi đáp ứng điều kiện đợt. Không chặn bởi enrollment REMOVED, hồ sơ từng trúng tuyển hoặc lịch sử từng có lớp. Quyết định Không đạt và thao tác loại khỏi lớp là hai bước phân biệt; quyền mở lại khi việc loại khỏi lớp có hiệu lực.
- Các trạng thái lịch sử khác không được dùng như bằng chứng đang có lớp; điều kiện đợt vẫn áp dụng. Không tự phục hồi tư cách học hoặc kết quả cũ chỉ vì SV nộp hồ sơ mới.
- PROMOTION/COMPLETION chỉ cho nộp theo hồ sơ thuộc roster và enrollment đúng SV, đúng chương trình. Không tạo hồ sơ tự do vào đợt ngoài roster.
- Không xóa hoặc tự sửa kết quả lịch sử, không tự gửi thông báo bù cho dữ liệu cũ.

## Backend

### B1. Thống nhất điều kiện hiển thị và quyền nộp

**Files:** `backend/src/achievements/achievements.service.ts`, `achievement.types.ts`, `application-workflow.ts`, `achievements.service.spec.ts`, `application-workflow.spec.ts`; `backend/src/enrollments/enrollments.service.ts` và các đường ghi enrollment/xếp lớp gọi chung guard.

- [ ] Viết test: đúng ngành và khóa được thấy đợt; cùng khoa khác ngành bị loại; thiếu thông tin không trả toàn bộ đợt; quyền xem hồ sơ cũ vẫn giữ.
- [ ] Tạo helper eligibility dùng chung cho list/detail/create draft/save/submit/reapply. ADMISSION khớp ngành và khóa; khoa phải nhất quán với ngành, không là nhánh OR mở rộng quyền.
- [ ] Trả capability `canSubmit`, `canEdit`, `blockedReasonCode` cho Frontend. Tách quyền đọc lịch sử khỏi quyền ghi.
- [ ] Kiểm tra phân lớp hiện hành trong database, chặn ADMISSION nếu đang có lớp, trả `403 ADMISSION_BLOCKED_BY_CLASS_ASSIGNMENT`. Không chặn chỉ vì enrollment ACTIVE. Với dữ liệu lịch sử không nhất quán (classId trỏ lớp đã xóa hoặc phân lớp đã hết hiệu lực), báo trong migration dry-run để xử lý theo nguồn phân lớp chuẩn, không tự đoán bằng status hồ sơ.
- [ ] Test ACTIVE + classId null không bị guard này chặn; có lớp bị chặn; bỏ lớp cho phép xét quyền nộp lại; chuyển lớp vẫn chặn; lastClassId còn giá trị không gây chặn. Rà guard hồ sơ khác cùng chương trình để hồ sơ lịch sử không vô tình thay thế điều kiện đang có lớp.
- [ ] Giữ điều kiện roster của PROMOTION/COMPLETION; test SV ngoài roster bị chặn dù có lớp, và đúng roster nộp được khi còn hạn.
- [ ] Kiểm tra lại trước commit. Submit ADMISSION và xếp lớp phải cùng ghi một khóa theo studentId trong transaction (tái sử dụng nếu đã có; nếu chưa, thêm collection khóa với studentId unique). Chỉ đọc enrollment trong transaction không đủ chống hai thao tác đồng thời ở hai đợt.
- [ ] Test xếp lớp và nộp đầu vào đồng thời: tuần tự hóa hợp lệ; nếu xếp lớp thắng thì nộp bị từ chối; nếu nộp thắng trước thì lịch sử nộp vẫn hợp lệ và sau xếp lớp không được nộp tiếp. Không tự hủy hồ sơ đã nộp ở đợt khác.
- [ ] Bổ sung test luồng trọn vòng: vào lớp đợt A → xét học tiếp không đạt → loại khỏi lớp → nộp đợt B cùng chương trình → duyệt đạt → xếp lớp lại. Hồ sơ B độc lập hồ sơ A; không áp giới hạn reapply trong cùng đợt lên đợt mới.
- [ ] Rà đường xác nhận loại khỏi lớp để classId hiện hành được gỡ nguyên tử, lịch sử lớp được bảo lưu. Nếu REMOVED còn classId phục vụ lịch sử, chuẩn hóa về lastClassId/lịch sử; không coi đó là phân lớp hiện hành.
- [ ] Hoàn thiện xếp lớp sau tái trúng tuyển: enrollment REMOVED cũ giữ nguyên lịch sử, tạo enrollment ACTIVE mới liên kết hồ sơ/đợt mới; nếu đang có enrollment ACTIVE không lớp thì tái sử dụng enrollment đó, ghi lịch sử nguồn tuyển sinh trước khi cập nhật liên kết admissionApplicationId/đợt hiện hành. Không để nhánh bỏ qua studentId đã ACTIVE làm mất thao tác xếp lớp mới. Bảo đảm một enrollment ACTIVE cho mỗi student/program và kiểm tra sức chứa lớp trong transaction.
- [ ] Undo loại khỏi lớp sau khi SV đã tái nhập học phải trả conflict khi phục hồi gây hai phân lớp/enrollment ACTIVE; không được đảo enrollment mới hoặc xóa hồ sơ tái xét tuyển.

### B2. Tách bản nháp và bản nộp, bổ sung revision

**Modify:** `backend/src/achievements/schemas/application.schema.ts`, `schemas/application-achievement.schema.ts`, `achievements.service.ts`, `achievement.types.ts`, `dto/save-application-draft.dto.ts`.
**Create:** `backend/src/achievements/schemas/application-submission.schema.ts`, `application-submission.ts`, `application-submission.spec.ts`; đăng ký schema trong module achievements.

**Contract đề xuất:**

- `submissionRevision: number`: tăng đúng một lần khi nộp thành công, không tăng khi lưu nháp hoặc duyệt.
- `reviewRevision: number`: tăng khi kết quả duyệt thay đổi; dùng chống ghi đè giữa nhiều GV hoặc khi chốt kết quả.
- `draftRevision: number`: chống tab SV cũ ghi đè bản nháp mới.
- `contentFingerprint: string`: hash dữ liệu khai báo và fileId/checksum đã chuẩn hóa; bỏ URL tạm, thứ tự file, trạng thái/nhận xét review, timestamp.
- `isResubmitted`, `lastChangedSubmissionRevision`, `reviewedSubmissionRevision`: metadata từng dòng thành tích.
- Payload nộp: `expectedDraftRevision`, `expectedSubmissionRevision`, `resubmitAchievementIds`, `acknowledgeInvalidation`. Các ID phải thuộc hồ sơ; không tin danh sách ảnh hưởng do client tính.
- Payload duyệt: `expectedSubmissionRevision`, `expectedReviewRevision`; duyệt thành tích thêm ID dòng và fingerprint. Trả `409 APPLICATION_SUBMISSION_CHANGED` hoặc `APPLICATION_REVIEW_CHANGED` khi dữ liệu cũ.

- [ ] Viết test snapshot/fingerprint: đổi nội dung hoặc file làm đổi hash; chỉ đổi thứ tự file không đổi hash; cùng sourceAchievementId nhưng file khác vẫn được nhận diện là thay đổi.
- [ ] Lưu selection nháp riêng trên application; `application_achievements` giữ bản đã nộp hiện hành. Ngừng xóa/tạo lại các dòng đã nộp khi save draft.
- [ ] Lưu revision snapshot bất biến gồm form, selections, minh chứng và quyết định trước khi bị thay thế; unique `(applicationId, submissionRevision)`.
- [ ] Reviewer detail/scoring chỉ đọc snapshot đã nộp; màn hình SV trả cả kết quả bản đã nộp và bản nháp đang sửa theo contract rõ ràng.
- [ ] Giữ ID dòng cho thành tích không đổi. Chuẩn hóa và so sánh toàn bộ dữ liệu, không dựa riêng sourceAchievementId.
- [ ] Test sửa achievement gốc hoặc lưu draft không làm thay đổi snapshot/minh chứng GV đang duyệt. Kiểm tra đường tải file vẫn đọc được bằng chứng lịch sử theo quyền, kể cả file nguồn bị xóa mềm.

### B3. Nộp lại có chọn lọc và lịch sử quyết định

**Files:** `achievements.service.ts`, `application-workflow.ts`, `application-workflow.spec.ts`, `achievements.service.spec.ts`, `schemas/application-status-transition.schema.ts`.

- [ ] Test trước: thêm C vào hồ sơ có A đạt/B cần bổ sung; A và B không đổi giữ kết quả, C pending. Sửa B chỉ reset B. Chủ động chọn duyệt lại A không đổi nội dung vẫn reset A.
- [ ] Cho APPROVED/REJECTED nộp lại cùng hồ sơ; cập nhật mọi guard sửa/nộp. Ngừng dùng tạo attempt mới làm luồng UI cho REJECTED. Giữ attempt lịch sử; endpoint reapply cũ không được tạo luồng song song vượt quyền.
- [ ] Trong cùng transaction: kiểm tra hạn/quyền/revision, validate form/evidence, tính diff, lưu lịch sử, cập nhật snapshot, reset đúng dòng thay đổi/được chọn, đặt hồ sơ PENDING, tăng revision/count.
- [ ] Nếu có quyết định mất hiệu lực mà chưa xác nhận, trả lỗi nghiệp vụ `RESUBMISSION_CONFIRMATION_REQUIRED` cùng danh sách ảnh hưởng; UI yêu cầu xác nhận rồi gửi lại cùng revision.
- [ ] Nộp lại không đổi dữ liệu và không chọn duyệt lại: trả `APPLICATION_NO_CHANGES`, không reset hồ sơ, không tăng count, không gửi thông báo.
- [ ] Dòng bị bỏ khỏi hồ sơ không tính điểm bản mới; giữ snapshot và quyết định trong lịch sử. Hủy hiệu lực quyết định chung cũ, xóa quyết định/nhận xét chung khỏi kết quả hiện hành, giữ chúng trong lịch sử.
- [ ] Tính lại điểm xem trước và điểm đã duyệt theo đúng policy; không giữ rank/result/điểm cuối cũ như kết quả còn hiệu lực khi trở về PENDING.
- [ ] Test submit thất bại không mất trạng thái/nhận xét; request lặp không tạo revision/thông báo trùng; thay bộ tiêu chí dùng nhánh reset riêng, không vô tình bảo lưu kết quả theo mã tiêu chí trùng.
- [ ] Undo quyết định trước lần nộp lại phải bị từ chối vì phụ thuộc đã thay đổi, không phục hồi kết quả của bản cũ vào bản mới.

### B4. Duyệt an toàn và phát hiện bản mới

**Files:** `reviewer-applications.controller.ts`, `reviewer-applications.controller.spec.ts`, `dto/update-application-decision.dto.ts`, `achievements.service.ts`; DTO duyệt thành tích chuyển thành class có validation runtime nếu đang là inline type.

- [ ] Thêm endpoint GET `/reviewer/applications/:id/revision`, kiểm tra cùng quyền với detail, trả `{ submissionRevision, reviewRevision, submittedAt }`.
- [ ] Trong mọi thao tác duyệt/chốt/bulk review, so revision client đã xem với revision hiện tại và ghi bằng điều kiện nguyên tử trong transaction; không tự retry quyết định trên bản mới.
- [ ] Test GV tải revision 1, SV nộp revision 2, GV duyệt/chốt revision 1 bị 409 và không ghi quyết định. Test hai GV cùng sửa và request chốt dùng dữ liệu review cũ.
- [ ] Giữ audit actor/time/reason/before/after/revision. Nếu chỉ review thay đổi, FE cũng phải tải lại trước thao tác phụ thuộc vào kết quả đó.

### B5. Thông báo, chuyển đổi dữ liệu và tài liệu

**Files:** `backend/src/notifications/notifications.service.ts`, notification type/schema hiện có; `backend/src/achievements/achievement.types.ts`; các phần spec 02/03/05/06/07/08 liên quan.

- [ ] Phân biệt nộp mới/nộp lại; nội dung nộp lại là “Sinh viên đã cập nhật hồ sơ”, có applicationId và submissionRevision, không chứa minh chứng nhạy cảm.
- [ ] Gửi sau commit; chống trùng theo application/revision/recipient. Kênh phát hiện revision trên màn hình là cơ chế bảo đảm nhận biết, không phụ thuộc gửi notification thành công.
- [ ] API SV thống nhất `decisionReason` và `reviewStatus`/`reviewerComment` từng thành tích; không đồng nhất trạng thái achievement dùng chung với review của từng hồ sơ.
- [ ] Thêm script migration có dry-run, idempotent, báo số lượng và bản ghi thiếu dữ liệu: draft revision 0; bản đã nộp có baseline snapshot từ dữ liệu đang lưu; không suy đoán lịch sử không có bằng chứng.
- [ ] Giữ nguyên quyết định cũ, không gọi baseline là bản nộp gốc được phục dựng nếu dữ liệu trước đây đã bị thay đổi. Kiểm tra cả historical attempts và paper applications.
- [ ] Cập nhật spec đã cũ về reset toàn bộ, reapply giới hạn và bảo lưu review trong cùng đợt; thêm bootstrap/OpenAPI probe cho DTO/schema mới.

## Frontend

### F1. Đồng bộ contract, quyền và nhãn trạng thái

**Files:** `frontend/src/features/achievements/types/achievement.types.ts`, `api/achievements.api.ts`, `lib/student-application-state.ts`, `lib/student-application-state.test.ts`, `components/admission-cycle-list.tsx`, `components/student-application-stepper.tsx`; `frontend/src/features/admission-cycles/api/admission-cycles.api.ts` và các type liên quan.

- [ ] Thêm revision/capability/metadata nộp lại; API mutation gửi expected revisions và đọc mã lỗi cụ thể.
- [ ] Hiển thị PENDING là “Chờ duyệt” ở SV/GV, danh sách và chi tiết.
- [ ] Quyền sửa/nộp dùng capability Backend; cho sửa hồ sơ đạt/cần bổ sung/không đạt khi đủ điều kiện. Bỏ nhánh dựa riêng mode SUBMITTED khiến trạng thái sau xếp lớp cũng hiện nút sửa.
- [ ] Không hiện đợt đầu vào như một cơ hội có thể nộp khi hiện đang có lớp; hồ sơ lịch sử vẫn xem được. Sau bỏ lớp, refresh capability để hiện lại các đợt đủ điều kiện dù enrollment còn ACTIVE. Link trực tiếp/tab cũ nhận lỗi rõ và refresh capability.
- [ ] Xét học tiếp/hoàn thành chỉ hiện thao tác nộp với hồ sơ trong roster; hiển thị lý do nếu không đủ quyền hoặc đã hết hạn.
- [ ] Test ma trận trạng thái/capability/deadline, cả đã đạt nhưng chưa xếp lớp và đã xếp lớp.

### F2. SV chỉnh sửa và nộp lại từng thành tích

**Files:** `components/student-application-stepper.tsx`, `components/achievement-selector.tsx`, `api/achievements.api.test.ts`; thêm helper/test diff hiển thị tại `lib/application-resubmission.ts` và `.test.ts`.

- [ ] Tách hiển thị kết quả bản đã nộp với bản nháp đang sửa. Hiển thị trạng thái/nhận xét cho mọi kết quả, dùng `decisionReason` thống nhất.
- [ ] Cho chọn “Nộp lại để duyệt” với thành tích đã có kết quả, kể cả không sửa nội dung; sửa nội dung/minh chứng tự đánh dấu ảnh hưởng.
- [ ] Modal trước nộp liệt kê đúng thành tích mất hiệu lực. Copy: “Kết quả duyệt trước của các thành tích này sẽ không còn hiệu lực sau khi nộp lại. Thành tích chuyển về Chờ duyệt và cần được giảng viên duyệt lại.” Với thành tích đạt nói rõ kết quả Đạt sẽ bị hủy hiệu lực.
- [ ] Nhấn hủy không nộp, không mất kết quả. Chỉ sau response thành công hiển thị Chờ duyệt · Nộp lại; thành tích mới chỉ Chờ duyệt; dòng không đổi giữ nguyên.
- [ ] Conflict revision tải lại dữ liệu có kiểm soát, không tự gửi lại quyết định xác nhận. Disable double submit; xử lý mất mạng để người dùng kiểm tra revision trước khi thử lại.

### F3. GV nhận biết bản cũ và tải bản mới

**Files:** `frontend/src/features/admission-cycles/components/application-detail-view.tsx`, `components/admission-cycle-applications-view.tsx`, màn hình duyệt theo tiêu chí/bulk hiện có; `api/admission-cycles.api.ts`.

- [ ] Poll endpoint revision mỗi 10 giây khi tab đang hiển thị; kiểm tra ngay khi focus/reconnect. Cache detail đang duyệt không tự bị thay nội dung do background refetch.
- [ ] Khi submissionRevision mới hơn: banner “Sinh viên đã cập nhật hồ sơ. Tải bản mới để tiếp tục duyệt.” và nút “Tải bản mới”; khóa thao tác duyệt/chốt dựa trên bản cũ.
- [ ] Bấm tải mới mới thay detail và cập nhật revision. Nhận xét nháp key theo application/revision/dòng; giữ nháp cho dòng fingerprint không đổi, cảnh báo nháp dòng đã đổi và không tự gắn sang minh chứng mới.
- [ ] Giữ kết quả các dòng không đổi, tập trung vào dòng pending; hiển thị Nộp lại đúng từng dòng và lịch sử khi cần đối chiếu.
- [ ] Lỗi 409 cũng kích hoạt cùng banner ngay cả trước lần polling kế tiếp. Lỗi mạng không được diễn giải là đang xem bản mới nhất.
- [ ] Test hai phiên GV/SV: giữ bản đang xem, phát hiện sau tối đa một chu kỳ poll khi kết nối bình thường, tải mới và không bắt duyệt lại dòng không đổi.

### F4. Thông báo và nhất quán các màn hình

**Files:** `frontend/src/features/notifications/types/notifications.types.ts`, `components/notification-center.tsx`; danh sách applications, dashboard và các nhãn trạng thái dùng chung.

- [ ] Phân biệt thông báo nộp mới/cập nhật; liên kết đến đúng hồ sơ. Không tự thay detail đang được duyệt khi notification đến.
- [ ] Đọc cùng contract cho trạng thái, nhận xét, số lần nộp lại. Xóa copy cũ ám chỉ REJECTED chỉ được tạo một hồ sơ xét lại.
- [ ] Kiểm tra UI bàn phím, loading/error, mobile với các thành phần sẵn có; không redesign ngoài phạm vi.

## Thứ tự thực hiện và kiểm chứng

1. B1 theo quy tắc đã chốt chỉ chặn khi hiện có lớp, và contract B2.
2. B2 → B3 → B4 → B5; có test giao dịch trước khi nối giao diện.
3. F1 → F2 → F3 → F4; cập nhật mọi caller khi revision trở thành bắt buộc.
4. Migration dry-run trên bản sao dữ liệu; không chạy production trong nhiệm vụ triển khai code.
5. Kiểm thử tích hợp, kiểm thử hai phiên, CI; chỉ sau đó đề xuất phát hành Backend/Frontend đồng bộ để tránh client cũ thiếu revision.

### Ma trận nghiệm thu bắt buộc

| Tình huống | Kết quả |
|---|---|
| Nộp lần đầu | Hai phía Chờ duyệt, dòng mới pending |
| SV lưu nháp khi GV đang duyệt | Bản GV và kết quả hiện hành không đổi |
| Nộp thêm C, A đã đạt không đổi | A giữ đạt, C pending, GV nhận banner |
| Sửa dữ liệu/file B cùng ID nguồn | Chỉ B pending + Nộp lại |
| Chủ động nộp lại A đạt không sửa | Xác nhận rồi A pending + Nộp lại |
| Nộp lại từ ba kết luận hồ sơ | Cùng hồ sơ về PENDING, lịch sử còn nguyên |
| GV bấm duyệt/chốt bản cũ | 409, không ghi đè bản mới |
| Hai tab SV / hai GV | Không mất cập nhật, không tăng revision trùng |
| Nộp thất bại / hủy xác nhận | Kết quả cũ còn hiệu lực |
| Đã vào lớp, nộp ADMISSION qua API/tab cũ | Bị chặn; hồ sơ cũ vẫn xem được |
| Đã bỏ lớp, ACTIVE + classId null | Không bị chặn vì enrollment; xét quyền nộp theo điều kiện đợt |
| Bị loại sau xét học tiếp, đăng ký đợt tương lai | Tạo hồ sơ mới cùng chương trình, không bị lịch sử chặn |
| Tái trúng tuyển và xếp lớp | Phân lớp hợp lệ, một enrollment ACTIVE, lịch sử lần học trước còn nguyên |
| Undo loại khỏi lớp sau khi tái nhập học | Conflict nếu phục hồi gây trùng tư cách/phân lớp |
| Chuyển lớp / chỉ còn lastClassId lịch sử | Chuyển lớp vẫn chặn; chỉ còn lịch sử không gây chặn |
| Đã vào lớp, đúng roster PROMOTION/COMPLETION | Nộp được khi còn hạn |
| Ngoài roster dù đang có lớp | Không được tự tạo/nộp hồ sơ |
| Xếp lớp đồng thời nộp đầu vào | Tuần tự hóa theo SV, không vượt điều kiện |
| Hết hạn / trạng thái đã xác nhận | SV không tự mở lại hồ sơ |
| Undo quyết định trước revision mới | Bị chặn, không phục hồi kết quả lỗi thời |
| Paper / thay bộ tiêu chí / dữ liệu cũ | Giữ validation riêng và lịch sử, không reset lan |

### CI theo `.github/workflows/ci-cd.yaml`

Node.js 22, pnpm 9 như workflow. Trên Windows dùng `pnpm.cmd` và prefix `rtk`; không nâng package manager hay sửa lockfile ngoài phạm vi.

Trong `backend/`, chạy lần lượt:

```powershell
rtk pnpm.cmd install --frozen-lockfile
rtk pnpm.cmd format:check
rtk pnpm.cmd lint
rtk pnpm.cmd typecheck
rtk pnpm.cmd test
rtk pnpm.cmd build
```

Trong `frontend/`, chạy lần lượt:

```powershell
rtk pnpm.cmd install --frozen-lockfile
rtk pnpm.cmd format:check
rtk pnpm.cmd lint
rtk pnpm.cmd typecheck
$env:NEXT_PUBLIC_APP_URL = 'https://kstn.fit.iuh.edu.vn'
rtk pnpm.cmd build
```

Frontend workflow không có test job. Chạy thêm các test nghiệp vụ đã có/được thêm bằng runner hiện hữu; xác minh cấu hình runner trước khi chọn lệnh, không giả định `pnpm test` tồn tại. Backend test concurrency phải thực sự chạy trên MongoDB replica set hoặc harness tích hợp hỗ trợ transaction; mock unit test không chứng minh race đã được xử lý.

Các job prepare/build-and-push/deploy là downstream khi phát hành, không chạy push image/deploy trong bước lập kế hoạch. Nếu bất kỳ gate nào bị chặn bởi môi trường, báo đúng gate và nguyên nhân; không tuyên bố CI xanh. Báo riêng kiểm thử UI, integration và OpenAPI, không gộp với typecheck.

## Review focus

- Nội dung/file thay đổi giữ nguyên source ID không được giữ nhầm kết quả đạt (B2/B3).
- Autosave không làm thay đổi dữ liệu reviewer hoặc khôi phục dữ liệu nháp cũ sau submit (B2/F2).
- Guard enrollment áp dụng toàn bộ entry point và race giữa hai đợt khác nhau (B1).
- Snapshot/file lịch sử còn đọc được, không biến URL tạm thành nội dung để so sánh (B2/B5).
- Chốt/undo/bulk và client cũ không vượt revision guard (B4/F3).

## Trạng thái tài liệu

Chỉ tạo kế hoạch. Chưa sửa mã sản phẩm, chưa chạy test/build/migration. Người dùng đã chốt chỉ chặn khi hiện có lớp; enrollment ACTIVE không có lớp không bị chặn bởi quy tắc mới. Tái xét tuyển trong đợt tương lai sau khi bị loại khỏi lớp đã được đưa vào phạm vi, bao gồm xếp lớp lại và bảo lưu lịch sử.
