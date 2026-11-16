# Bàn giao backend Companion Panel

Phạm vi: backend Tasks 1–5 của [kế hoạch](../superpowers/plans/2026-11-16-companion-panel.md). Đã thêm source, DTO và test; chưa chạy test/lint/typecheck/build hoặc thử với MongoDB thật theo ràng buộc của kế hoạch. Không commit. Frontend Tasks 6–10 dành cho agent tiếp theo.

## Điểm bắt đầu

- Module: `backend/src/user-workspace/user-workspace.module.ts`, đã import trong `backend/src/app.module.ts`.
- Response chuẩn: `backend/src/user-workspace/user-workspace.types.ts`. Frontend sao chép các interface response trong file này, dùng `id`, không dùng `_id`.
- Request DTO: `backend/src/user-workspace/dto/{note,task,calendar,contact}.dto.ts`.
- Bốn controller và service tương ứng trong `controllers/` và `services/`.
- Bốn collection mới: `user_notes`, `user_tasks`, `user_events`, `user_contacts`.

## Quy tắc HTTP và tài khoản

- Base URL `/api/user-workspace`; qua `apiClient` sẵn có, URL truyền cho client là `/user-workspace/...` vì client đã có prefix `/api`.
- Mọi tài khoản đã đăng nhập đều được dùng, không cần quyền quản trị. Dùng `AccessTokenGuard`, `RolesGuard` và guard CSRF toàn cục. Cookie/CSRF do client hiện tại xử lý.
- Backend lấy chủ sở hữu từ `@CurrentUser().id`. Không gửi `userId`, `_id`, `quotaSlot`, timestamps hoặc các field ngoài DTO: validation toàn cục từ chối field lạ.
- Không có endpoint đọc dữ liệu workspace của user khác. PATCH/DELETE id không tồn tại hoặc thuộc tài khoản khác đều trả 404 `NOT_FOUND`.
- GET/PATCH thành công: 200; POST: 201; DELETE: 204, không có body. Client không parse JSON cho DELETE.
- Response JSON là trực tiếp array/object, không bọc `{ data: ... }`. Với Axios, đọc `response.data`.
- Không có optimistic concurrency/revision token trong API này. PATCH chỉ cập nhật field đã gửi; nhiều tab sửa cùng field thì lần ghi cuối thắng. Frontend chỉ gửi field đang thay đổi, không phát lại snapshot cũ.

## API ghi chú

| Method | Route | Body / kết quả |
|---|---|---|
| GET | `/notes` | `NoteResponse[]`, ghim trước rồi `updatedAt` giảm dần |
| POST | `/notes` | `CreateNoteDto` → `NoteResponse` |
| PATCH | `/notes/:id` | `UpdateNoteDto` → `NoteResponse` |
| DELETE | `/notes/:id` | 204 |

```ts
interface CreateNoteDto {
  title?: string;        // trim, tối đa 200; mặc định ''
  content: string;       // trim, không rỗng, tối đa 5000
  color?: 'default' | 'yellow' | 'green' | 'blue' | 'purple' | 'rose';
  isPinned?: boolean;    // mặc định false
}
type UpdateNoteDto = Partial<CreateNoteDto>;
```

Không field nào nhận `null`. PATCH chỉ ghim có thể gửi `{ "isPinned": true }`. Tối đa 200 ghi chú/tài khoản.

## API nhiệm vụ

| Method | Route | Body / kết quả |
|---|---|---|
| GET | `/tasks` | `TaskResponse[]` |
| POST | `/tasks` | `{ title, dueDate? }` → `TaskResponse` |
| PATCH | `/tasks/:id` | `{ title?, dueDate?, isCompleted? }` → `TaskResponse` |
| DELETE | `/tasks/:id` | 204 |

- `title`: trim, không rỗng, tối đa 300; không nhận `null`.
- `dueDate`: ISO 8601 hoặc `null`. Bỏ qua = giữ nguyên khi PATCH; gửi `null` = xóa hạn. Giá trị ngày `YYYY-MM-DD` từ input date được chấp nhận; response luôn là timestamp UTC dạng ISO.
- `isCompleted`: boolean, chỉ có trong PATCH; tạo mới luôn chưa hoàn thành.
- Gửi `isCompleted: true` đặt `completedAt` theo thời gian server; `false` xóa `completedAt`. Không gửi field này thì giữ nguyên trạng thái và thời điểm hoàn thành.
- Response có `id`, `title`, `dueDate`, `isCompleted`, `completedAt`, `createdAt`; không có `updatedAt` theo contract kế hoạch.
- Backend sort `{ isCompleted: 1, dueDate: 1, createdAt: 1 }` theo kế hoạch. Mongo đưa null lên trước: **frontend cần `sortTasks` đưa hạn null xuống cuối trong từng nhóm**, rồi `createdAt` tăng dần. Không mutate cache/input.
- Tối đa 500 nhiệm vụ/tài khoản, gồm cả đã hoàn thành.

