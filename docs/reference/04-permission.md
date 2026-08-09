# 04 — Phân quyền & Cách ly dữ liệu (Permission & Multi-tenant Isolation)

---

## 1. Ba lớp kiểm soát truy cập

Roomify kiểm soát truy cập bằng **ba lớp độc lập, xếp chồng**. Một request phải vượt qua cả ba mới chạm được dữ liệu.

```mermaid
flowchart TD
    REQ["HTTP Request"] --> L1

    subgraph L1["LỚP 1 — Xác thực · JwtAuthGuard"]
        A1["Có @Public? → cho qua"]
        A2["Verify JWT từ cookie access_token"]
        A3["Truy vấn DB: user tồn tại, chưa xóa mềm"]
        A4["So khớp authVersion"]
    end

    L1 -->|"401 nếu hỏng"| ERR1["401 Unauthorized"]
    L1 --> L2

    subgraph L2["LỚP 2 — Vai trò · RolesGuard"]
        B1["Đọc metadata @Roles trên handler/class"]
        B2["Không khai báo @Roles → cho qua"]
        B3["roles.includes(request.user.role)"]
    end

    L2 -->|"403 nếu sai vai trò"| ERR2["403 Forbidden"]
    L2 --> L3

    subgraph L3["LỚP 3 — Quyền sở hữu dữ liệu · OwnerScopeService"]
        C1["assertRoom / assertRental / assertInvoice / assertMeter / assertIssue / assertPayment / assertTenant"]
        C2["ownedRoomIds / ownedRentalIds / ownedInvoiceIds cho endpoint danh sách"]
        C3["assertTenantRental / assertTenantInvoice cho phía người thuê"]
    end

    L3 -->|"404 nếu không sở hữu"| ERR3["404 Not Found"]
    L3 --> OK["Truy cập dữ liệu"]
```

| Lớp | Câu hỏi trả lời | Sai thì trả về |
|---|---|---|
| 1 — Xác thực | *Bạn là ai?* | **401** |
| 2 — Vai trò | *Vai trò của bạn có được dùng chức năng này không?* | **403** |
| 3 — Sở hữu | *Bản ghi cụ thể này có thuộc về bạn không?* | **404** |

> **Quyết định thiết kế quan trọng:** vi phạm quyền sở hữu trả **404 Not Found** chứ không phải 403 Forbidden. Đây là chủ đích: không tiết lộ rằng tài nguyên đó tồn tại. Owner A dò ID phòng của Owner B sẽ nhận đúng phản hồi như khi ID không tồn tại.

---

## 2. Lớp 2 — Phân quyền theo vai trò

### 2.1. Cơ chế

```ts
// Decorator gắn metadata
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

// Guard đọc metadata theo thứ tự handler → class (getAllAndOverride)
const roles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
  context.getHandler(), context.getClass(),
]);
if (!roles?.length) return true;              // KHÔNG khai báo ⇒ cho qua
return roles.includes(request.user?.role);    // Sai vai trò ⇒ false ⇒ 403
```

**Hệ quả nghiệp vụ cần nhớ:**
- Endpoint **không** có `@Roles(...)` ⇒ **mọi người dùng đã đăng nhập đều gọi được** (cả owner lẫn tenant). Đây là mặc định "mở" — bảo vệ thực sự nằm ở lớp 3.
- `getAllAndOverride` khiến `@Roles` trên **handler ghi đè** `@Roles` trên class.

### 2.2. Ma trận quyền theo endpoint

Ký hiệu: **O** = owner · **T** = tenant · **A** = mọi người dùng đã đăng nhập (không có `@Roles`) · **P** = `@Public()`

#### Auth — `/api/auth`

| Method | Path | Quyền | Ghi chú |
|---|---|---|---|
| POST | `/register` | P | Luôn ném 410 Gone |
| POST | `/login` | P | |
| POST | `/refresh-token` | P | |
| POST | `/logout` | P | |
| GET | `/me` | A | |
| PUT | `/me` | A | Tự sửa hồ sơ |
| POST | `/change-password` | A | |

