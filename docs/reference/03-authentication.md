# 03 — Xác thực (Authentication)

---

## 1. Nguyên tắc thiết kế

| Nguyên tắc | Hiện thực |
|---|---|
| Token **không bao giờ** lưu trong `localStorage` / `sessionStorage` | Cả `access_token` và `refresh_token` là cookie `httpOnly` — JavaScript không đọc được, chống XSS đánh cắp token |
| Không có API đăng ký công khai | `POST /api/auth/register` luôn ném **410 Gone** |
| Phiên có thể bị vô hiệu hóa từ phía server | Cơ chế `authVersion` — xem mục 5 |
| Trình duyệt luôn gọi cùng origin | Next.js `rewrites()` proxy `/api/*` sang backend ⇒ cookie là first-party, hoạt động cả trong PWA đã cài |
| Mật khẩu không bao giờ lộ ra API | `User.password` khai báo `select: false`; `sanitizeUser()` loại bỏ trước khi trả về — áp dụng cho cả response của `refresh-token` (vá 2026-07-22, trước đó endpoint này trả document kèm hash) |

---

## 2. Cơ chế token

### 2.1. Hai loại token

| | Access token | Refresh token |
|---|---|---|
| Cookie name | `access_token` | `refresh_token` |
| Cookie path | `/` | `/api/auth/refresh-token` |
| Payload | `{ sub, role, email, authVersion }` | `{ sub, authVersion }` |
| Khóa ký | `JWT_ACCESS_SECRET` | `JWT_REFRESH_SECRET` |
| Hạn dùng | `JWT_ACCESS_EXPIRES_IN` — mặc định **15 phút** | `JWT_REFRESH_EXPIRES_IN` — mặc định **7 ngày** |
| Dùng để | Xác thực mọi request nghiệp vụ | Chỉ để lấy access token mới |

> **Thiết kế đáng chú ý:** `refresh_token` giới hạn `path = /api/auth/refresh-token`, nên trình duyệt **chỉ gửi kèm khi gọi đúng endpoint làm mới token**. Mọi request nghiệp vụ khác không mang theo refresh token — giảm bề mặt rò rỉ.

### 2.2. Thuộc tính cookie

| Thuộc tính | Development | Production (`NODE_ENV=production`) |
|---|---|---|
| `httpOnly` | `true` | `true` |
| `secure` | `false` | `true` |
| `sameSite` | `lax` | `none` |

`sameSite: none` ở production là bắt buộc vì frontend (Vercel) và backend (Render) nằm trên hai site khác nhau.

Nguồn: [auth.service.ts](../../api-roomify-service/src/auth/services/auth.service.ts) — `baseCookieOptions()`, `accessCookieOptions()`, `refreshCookieOptions()`

### 2.3. Cookie "legacy" — xử lý tương thích ngược

Khi đặt hoặc xóa cookie, service chủ động `clearCookie` cả các biến thể **path cũ** (`/api` cho access token, `/` cho refresh token) trước khi ghi cookie mới:

```ts
response.clearCookie("access_token", this.legacyApiAccessCookieOptions()); // path: "/api"
response.clearCookie("access_token", this.accessCookieOptions());          // path: "/"
response.cookie("access_token", accessToken, this.accessCookieOptions());
```

**Ý nghĩa nghiệp vụ:** người dùng đã đăng nhập từ phiên bản cũ (cookie ở path khác) sẽ không bị kẹt trạng thái "có 2 cookie cùng tên, trình duyệt gửi nhầm cái cũ". Đây là biện pháp di trú (migration) khi thay đổi chiến lược cookie.

---

## 3. Luồng nghiệp vụ

### 3.1. Đăng nhập

**Preconditions**
- Tài khoản đã tồn tại 
- Tài khoản chưa bị xóa mềm.

**Main Flow**