## API lịch và sự kiện

| Method | Route | Body / kết quả |
|---|---|---|
| GET | `/calendar?from=<ISO>&to=<ISO>` | `{ items: CalendarItemResponse[] }`, tăng dần theo `startTime` |
| POST | `/events` | `{ title, startTime, endTime, location? }` → `CalendarItemResponse` |
| DELETE | `/events/:id` | 204, chỉ xóa sự kiện cá nhân |

- `title`: trim, không rỗng, tối đa 200.
- `startTime`, `endTime`: ISO 8601 bắt buộc. Nên gửi `Date.toISOString()` để xác định múi giờ rõ ràng.
- `location`: chuỗi trim tối đa 300 hoặc `null`, mặc định `null`.
- `to` phải lớn hơn `from`, chênh lệch tối đa đúng 62 × 24 giờ.
- `endTime < startTime` bị từ chối; bằng nhau được chấp nhận theo kế hoạch.
- Tối đa 500 sự kiện cá nhân/tài khoản; mốc hệ thống không tính vào quota này.

```ts
interface CalendarItemResponse {
  id: string;
  source: 'PERSONAL' | 'CYCLE';
  title: string;
  startTime: string;
  endTime: string;
  location: string | null;
  cycleId: string | null;
}
```

Mốc đợt lấy từ mọi đợt chưa xóa, trạng thái `IN_PROGRESS` hoặc `ENDED`, không lọc ngành/chương trình hoặc vai trò hiện tại. Bốn nhãn:

| Field | Nhãn |
|---|---|
| `applicationStartAt` | Mở nhận hồ sơ |
| `applicationEndAt` | Hạn nộp hồ sơ |
| `reviewStartAt` | Bắt đầu xét duyệt |
| `reviewEndAt` | Kết thúc xét duyệt |

Mốc có id `cycle:<cycleId>:<field>`, title `<nhãn> · <cycle.name>`, `startTime === endTime`, `location: null`, source `CYCLE`; chỉ xem, không hiện nút xóa. Sự kiện cá nhân có source `PERSONAL`, `cycleId: null`.

**Biên khoảng theo kế hoạch:** mốc hệ thống thuộc `[from, to]` (bao gồm hai đầu); sự kiện cá nhân dùng `startTime < to && endTime >= from`. Khi lấy khoảng từ nửa đêm hôm nay tới nửa đêm ngày sau, mốc đúng nửa đêm ngày sau có thể xuất hiện trong response của cả hai ngày. Frontend có thể lọc mốc sang `[from, to)` khi dựng ngày; sự kiện kéo dài qua nửa đêm phải cắt tọa độ hiển thị theo ngày đang xem. Backend giữ nguyên thời gian gốc của sự kiện, không cắt theo khoảng truy vấn.

## API liên lạc

| Method | Route | Body / kết quả |
|---|---|---|
| GET | `/contacts?q=<optional>` | `{ system: SystemContactResponse[], personal: PersonalContactResponse[] }` |
| POST | `/contacts` | `CreateContactDto` → `PersonalContactResponse` |
| DELETE | `/contacts/:id` | 204, chỉ liên hệ cá nhân |

```ts
interface CreateContactDto {
  name: string;               // trim, không rỗng, tối đa 120
  email?: string | null;      // email hợp lệ, tối đa 254
  phone?: string | null;      // trim, tối đa 30
  role?: string | null;       // trim, tối đa 120; nhãn tự nhập, không phải RoleCode
  department?: string | null; // trim, tối đa 120
}
```

- `q`: tối đa 100 ký tự trước trim; rỗng hoặc toàn khoảng trắng = không lọc. Tìm không phân biệt hoa/thường theo tên/email; ký tự regex được coi là chữ thường, không được thực thi như pattern của người dùng.
- Nhóm hệ thống: tài khoản ACTIVE có role `KSTN_PROGRAM_COORDINATOR`, `FACULTY_ADMINISTRATOR`, `ACADEMIC_AFFAIRS_REPRESENTATIVE`, `MAJOR_HEAD`; loại chính tài khoản hiện tại. Chỉ trả `id`, `name`, `email`, `role: RoleCode`; không trả password, phone hoặc thông tin tài khoản khác.
- Tối đa 50 kết quả hệ thống cho một truy vấn, sort tên tăng dần. Đây là giới hạn kết quả tìm kiếm, chưa có phân trang/total.
- Nhóm cá nhân: chỉ user hiện tại, tối đa 200, sort tên tăng dần. Response có `id`, `name`, `email`, `phone`, `role`, `department`; các field tùy chọn vắng mặt được trả `null`.
- Nếu không nhập email, bỏ field hoặc gửi `null`. Chuỗi email rỗng không hợp lệ; frontend nên chuyển ô trống thành `null`.
- Danh bạ hệ thống chỉ xem; id user hệ thống truyền vào DELETE không xóa tài khoản hoặc liên hệ của người khác.

