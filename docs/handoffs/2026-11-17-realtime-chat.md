# Chat trong bảng Liên lạc KSTN

## Phạm vi và quyền

- Chat văn bản 1–1 giữa tài khoản đang hoạt động; lưu lịch sử trong `chat_messages`.
- Sinh viên liên hệ điều phối viên `KSTN_PROGRAM_COORDINATOR` có `programIds` trùng chương trình trong `program_enrollments` đang `ACTIVE` của sinh viên. `studentId` là ID tài khoản, không phải ID hồ sơ sinh viên.
- Điều phối viên được nhắn lại sinh viên trong chương trình mình phụ trách. Nhân sự có thể liên hệ nhân sự khác.
- Khi phân công kết thúc hoặc người nhận bị khóa, hai bên vẫn xem được lịch sử của mình, nhưng không gửi thêm. Người ngoài không đọc hay đánh dấu đã đọc hội thoại của người khác.
- Sinh viên chưa có enrollment đang hoạt động hoặc chương trình chưa phân công điều phối viên sẽ thấy trạng thái chưa có người phụ trách. Không tự suy ra phân công từ khoa/ngành.
- Danh bạ cá nhân có email ngoài hệ thống giữ chức năng gửi email; không biến thành tài khoản chat.

## API

Tất cả endpoint dùng cookie `access_token` và các global guard hiện có. POST/PATCH kiểm tra CSRF Origin. Tiền tố `/api/chat`.

| Phương thức | Đường dẫn | Nội dung |
| --- | --- | --- |
| GET | `/contacts` | Người được phép bắt đầu hội thoại, tên chương trình của người phụ trách sinh viên |
| GET | `/conversations` | Các hội thoại của tài khoản, tin cuối, số chưa đọc, người nhận và `canMessage` |
| GET | `/peers/:peerId/messages?before=<messageId>` | 50 tin mỗi trang, thứ tự cũ đến mới, `nextCursor` cho trang trước |
| POST | `/peers/:peerId/messages` | `{ content, clientMessageId }`; trả tin đã lưu |
| PATCH | `/peers/:peerId/read` | `{ throughMessageId }`; chỉ đánh dấu tin đến không mới hơn tin đã xem |
| GET | `/stream` | SSE cookie-authenticated, phát `chat.connected` / `chat.changed` |

`peerId`/cursor là Mongo ObjectId. `content` được trim, dài 1–4000 ký tự. `clientMessageId` là UUID v4 do client tạo cho một lần gửi và giữ nguyên khi thử lại. Unique index `(senderId, clientMessageId)` chống gửi trùng kể cả hai request chạy đồng thời. Dùng lại khóa cho nội dung/người nhận khác trả 409. POST giới hạn 30 request/phút theo cấu hình Throttler hiện tại.

Message response: `id`, `senderId`, `recipientId`, `content`, `clientMessageId`, `createdAt`, `readAt`. Peer response: `id`, `name`, `email`, `role`, `programNames`, `canMessage`.

## Realtime và vận hành

- Gửi tin bằng POST; nhận tín hiệu thay đổi bằng SSE rồi đọc dữ liệu qua API đã xác thực. Event không chứa nội dung tin nhắn.
- Kết nối SSE kiểm tra lại phiên sau mỗi 25 giây, đóng khi phiên hết hạn/bị thu hồi; tối đa 5 kết nối mỗi tài khoản. Client làm mới cookie qua HTTP client hiện có và tạo lại EventSource sau lỗi, kể cả HTTP 401.
- Khi reconnect/focus/online, client đồng bộ lại dữ liệu MongoDB; đồng bộ dự phòng mỗi 30 giây. Tin nhắn không phụ thuộc việc người nhận online tại lúc gửi.
- Hub SSE hiện ở bộ nhớ **một process backend**, cùng mô hình triển khai một backend của dự án. Nếu chạy nhiều replica/process, cần thêm pub/sub chung trước khi coi giao tin tức thì giữa replica là được hỗ trợ; hiện đồng bộ dự phòng sẽ cập nhật trong 30 giây.
- Proxy phải cho phép SSE, không buffer; response có `X-Accel-Buffering: no`. Không cần mở cổng WebSocket, dịch vụ chat hay secret mới.
- Mongoose tạo collection/index theo cơ chế schema hiện tại. Không sửa dữ liệu nghiệp vụ hay seed tài khoản thật.
- Chưa có file đính kèm, chat nhóm, trạng thái online/đang gõ hoặc thông báo push ngoài trình duyệt.

## UI

- Nút Tin nhắn ở header hoạt động trên desktop, tablet và mobile, kèm số chưa đọc.
- Bảng Liên lạc có nút nhắn ngay cho tài khoản đủ quyền. Với sinh viên, danh sách thay bằng giảng viên được phân công.
- Khung tin nhắn có hội thoại, tìm liên hệ, lịch sử phân trang, gửi lại khi lỗi, trạng thái đã gửi/đã đọc. Trên mobile, khung mở thành overlay có giới hạn focus và trả focus khi đóng.
- Danh sách đợt xét tuyển dùng bảng HTML/colgroup để giữ header và dữ liệu cùng cột. Popup thông báo không còn bị giới hạn bởi `backdrop-filter` ở tổ tiên.

## Kiểm tra có thể chạy lại

1. Chạy các gate trong `.github/workflows/ci-cd.yaml` tại `backend/` và `frontend/`.
2. Backend unit: `pnpm test -- --runInBand chat`.
3. Backend integration: sau `pnpm build`, đặt `TEST_MONGODB_URI` trỏ tới **database local rỗng riêng cho test**, chạy `node test/chat.integration.cjs`. Script từ chối database đã có tài khoản. Không dùng database phát triển/production.
4. Để kiểm tra browser: thêm `CHAT_TEST_SERVER=1` khi chạy script integration, mở `frontend` bằng `pnpm dev` với backend localhost:3000, rồi chạy `node scripts/verify-chat-layout.cjs` từ `frontend/`. Script dùng tài khoản và dữ liệu thử, API chat/MongoDB/SSE thật; dữ liệu trang nghiệp vụ khác được giả lập riêng trong browser. Ảnh ở thư mục tạm `kstn-chat-verification`.

Tài liệu giao thức tham khảo: [MDN SSE](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events), [Mongoose atomic upsert](https://mongoosejs.com/docs/tutorials/findoneandupdate.html).