1. Người dùng nhập **email edu hoặc mã số (của sinh viên hoặc giảng viên)** + mật khẩu tại `/login`.
2. Frontend validate bằng zod, gọi `POST /api/auth/login`.
3. Backend lấy `identifier = dto.email ?? dto.code`. Nếu cả hai đều rỗng ⇒ **400 "Email or code is required"**.
4. `usersQueryService.findByEmailOrPhone(identifier)` tìm người dùng (có kèm trường `password`).
5. Không tìm thấy ⇒ **401 "Invalid credentials"**.
6. `status !== active` ⇒ **403 "Account is not active"**.
7. `bcrypt.compare` mật khẩu; sai ⇒ **401 "Invalid credentials"**.
8. `sanitizeUser()` loại bỏ trường nhạy cảm.
9. Ký và đặt cả hai cookie.
10. Trả về `{ user: <đã sanitize> }`.

**Alternative Flow**
- Người dùng đã có cookie hợp lệ và mở lại ứng dụng ⇒ `AuthGuard` gọi `GET /auth/me` thành công, không cần đăng nhập lại.
- Có `?redirect=` trên URL login ⇒ sau khi đăng nhập chuyển về đúng trang đã yêu cầu.

**Failure Flow**
- Sai thông tin ⇒ 401, thông điệp **cố tình mơ hồ** (không phân biệt "email không tồn tại" và "sai mật khẩu") — chống dò tài khoản.
- Tài khoản bị khóa ⇒ 403 với thông điệp rõ ràng để người dùng biết liên hệ chủ trọ.

**Postconditions**
- Trình duyệt giữ 2 cookie httpOnly.
- TanStack Query cache khóa `["auth","me"]` chứa thông tin phiên.

```mermaid
sequenceDiagram
    autonumber
    participant U as Người dùng
    participant FE as /login
    participant BE as AuthController
    participant S as AuthService
    participant DB as MongoDB

    U->>FE: Nhập email/SĐT + mật khẩu
    FE->>FE: Validate zod
    FE->>BE: POST /api/auth/login
    BE->>S: login dto, res
    alt Không có email lẫn phone
        S-->>FE: 400 Email or phone is required
    end
    S->>DB: findByEmailOrPhone
    DB-->>S: user kèm password
    alt Không tìm thấy
        S-->>FE: 401 Invalid credentials
    end
    alt status khác active
        S-->>FE: 403 Account is not active
    end
    S->>S: bcrypt.compare
    alt Sai mật khẩu
        S-->>FE: 401 Invalid credentials
    end
    S->>S: Ký access token 15m và refresh token 7d
    S-->>FE: Set-Cookie x2 + user đã sanitize
    FE->>FE: Điều hướng theo role: /owner hoặc /tenant
```

### 3.2. Xác thực mỗi request — `JwtAuthGuard`

```mermaid
flowchart TD
    A["Request tới backend"] --> B{"Handler hoặc Controller<br/>có @Public?"}
    B -->|"Có"| Z["Cho qua"]
    B -->|"Không"| C{"Có cookie access_token?"}
    C -->|"Không"| E1["401 Missing access token"]
    C -->|"Có"| D["jwtService.verifyAsync với accessSecret"]
    D -->|"Lỗi hoặc hết hạn"| E2["401 Invalid or expired access token"]
    D -->|"OK"| F["Truy vấn User theo payload.sub<br/>điều kiện isDeleted khác true"]
    F -->|"Không tìm thấy"| E2
    F --> G{"payload.authVersion<br/>bằng user.authVersion?"}
    G -->|"Không"| E2
    G -->|"Có"| H["Gán request.user = payload"]
    H --> I["RolesGuard"]
```

**Điểm quan trọng về hiệu năng và bảo mật:** guard **truy vấn cơ sở dữ liệu ở MỌI request** (chỉ `select("authVersion")`, dùng `lean()`). Đây là đánh đổi có chủ đích: cho phép vô hiệu hóa phiên tức thời (đổi mật khẩu, xóa tài khoản) thay vì phải chờ access token hết hạn.

> **Possible Business Rule:** khi `authVersion` lệch, hệ thống ném cùng thông điệp `"Invalid or expired access token"` như trường hợp token hỏng (do khối `try/catch` bao ngoài nuốt `UnauthorizedException("Session is no longer valid")`). Về mặt UX, người dùng bị đăng xuất mà không biết lý do chính xác. Suy luận này dựa trên cấu trúc `try { ... throw ... } catch { throw new UnauthorizedException("Invalid or expired access token") }` trong [jwt-auth.guard.ts](../../api-roomify-service/src/common/guards/jwt-auth.guard.ts).

### 3.3. Làm mới token (Refresh)