#### Users — `/api/users`

| Method | Path | Quyền | Kiểm tra sở hữu |
|---|---|---|---|
| GET | `/` | **O** | Lọc theo `ownerId` từ JWT |
| POST | `/` | **O** | Gán `ownerId` từ JWT |
| GET | `/:id` | **A** | Service nhận cả `user.sub` và `user.role` để phân nhánh |
| PUT | `/:id` | **O** | `assertTenant` |
| DELETE | `/:id` | **O** | `assertTenant` |
| PUT | `/:id/status` | **O** | `assertTenant` |
| GET | `/:id/cccd/:side` | **A** | *(thêm 2026-07-22)* Không `@Roles` — authorize **trong service** (`getCccdImageRef`): **chính chủ** (`id === user.sub`, owner lẫn tenant) HOẶC **owner xem tenant thuộc mình** (filter `ownerId` + `role=tenant` + chưa xóa mềm); sai ⇒ **404** (không tiết lộ). `side` khác `front|back` ⇒ 400 |

#### Rooms — `/api/rooms`

| Method | Path | Quyền | Kiểm tra sở hữu |
|---|---|---|---|
| GET | `/` | **A** | Scope theo owner |
| POST | `/` | **O** | Gán `ownerId` từ JWT |
| GET | `/:id` | **A** | Scope theo owner |
| PUT | `/:id` | **O** | `assertRoom` |
| DELETE | `/:id` | **O** | `assertRoom` |

#### Rentals — `/api/rentals`

| Method | Path | Quyền | Kiểm tra sở hữu |
|---|---|---|---|
| GET | `/` | **A** | Service phân nhánh theo `user.role` |
| POST | `/` | **O** | `assertRoom` + `assertTenant` |
| GET | `/me/current` | **T** | Lọc theo `tenantIds` chứa `user.sub` |
| GET | `/:id` | **A** | `assertRental` (owner) hoặc `assertTenantRental` (tenant) |
| PUT | `/:id` | **O** | `assertRental` |
| PUT | `/:id/end` | **O** | `assertRental` |

#### Meters — `/api/meters`

| Method | Path | Quyền | Kiểm tra sở hữu |
|---|---|---|---|
| GET | `/` | **O, T** | Phân nhánh theo vai trò |
| POST | `/` | **O, T** | Tenant: rental hiện hành của mình; Owner: `assertRental` |
| GET | `/:id` | **O, T** | Scope theo vai trò |
| PUT | `/:id` | **O, T** | Scope theo vai trò |
| PUT | `/:id/confirm` | **O** | `assertMeter` — sinh hóa đơn |
| POST | `/ocr` | **A** | ⚠️ Không có `@Roles` — mọi người dùng đăng nhập đều gọi OCR được |

#### Invoices — `/api/invoices`

| Method | Path | Quyền | Kiểm tra sở hữu |
|---|---|---|---|
| GET | `/` | **O** | `ownedInvoiceIds` |
| POST | `/` | **O** | `assertRental` |
| GET | `/me` | **T** | Lọc theo rental có `tenantIds` chứa mình |
| GET | `/me/:id` | **T** | `assertTenantInvoice` |
| GET | `/:id` | **O** | `assertInvoice` |
| PUT | `/:id` | **O** | `assertInvoice` |
| PUT | `/:id/mark-paid` | **O** | `assertInvoice` |
| POST | `/:id/remind` | **O** | `assertInvoice` |
| DELETE | `/:id` | **O** | `assertInvoice` |

#### Payments — `/api/payments`