## Lỗi

Lỗi theo `DomainExceptionFilter` hiện tại, dạng `{ statusCode, code, message, details?, path, timestamp }`.

| HTTP / code | Tình huống |
|---|---|
| 400 `VALIDATION_FAILED` | Vượt quota, khoảng lịch sai/quá 62 ngày, thời gian sự kiện không hợp lệ hoặc kết thúc trước bắt đầu |
| 404 `NOT_FOUND` | Không tìm thấy bản ghi thuộc tài khoản đang gọi |
| 409 `CONFLICT` | Slot liên tục bị tranh chấp sau số lượt thử giới hạn; báo người dùng thử lại |
| 400 từ ValidationPipe | Field lạ, thiếu field bắt buộc, sai kiểu, null không hợp lệ, vượt độ dài, ISO/email sai |
| 401 / 403 | Theo guard đăng nhập/CSRF hiện tại |

Không giả định lỗi ValidationPipe có code `VALIDATION_FAILED`: filter hiện tại có thể dùng `Bad Request`/`HTTP_400`. Dùng helper lỗi có sẵn của frontend để lấy `message`.

## Quota và triển khai

Kế hoạch ban đầu dùng `countDocuments → create`, có race khi tạo đồng thời. Bản triển khai thêm field **nội bộ** `quotaSlot` có miền `0..limit-1`, unique index `{ userId: 1, quotaSlot: 1 }` trong từng collection. Helper `services/workspace-quota.ts` đợi `model.init()`, tìm slot trống, tạo, và thử lại chỉ khi unique slot bị tranh chấp. Xóa bản ghi giải phóng slot; không dùng thêm collection, không sửa schema auth, không cần transaction cho bước này.

Response không lộ slot và DTO không nhận slot. Bảo đảm quota phụ thuộc unique index được tạo thành công. Cấu hình Mongoose hiện tại không tắt `autoIndex`; các collection đều mới nên không có migration dữ liệu cũ theo repository. Nếu triển khai có tắt `autoIndex`, phải tạo các index được khai báo trong schema trước khi nhận ghi. Chưa xác minh index hoặc quota với MongoDB thật trong lượt này.

## Việc frontend tiếp tục

1. Thực hiện Tasks 6–10 của kế hoạch, bắt đầu bằng types và API client theo source backend hiện tại.
2. Query nên gắn `user.id` vào key để cách ly dữ liệu khi chuyển tài khoản, và vô hiệu hóa query khi không có user. Các key cố định trong kế hoạch cần cân nhắc điểm này. Logout UI hiện tại có `queryClient.clear()`, nhưng vẫn cần bảo vệ response/mutation cũ khi đổi phiên. Không persist dữ liệu ghi chú/liên hệ vào store rail.
3. Chỉ lưu trạng thái rail/drawer theo yêu cầu; fetch dữ liệu khi mở tool. Mutation thành công invalidate đúng tài khoản và tool; toggle task optimistic có rollback.
4. Chỉ gửi field sửa trong PATCH. Không tự thêm `userId`, `source`, `completedAt`, `revision` vào request body.
5. Thực hiện quy tắc null-last cho tasks, biên ngày và cắt sự kiện qua ngày nêu trên. Không hiện thao tác xóa mốc/nhân sự hệ thống.
6. Tích hợp shell/UI, responsive, accessibility và token màu theo hướng dẫn frontend. Không cần sửa backend để render bốn panel.

## Trạng thái xác minh và rà soát

- Đã viết 6 file test: 4 service, DTO, quota. Helper test đặt trong `backend/test/helpers/workspace.ts`, không nằm trong production build.
- Đã có review source độc lập cho Tasks 1–5. Finding quan trọng: race quota, đã sửa source và thêm test mô phỏng. Chưa xác nhận test đỏ/xanh vì kế hoạch không cho tự chạy.
- Đã định dạng file bằng Prettier; chưa chạy format check, lint, typecheck, build hoặc test.
- Các giới hạn còn lại: test dùng mock, chưa chứng minh cách ly tài khoản và tranh chấp trên MongoDB thật; chưa chạy HTTP/Nest boot/CSRF thực tế. ISO validation cho tasks dựa thêm vào casting Mongoose nếu có ISO form mà Date parser không hỗ trợ.
- Không thực hiện frontend hoặc thay đổi các file frontend có sẵn trong worktree. Không commit/push.

Các lệnh dành cho lượt được yêu cầu xác minh, chạy tại `backend/`:

```powershell
rtk proxy npx.cmd jest src/user-workspace --runInBand
rtk proxy npm.cmd run typecheck
rtk proxy npm.cmd run lint
rtk proxy npm.cmd run build
```

Sau các lệnh trên, vẫn cần kiểm tra MongoDB thật: hai tài khoản, cross-account PATCH/DELETE trả 404, gửi POST đồng thời sát quota, các unique index tồn tại, và danh bạ không chứa field nhạy cảm.