**Preconditions:** trình duyệt có cookie `refresh_token` còn hạn.

**Main Flow**

1. Bất kỳ request nào trả **401** (trừ `/auth/login`, `/auth/register`, `/auth/refresh-token`) sẽ kích hoạt interceptor của Axios.
2. Interceptor gọi `POST /api/auth/refresh-token` bằng một axios instance riêng (`refreshClient`).
3. Backend verify refresh token với `JWT_REFRESH_SECRET`.
4. Nạp lại người dùng: `findAuthUserById(payload.sub)`.
5. `status !== active` ⇒ **403**.
6. `payload.authVersion !== user.authVersion` ⇒ **401 "Session is no longer valid"**.
7. Đặt lại **chỉ access token** (refresh token giữ nguyên).
8. Trả về `{ user: sanitizeUser(user) }` — **response đã qua `sanitizeUser()`** (fix 2026-07-22; trước đó trả nguyên document kèm hash mật khẩu do truy vấn `+password`).
9. Interceptor **phát lại request gốc** với `_retry = true`.

**Chống refresh đồng thời (thundering herd):** biến `refreshTokenRequest` giữ một Promise duy nhất — nhiều request 401 cùng lúc chỉ gây **một** lần gọi refresh, các request còn lại chờ chung Promise đó.

```ts
refreshTokenRequest ??= refreshAuthSession().finally(() => { refreshTokenRequest = null; });
await refreshTokenRequest;
return apiClient.request(originalRequest);
```

**Failure Flow:** refresh thất bại ⇒ lỗi đã chuẩn hóa được ném lên; `useCurrentUser` chuyển sang `isError` ⇒ `AuthGuard` đẩy người dùng về `/login`.

```mermaid
sequenceDiagram
    autonumber
    participant FE as Axios apiClient
    participant BE as Backend
    participant RC as refreshClient

    FE->>BE: GET /api/invoices
    BE-->>FE: 401
    Note over FE: shouldRefreshToken kiểm tra:<br/>chưa _retry, status 401,<br/>không phải endpoint auth
    FE->>RC: POST /api/auth/refresh-token — dùng chung 1 Promise
    RC->>BE: refresh_token cookie đính kèm
    alt Refresh hợp lệ
        BE-->>RC: Set-Cookie access_token mới
        FE->>BE: Phát lại GET /api/invoices với _retry
        BE-->>FE: 200 dữ liệu
    else Refresh hỏng hoặc authVersion lệch
        BE-->>RC: 401 hoặc 403
        RC-->>FE: NormalizedApiError
        FE->>FE: AuthGuard đẩy về /login
    end
```

### 3.4. Đổi mật khẩu

**Endpoint:** `POST /api/auth/change-password` (mọi vai trò đã đăng nhập)

**Main Flow**

1. Kiểm tra `currentPassword !== newPassword`, trùng ⇒ **400 "Mật khẩu mới phải khác với mật khẩu hiện tại"**.
2. Nạp người dùng kèm mật khẩu; `bcrypt.compare(currentPassword)` sai ⇒ **401 "Mật khẩu hiện tại không chính xác"**.
3. Hash mật khẩu mới bằng `bcrypt.hash(newPassword, 10)`.
4. Nếu `signOutOtherDevices === true` ⇒ `authVersion += 1`.
5. Lưu.
6. Invalidate cache `user:<userId>`; nếu người dùng có `ownerId` ⇒ invalidate thêm `userList:<ownerId>`.
7. **Cấp lại cả 2 cookie** với `authVersion` mới ⇒ thiết bị hiện tại vẫn đăng nhập bình thường.

**Postconditions:** nếu chọn đăng xuất thiết bị khác, mọi token cũ (mang `authVersion` cũ) lập tức bị `JwtAuthGuard` từ chối.

### 3.5. Đăng xuất

**Endpoint:** `POST /api/auth/logout` — đánh dấu `@Public()`, không cần token hợp lệ (cho phép đăng xuất ngay cả khi token đã hỏng).

Server `clearCookie` cả 4 biến thể (access path `/` và `/api`, refresh path `/api/auth/refresh-token` và `/`) rồi trả `null` (được `ResponseInterceptor` bọc thành `{ success: true, data: null, message: "Success" }`).