| Method | Path | Quyền | Ghi chú |
|---|---|---|---|
| POST | `/create-qr` | **A** (chỉ `JwtAuthGuard`, **không** gắn `RolesGuard`) | Tạo QR thanh toán |
| POST | `/cash/request` | **T** | Người thuê xin trả tiền mặt |
| POST | `/cash` | **O** | Chủ trọ ghi nhận đã thu tiền mặt |
| PUT | `/:id/void` | **O** | Hủy giao dịch |
| PUT | `/:id/approve` | **O** | Duyệt yêu cầu tiền mặt |
| GET | `/` | **A** | Phân nhánh theo vai trò |
| GET | `/owner-config` | **O** | Cấu hình tài khoản nhận tiền |
| PUT | `/owner-config` | **O** | |
| GET | `/:id` | **A** | Phân nhánh theo vai trò |
| GET | `/sepay/webhook-logs` | **O** | ✅ Đã scope theo owner từ 2026-07-22 — xem mục 5.2 |
| POST | `/sepay/webhook-logs/:id/reprocess` | **O** | `assertInvoice` + kiểm tra log thuộc owner (2026-07-22) |
| POST | `/sepay/webhook` | **P** | Webhook SePay — xác thực riêng bên trong service |

#### Issues — `/api/issues`

| Method | Path | Quyền | Kiểm tra sở hữu |
|---|---|---|---|
| GET | `/` | **O** | Scope theo owner |
| GET | `/me` | **T** | Sự cố thuộc rental của mình |
| POST | `/` | **O, T** | Service nhận cả `user` để phân nhánh |
| GET | `/:id` | **O, T** | Phân nhánh theo vai trò |
| PUT | `/:id` | **O** | `assertIssue` |
| PUT | `/:id/status` | **O** | `assertIssue` |
| DELETE | `/:id` | **O** | `assertIssue` |

#### Notifications — `/api/notifications`

| Method | Path | Quyền | Kiểm tra sở hữu |
|---|---|---|---|
| GET | `/` | **A** | Lọc theo `userId = user.sub` |
| GET | `/unread-count` | **A** | |
| PUT | `/:id/read` | **A** | Truyền kèm `user.sub` để chặn đọc hộ |
| PUT | `/read-all` | **A** | |
| POST | `/send` | **O** | Gửi thông báo chủ động |
| POST | `/subscribe` | **A** | Đăng ký Web Push |
| POST | `/unsubscribe` | **A** | |

#### Dashboard — `/api/dashboard`

| Method | Path | Quyền |
|---|---|---|
| GET | `/owner` | **O** |
| GET | `/owner-overview` | **O** |
| GET | `/tenant` | **T** |
| GET | `/revenue` | **O** |
| GET | `/meters` | **O** |

#### Uploads — `/api/uploads`

| Method | Path | Quyền | Ghi chú |
|---|---|---|---|
| POST | `/` | **A** (chỉ `JwtAuthGuard`) | ⚠️ Không gắn `RolesGuard`, không scope theo owner |
| POST | `/multiple` | **A** | Như trên |

---

## 3. Lớp 3 — Cách ly dữ liệu multi-tenant

### 3.1. Chuỗi kế thừa quyền sở hữu

Mọi dữ liệu nghiệp vụ đều truy ngược được về đúng một `owner`:

```mermaid
flowchart LR
    OWNER["User role=owner<br/>_id"]
    ROOM["Room.ownerId"]
    RENTAL["Rental.roomId"]
    INV["Invoice.rentalId"]
    MTR["Meter.rentalId"]
    ISS["Issue.rentalId"]
    PAY["Payment.invoiceId"]
    TEN["User role=tenant<br/>ownerId"]

    OWNER --> ROOM --> RENTAL
    RENTAL --> INV --> PAY
    RENTAL --> MTR
    RENTAL --> ISS
    OWNER --> TEN
```

**Nguyên tắc bất biến:** `ownerId` **luôn** do backend gán từ JWT. Frontend không được phép gửi hoặc sửa `ownerId` — nếu gửi lên, `ValidationPipe` với `forbidNonWhitelisted: true` sẽ trả 400 vì DTO không khai báo field này.

### 3.2. `OwnerScopeService` — điểm kiểm soát tập trung