> **⚠️ Rủi ro:** vì `logout` là `@Public()` và không đụng tới `authVersion`, đăng xuất **chỉ xóa cookie trên trình duyệt hiện tại**. Nếu access token đã bị đánh cắp, nó vẫn còn hiệu lực tới khi hết hạn (tối đa 15 phút). Muốn thu hồi tức thì phải dùng đổi mật khẩu kèm `signOutOtherDevices`.

### 3.6. Đăng ký — bị vô hiệu hóa

```ts
async register(_dto: RegisterDto, _response: Response) {
  throw new GoneException("Public registration is disabled. Please contact your property owner.");
}
```

**410 Gone** được chọn thay vì 404/403 vì đây là endpoint **từng tồn tại và đã bị gỡ bỏ vĩnh viễn** về mặt nghiệp vụ. `RegisterDto` vẫn còn trong mã nguồn (validate SĐT theo regex `/^(03|05|07|08|09)\d{8}$/`) nhưng không bao giờ được dùng tới.

> **⚠️ Sai lệch:** frontend vẫn còn route `/register` và `/otp`. Cần xác nhận với chủ dự án: gỡ hẳn hai màn hình này, hay giữ để dùng cho tính năng tương lai.

---

## 4. Bảng endpoint xác thực

| Method | URL | Bảo vệ | Mục đích nghiệp vụ | Response |
|---|---|---|---|---|
| POST | `/api/auth/register` | `@Public()` | (Đã vô hiệu hóa) | **410 Gone** |
| POST | `/api/auth/login` | `@Public()` | Đăng nhập bằng email hoặc SĐT | `{ user }` + 2 cookie |
| POST | `/api/auth/refresh-token` | `@Public()` | Cấp lại access token từ refresh token | `{ user }` (đã qua `sanitizeUser` — fix 2026-07-22) + cookie access mới |
| GET | `/api/auth/me` | Đã đăng nhập | Lấy hồ sơ phiên hiện tại | Thông tin người dùng đã sanitize |
| PUT | `/api/auth/me` | Đã đăng nhập | Tự cập nhật hồ sơ cá nhân | Hồ sơ sau cập nhật |
| POST | `/api/auth/change-password` | Đã đăng nhập | Đổi mật khẩu, tùy chọn đăng xuất thiết bị khác | `{ message }` + cookie mới |
| POST | `/api/auth/logout` | `@Public()` | Xóa cookie phiên | `null` |

---

## 5. `authVersion` — cơ chế vô hiệu hóa phiên

`authVersion` là số nguyên lưu trong `User`, mặc định `0`, được nhúng vào **cả hai** loại token.

```mermaid
flowchart LR
    A["User.authVersion = 3"] --> B["Token cũ mang authVersion = 3<br/>Hợp lệ"]
    A --> C["Đổi mật khẩu với signOutOtherDevices = true"]
    C --> D["User.authVersion = 4"]
    D --> E["Token cũ authVersion 3<br/>không khớp 4 ⇒ 401"]
    D --> F["Thiết bị hiện tại được cấp cookie mới<br/>authVersion 4 ⇒ vẫn đăng nhập"]
```