`@Injectable({ scope: Scope.REQUEST })` — mỗi HTTP request có một instance mới với `Map` cache rỗng, nên:
- Trong cùng một request, gọi `ownedRoomIds()` nhiều lần chỉ truy vấn MongoDB **một** lần.
- Không có rủi ro dữ liệu tồn dư giữa các request (cache chết cùng request).

#### 3.2.1. Nhóm hàm lấy danh sách ID (dùng cho endpoint list)

| Hàm | Trả về | Cách thực hiện |
|---|---|---|
| `ownedRoomIds(ownerId)` | ID mọi phòng của owner | `rooms.find({ ownerId, isDeleted: { $ne: true } })` |
| `ownedRentalIds(ownerId)` | ID mọi hợp đồng | **1 round-trip**: aggregate `rooms → $lookup rentals → $unwind → $replaceRoot` |
| `ownedInvoiceIds(ownerId)` | ID mọi hóa đơn | **1 round-trip**: aggregate `rooms → rentals → invoices` (kèm lọc `isDeleted`) |

> Ghi chú kỹ thuật: gộp thành một aggregation thay vì 2–3 truy vấn tuần tự là tối ưu có chủ đích cho MongoDB từ xa (Atlas), nơi mỗi round-trip tốn hàng chục mili-giây.

#### 3.2.2. Nhóm hàm khẳng định quyền sở hữu (dùng cho endpoint detail/mutation)

| Hàm | Đường kiểm tra | Lỗi khi thất bại |
|---|---|---|
| `assertRoom(ownerId, roomId)` | `Room.ownerId` trực tiếp | 404 `Room not found` |
| `assertTenant(ownerId, tenantId)` | `User.ownerId` + `role = tenant` + chưa xóa mềm | 404 `User not found` |
| `assertRental(ownerId, rentalId)` | rental → room.ownerId | 404 `Rental not found` |
| `assertInvoice(ownerId, invoiceId)` | invoice → rental → room.ownerId | 404 `Invoice not found` |
| `assertMeter(ownerId, meterId)` | meter → rental → room.ownerId | 404 `Meter not found` |
| `assertIssue(ownerId, issueId)` | issue → rental → room.ownerId | 404 `Issue not found` |
| `assertPayment(ownerId, paymentId)` | payment → invoice → rental → room.ownerId | 404 `Payment not found` |
| `assertTenantRental(tenantId, rentalId)` | `Rental.tenantIds` chứa tenantId | 404 `Rental not found` |
| `assertTenantInvoice(tenantId, invoiceId)` | invoice → rental.tenantIds chứa tenantId | 404 `Invoice not found` |

#### 3.2.3. Điều kiện sở hữu nằm **trong** truy vấn, không ở bộ nhớ

Hàm `ownerJoinFromRental()` dựng pipeline dùng chung:

```js
{ $lookup: { from: "rentals", localField: <field>, foreignField: "_id", as: "__rental", pipeline: [{ $project: { roomId: 1 } }] } },
{ $lookup: { from: "rooms", localField: "__rental.roomId", foreignField: "_id", as: "__room", pipeline: [{ $project: { ownerId: 1, isDeleted: 1 } }] } },
{ $match: { "__room.ownerId": <ownerId>, "__room.isDeleted": { $ne: true } } },
{ $project: { __rental: 0, __room: 0 } }
```

**Ý nghĩa bảo mật:** MongoDB trả về **rỗng** nếu không đúng owner — dữ liệu của owner khác không bao giờ rời khỏi cơ sở dữ liệu, kể cả tạm thời trong bộ nhớ ứng dụng. Đây là chuẩn mực đúng cho hệ thống multi-tenant.

Các trường `__rental` / `__room` được `$project: 0` loại bỏ trước khi trả về ⇒ không rò rỉ dữ liệu nội bộ ra API.

### 3.3. Ví dụ luồng kiểm tra sở hữu đầy đủ

```mermaid
sequenceDiagram
    autonumber
    participant O as Owner A
    participant G as JwtAuthGuard + RolesGuard
    participant C as InvoicesController
    participant S as InvoicesService
    participant OS as OwnerScopeService
    participant M as MongoDB

    O->>G: PUT /api/invoices/<id của Owner B>/mark-paid
    G->>G: LỚP 1 — JWT hợp lệ, authVersion khớp
    G->>G: LỚP 2 — @Roles OWNER, role đúng
    G->>C: Cho qua
    C->>S: markPaid id, ownerId = A
    S->>OS: assertInvoice A, id
    OS->>M: aggregate invoice → rental → room, match room.ownerId = A
    M-->>OS: [] rỗng vì phòng thuộc Owner B
    OS-->>S: throw NotFoundException Invoice not found
    S-->>O: 404 — không tiết lộ hóa đơn đó tồn tại
```

---

## 4. Cách ly dữ liệu phía người thuê

Tenant bị giới hạn hai lớp: `role = tenant` **và** dữ liệu phải liên kết tới `Rental` chứa `tenantIds` = chính mình.

| Loại dữ liệu | Cách xác định "của tôi" |
|---|---|
| Hợp đồng | `Rental.tenantIds` chứa `user.sub` |
| Hóa đơn | `Invoice.rentalId` → `Rental.tenantIds` chứa `user.sub` |
| Chỉ số | Suy từ hợp đồng đang `renting` của người thuê |
| Sự cố | `Issue.rentalId` → rental của người thuê |
| Thanh toán | Qua `Payment.invoiceId` → invoice → rental của người thuê |
| Thông báo | `Notification.userId = user.sub` |

> **Điểm cần lưu ý nghiệp vụ:** một `Rental` có thể có **nhiều** `tenantIds` (ở ghép). Mọi người thuê trong cùng hợp đồng đều thấy **cùng** hóa đơn, chỉ số và sự cố của phòng đó. Đây là hành vi đúng theo thiết kế ("người thuê đại diện" chỉ dùng để xác định đầu mối, không giới hạn quyền xem).

---

## 5. Rủi ro phân quyền đã phát hiện

### 5.1. Endpoint không gắn `RolesGuard`

`POST /api/payments/create-qr` và `POST /api/uploads`, `POST /api/uploads/multiple` chỉ dùng `@UseGuards(JwtAuthGuard)`. Kể cả có gắn `@Roles`, guard vai trò cũng **không chạy** ở phạm vi `@UseGuards` cục bộ này — tuy nhiên `RolesGuard` vẫn được đăng ký toàn cục qua `APP_GUARD` nên vẫn thực thi. Hệ quả thực tế: các endpoint này mở cho **mọi vai trò đã đăng nhập**.

- `create-qr`: chấp nhận được về nghiệp vụ (owner có thể tạo QR hộ người thuê), nhưng cần `SepayQrService` tự kiểm tra sở hữu hóa đơn.
- `uploads`: **vẫn không có kiểm tra sở hữu** — bất kỳ ai đăng nhập đều tải file lên Cloudinary được (cảnh báo giữ nguyên). *Cập nhật 2026-07-22:* riêng ảnh CCCD nay đã có **kênh private**: upload với `?access=private` (Cloudinary `authenticated`, ref `cloudinary-private:<public_id>`) và chỉ xem được qua proxy có authorize `GET /users/:id/cccd/:side`. Xem [modules/media-upload.md](modules/media-upload.md).

### 5.2. `GET /api/payments/sepay/webhook-logs` — thiếu scope owner → ✅ **Đã sửa 2026-07-22**

Trước đây handler **không nhận `@CurrentUser()`**, không truyền `ownerId` xuống service và dùng `@Query() query: any` (không DTO) — một owner bất kỳ có thể đọc payload giao dịch ngân hàng thô (số tài khoản, nội dung chuyển khoản, số tiền) của **mọi** owner khác.

**Hành vi hiện tại (từ 2026-07-22):**

```ts
@Roles(UserRole.OWNER)
@Get("sepay/webhook-logs")
getWebhookLogs(@Query() query: WebhookLogQueryDto, @CurrentUser() user: AuthUser) {
  return this.sepayWebhookLogService.findAllWebhookLogs(query, user.sub);
}
```