| Sự kiện làm tăng `authVersion` | Nguồn |
|---|---|
| Đổi mật khẩu với `signOutOtherDevices: true` | [auth.service.ts](../../api-roomify-service/src/auth/services/auth.service.ts) |
| `PUT /users/:id/status` chuyển tài khoản sang `inactive`/`blocked` (từ 2026-07-23; chuyển về `active` không tăng) | [users.service.ts#updateStatus](../../api-roomify-service/src/users/services/users.service.ts) |

**Kiểm tra `authVersion` diễn ra tại:** `JwtAuthGuard` (mọi request), `AuthService.refreshToken` (khi làm mới).

> ✅ **Đã hiện thực hóa (2026-07-23):** "buộc đăng xuất khi khóa tài khoản" — trước đây chỉ là *Possible Business Rule* — nay là hành vi thật: `PUT /users/:id/status` sang trạng thái khác `active` sẽ `$inc authVersion`, khiến mọi access/refresh token đang lưu hành bị `JwtAuthGuard` từ chối **ngay ở request kế tiếp** (`401 Session is no longer valid`) — không còn cửa sổ 15 phút chờ token hết hạn. Chuyển về `active` không bump vì người bị khóa không còn phiên sống. Điểm mở rộng còn lại của cơ chế: buộc đăng xuất khi phát hiện đăng nhập bất thường. Xem [modules/user-management.md](modules/user-management.md).

---

## 6. Xác thực kênh realtime (Socket.IO)

`NotificationsGateway` tự xác thực, **không đi qua** `JwtAuthGuard`.

```mermaid
sequenceDiagram
    autonumber
    participant C as socket.io-client
    participant GW as NotificationsGateway

    C->>GW: connect withCredentials true
    GW->>GW: extractToken — thứ tự ưu tiên:<br/>handshake.auth.token, handshake.query.token, cookie access_token
    alt Không tìm thấy token
        GW-->>C: disconnect — ghi log cảnh báo
    end
    GW->>GW: verifyAsync với jwt.accessSecret
    alt Token hỏng
        GW-->>C: disconnect
    end
    GW->>GW: client.join payload.sub
    alt role bằng owner
        GW->>GW: client.join owner:<sub>
    end
    GW-->>C: Kết nối thành công
```

| Đặc điểm | Chi tiết |
|---|---|
| CORS | Chỉ chấp nhận `origin === FRONTEND_URL` (hoặc không có origin); `credentials: true` |
| Room theo người dùng | Tên room = `userId` (chuỗi `payload.sub`) |
| Room theo chủ trọ | Tên room = `owner:<userId>`, chỉ join khi `role === "owner"` |
| Sự kiện phát ra | `notification`, `payment_update` |

**Bảo mật:** client **không thể tự chọn room** — room được server gán từ payload JWT đã verify. Không có handler `@SubscribeMessage` nào cho phép join thủ công. Do đó tenant không thể nghe thông báo của người khác.

> ✅ **Đã sửa 2026-07-23:** gateway đã gắn `@socket.io/redis-adapter` (2 kết nối ioredis riêng, tự suy giảm về adapter in-memory khi Redis không khả dụng). Khi backend chạy nhiều instance **và Redis bật**, `server.to(userId).emit(...)` tới được mọi instance. Xem [08-background-jobs.md](08-background-jobs.md) và [modules/notification-management.md](modules/notification-management.md).

---

## 7. Xác thực phía Server Component (Next.js)

Axios chạy hai chế độ:

| Ngữ cảnh | `baseURL` | Cách gửi cookie |
|---|---|---|
| Trình duyệt (`typeof window !== "undefined"`) | `/api` (cùng origin, đi qua rewrite) | Trình duyệt tự gửi nhờ `withCredentials: true` |
| Server (RSC / Route Handler) | `${BACKEND_URL}/api` | Interceptor `addServerSideCookies` đọc `cookies()` từ `next/headers` và gắn thủ công header `Cookie: access_token=...; refresh_token=...` |

Khi build tĩnh không có request context, interceptor nuốt lỗi im lặng để không làm hỏng quá trình build.

Nguồn: [axiosConfig.ts](../../roomify-ui/src/services/axiosConfig.ts)

---

## 8. Bảng lỗi xác thực

| HTTP | Thông điệp | Khi nào xảy ra | Nguồn |
|---|---|---|---|
| 400 | `Email or phone is required` | Login mà cả `email` lẫn `phone` đều rỗng | `AuthService.login` |
| 400 | `Mật khẩu mới phải khác với mật khẩu hiện tại` | Đổi mật khẩu trùng mật khẩu cũ | `AuthService.changePassword` |
| 401 | `Missing access token` | Request được bảo vệ nhưng không có cookie `access_token` | `JwtAuthGuard` |
| 401 | `Invalid or expired access token` | Token hỏng, hết hạn, tài khoản đã xóa mềm, hoặc `authVersion` lệch | `JwtAuthGuard` |
| 401 | `Invalid credentials` | Sai email/SĐT hoặc sai mật khẩu | `AuthService.login` |
| 401 | `Missing refresh token` | Gọi refresh mà không có cookie | `AuthService.refreshToken` |
| 401 | `Invalid or expired refresh token` | Refresh token hỏng/hết hạn (bao trùm cả lỗi `authVersion` và `status`) | `AuthService.refreshToken` |
| 401 | `Mật khẩu hiện tại không chính xác` | Đổi mật khẩu nhập sai mật khẩu cũ | `AuthService.changePassword` |
| 403 | `Account is not active` | `status` là `inactive` hoặc `blocked` khi login/refresh | `AuthService` |
| 403 | *(không có thông điệp tùy chỉnh)* | `RolesGuard` chặn vai trò sai | `RolesGuard` |
| 410 | `Public registration is disabled. Please contact your property owner.` | Gọi `POST /auth/register` | `AuthService.register` |

---

## 9. Đánh giá bảo mật & khuyến nghị

| Hạng mục | Trạng thái hiện tại | Đánh giá |
|---|---|---|
| Lưu trữ token | Cookie `httpOnly` | ✅ Tốt — chống XSS đánh cắp token |
| Băm mật khẩu | `bcrypt` cost 10 | ✅ Đạt chuẩn |
| Độ dài mật khẩu tối thiểu | `@MinLength(6)` | ⚠️ Yếu — không kiểm tra độ phức tạp, không chặn mật khẩu phổ biến |
| Vô hiệu hóa phiên | `authVersion` | ✅ Có cơ chế; kích hoạt khi đổi mật khẩu (`signOutOtherDevices`) và khi owner khóa tài khoản tenant (`PUT /users/:id/status` sang `inactive`/`blocked`, từ 2026-07-23) |
| Chống dò tài khoản | Thông điệp login mơ hồ | ✅ Tốt |
| Rate limit đăng nhập | **Không có** | ⚠️ Không tìm thấy `@nestjs/throttler` hay bất kỳ giới hạn tần suất nào ⇒ brute-force mật khẩu không bị chặn ở tầng ứng dụng |
| Khóa JWT mặc định | Có giá trị hard-code trong config | ⚠️ Rủi ro nếu quên đặt ENV ở production |
| CSRF | `sameSite: none` ở production + cookie tự động gửi | ⚠️ Không thấy CSRF token. Rủi ro được giảm nhẹ nhờ CORS chỉ cho phép `FRONTEND_URL` và `Content-Type: application/json` (không phải simple request), nhưng chưa có phòng vệ chủ động |
| Đăng xuất mọi thiết bị | Chỉ qua đổi mật khẩu | ⚠️ Chưa có endpoint riêng |

---

## 10. Source References

**Backend**
- [auth.controller.ts](../../api-roomify-service/src/auth/auth.controller.ts)
- [auth.service.ts](../../api-roomify-service/src/auth/services/auth.service.ts)
- [auth.module.ts](../../api-roomify-service/src/auth/auth.module.ts)
- [dto/login.dto.ts](../../api-roomify-service/src/auth/dto/login.dto.ts), [dto/register.dto.ts](../../api-roomify-service/src/auth/dto/register.dto.ts), [dto/change-password.dto.ts](../../api-roomify-service/src/auth/dto/change-password.dto.ts)
- [jwt-auth.guard.ts](../../api-roomify-service/src/common/guards/jwt-auth.guard.ts)
- [public.decorator.ts](../../api-roomify-service/src/common/decorators/public.decorator.ts)
- [current-user.decorator.ts](../../api-roomify-service/src/common/decorators/current-user.decorator.ts)
- [auth-user.type.ts](../../api-roomify-service/src/common/types/auth-user.type.ts)
- [jwt.config.ts](../../api-roomify-service/src/config/jwt.config.ts)
- [notifications.gateway.ts](../../api-roomify-service/src/notifications/notifications.gateway.ts)

**Frontend**
- [axiosConfig.ts](../../roomify-ui/src/services/axiosConfig.ts)
- [auth.service.ts](../../roomify-ui/src/services/auth.service.ts)
- [useCurrentUser.ts](../../roomify-ui/src/hooks/useCurrentUser.ts)
- [useLogout.ts](../../roomify-ui/src/hooks/useLogout.ts)
- [AuthGuard.tsx](../../roomify-ui/src/components/auth/AuthGuard.tsx)
- [schemas/auth.ts](../../roomify-ui/src/schemas/auth.ts)
- [src/app/(auth)/login/page.tsx](../../roomify-ui/src/app/%28auth%29/login/page.tsx)