- Service lọc `$or`: (a) `matchedPaymentId` thuộc các `Payment` của `ownedInvoiceIds(ownerId)`; (b) `payload.accountNumber` khớp `bankAccount` của `OwnerPaymentConfig` của owner (cả dạng chuỗi lẫn số; chỉ khi owner có config riêng — owner dùng fallback ENV chỉ thấy nhánh (a)).
- `counts` theo trạng thái cũng tính trên scope owner.
- `WebhookLogQueryDto` (`status` qua `@IsIn` 6 giá trị, kế thừa `PaginationQueryDto`) — hết `query: any`.
- `reprocess` kiểm tra log thuộc owner trước khi cho gán tay; sai ⇒ 400 `Không tìm thấy log webhook` (không tiết lộ).

Xem chi tiết tại [modules/payment-management.md](modules/payment-management.md).

### 5.3. `POST /api/meters/ocr` — không giới hạn vai trò và không giới hạn tần suất

Endpoint gọi dịch vụ AI trả phí (OpenRouter) nhưng không có `@Roles`, không rate limit. Bất kỳ tài khoản nào cũng có thể gọi liên tục ⇒ rủi ro **phát sinh chi phí** ngoài kiểm soát.

### 5.4. Không có rate limiting toàn hệ thống

Không tìm thấy `@nestjs/throttler` hay middleware giới hạn tần suất nào. Ảnh hưởng tới: đăng nhập (brute-force), OCR (chi phí), upload (dung lượng Cloudinary), webhook (spam).

---

## 6. Checklist kiểm thử phân quyền (dành cho QA)

Với **mỗi** endpoint có tham số `:id`, cần các ca kiểm thử:

| # | Ca kiểm thử | Kỳ vọng |
|---|---|---|
| 1 | Không đăng nhập | 401 `Missing access token` |
| 2 | Token hỏng / hết hạn | 401 `Invalid or expired access token` |
| 3 | Token của tài khoản đã bị xóa mềm | 401 |
| 4 | Token có `authVersion` cũ (sau khi đổi mật khẩu ở thiết bị khác) | 401 |
| 5 | Tài khoản `inactive` / `blocked` đăng nhập | 403 `Account is not active` |
| 6 | Sai vai trò (tenant gọi endpoint owner) | 403 |
| 7 | Đúng vai trò, ID thuộc owner khác | **404** (không phải 403) |
| 8 | Đúng vai trò, ID không tồn tại | 404 |
| 9 | ID sai định dạng ObjectId | 400 `Invalid <fieldName>` |
| 10 | Tenant truy cập hóa đơn của tenant khác cùng owner | 404 |
| 11 | Gửi thêm field lạ trong body (ví dụ `ownerId`) | 400 (`forbidNonWhitelisted`) |
| 12 | Gửi `limit = 9999` | Tự kẹp về 100, không lỗi |
| 13 | Gửi `offset` âm | Tự kẹp về 0 |

---

## 7. Source References

- [roles.decorator.ts](../../api-roomify-service/src/common/decorators/roles.decorator.ts)
- [roles.guard.ts](../../api-roomify-service/src/common/guards/roles.guard.ts)
- [jwt-auth.guard.ts](../../api-roomify-service/src/common/guards/jwt-auth.guard.ts)
- [public.decorator.ts](../../api-roomify-service/src/common/decorators/public.decorator.ts)
- [owner-scope.service.ts](../../api-roomify-service/src/common/services/owner-scope.service.ts) — trái tim của cách ly multi-tenant
- [object-id.util.ts](../../api-roomify-service/src/common/utils/object-id.util.ts)
- [app.module.ts](../../api-roomify-service/src/app.module.ts) — đăng ký guard toàn cục
- Toàn bộ `*.controller.ts` trong `api-roomify-service/src/`
- [AuthGuard.tsx](../../roomify-ui/src/components/auth/AuthGuard.tsx) — chặn ở tầng giao diện (chỉ là UX, không phải bảo mật)
