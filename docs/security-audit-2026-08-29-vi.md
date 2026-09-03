# Báo cáo rà soát bảo mật & lỗi nghiêm trọng

- **Ngày:** 2026-08-29
- **Nhánh:** `fix/debugging` (commit `7d3810b`)
- **Phạm vi:** `backend/` (NestJS), `frontend/` (Next.js), `worker/` (Python)
- **Người thực hiện:** rà soát thủ công theo mã nguồn (không chạy thử tấn công động)

---

## 1. Tóm tắt cho người quản lý

Hệ thống có nền tảng xác thực khá tốt (JWT gắn phiên + vai trò, xoay vòng refresh token
có phát hiện tái sử dụng, bcrypt cost 12, kiểm tra loại tệp bằng magic-byte, kiểm tra
quyền sở hữu ở tầng service). Tuy nhiên có **một số lỗ hổng cần xử lý trước khi triển khai
thật**, trong đó nghiêm trọng nhất là:

1. **Tầng phân quyền chi tiết (PermissionsGuard) không bao giờ được kích hoạt** → toàn bộ
   ma trận quyền theo vai trò mà admin cấu hình trong DB **không có tác dụng**.
2. **Thiếu chống CSRF** trong khi ở môi trường production cookie được đặt `SameSite=None`
   → kẻ tấn công có thể khiến trình duyệt nạn nhân gửi request thay đổi dữ liệu.
3. **Nhiều endpoint bị "chết"** (luôn trả 403) do thiếu khai báo `@Roles`, gồm cả chức
   năng tải/xoá minh chứng và quản lý điều phối viên.
4. **API worker nội bộ dùng secret tĩnh, có giá trị mặc định đoán được** (`dev-worker-secret`).
5. **Swagger UI mở công khai ở mọi môi trường.**

| # | Mức độ | Vấn đề | Vị trí chính |
|---|--------|--------|--------------|
| 1 | 🔴 Cao | `PermissionsGuard` không được đăng ký → không thực thi quyền chi tiết & scope | `backend/src/app.module.ts`, `backend/src/auth/guards/permissions.guard.ts` |
| 2 | 🔴 Cao | Không có chống CSRF, production dùng cookie `SameSite=None` | `backend/src/auth/auth.service.ts:314`, `backend/src/main.ts` |
| 3 | 🟠 Trung bình | Endpoint chỉ gắn `@RequirePermission` (không `@Roles`) → luôn bị `RolesGuard` chặn 403 | `backend/src/users/users.controller.ts`, `backend/src/achievements/achievement-evidence.controller.ts` |
| 4 | 🟠 Trung bình | Secret API worker tĩnh + mặc định đoán được, không kiểm tra độ dài | `worker/src/adapters/http_gateway.py:33`, `worker/.env.example`, `backend/src/config/environment.ts:79` |
| 5 | 🟡 Thấp–TB | Swagger `/api/docs` công khai, không chặn theo môi trường | `backend/src/main.ts:37-61` |
| 6 | 🟡 Thấp | CSP bị tắt toàn cục; thiếu `X-Content-Type-Options: nosniff` khi trả tệp | `backend/src/main.ts:19-23` |
| 7 | 🟡 Thấp | Rate limit theo IP + lockout lưu in-memory; `TRUST_PROXY` mặc định `false` | `backend/src/app.module.ts:34`, `backend/src/auth/login-attempts.service.ts` |
| 8 | 🟡 Thấp | Mặc định gán cứng khoa `'FIT'` cho tài khoản thiếu `facultyCodes` | `backend/src/programs/programs.service.ts` |
| 9 | 🟡 Thấp | `.gitignore` có dòng `database` (không dấu `/`) che luôn `backend/src/database/` | `.gitignore` (dòng cuối) |
| 10 | 🟡 Thấp | `dns.setServers([...])` cứng nhắc trong `main.ts` | `backend/src/main.ts:10` |

---

## 2. Chi tiết từng vấn đề

### 🔴 #1 — `PermissionsGuard` không bao giờ chạy: tầng phân quyền chi tiết vô hiệu

**Vị trí:**
- `backend/src/auth/guards/permissions.guard.ts` — guard được cài đặt đầy đủ (kiểm tra
  `permissionCode` + `scope` FACULTY/MAJOR/OWN).
- `backend/src/app.module.ts:51-65` — chỉ đăng ký `ThrottlerGuard`, `AccessTokenGuard`,
  `RolesGuard`. **Không có `PermissionsGuard`.**
- `grep -rn "PermissionsGuard" backend/src` → chỉ khớp đúng file định nghĩa. Không có
  `@UseGuards(PermissionsGuard)` ở bất kỳ controller/module nào.

**Hệ quả:**
- Các decorator `@RequirePermission('USER_READ')`, `@RequirePermission('ACHIEVEMENT_DELETE')`…
  trong `users.controller.ts` và `achievements.controller.ts` **là no-op hoàn toàn**.
- Ma trận quyền theo vai trò (collection `role_permissions`) mà màn hình quản trị RBAC
  ghi vào **không được kiểm tra ở request nào**. Ví dụ: admin thu hồi quyền
  `ACHIEVEMENT_DELETE` khỏi vai trò `STUDENT` → sinh viên **vẫn xoá được** thành tích.
- Ràng buộc phạm vi (`scopeRequired`: một Chủ nhiệm ngành chỉ được thao tác trong ngành
  của mình) **không bao giờ được tầng này thực thi**.
- Lưu ý: trong bản dump DB (`database/talented-engineer-management/role_permissions.bson`)
  collection này **rỗng (0 byte)** → kể cả khi guard được bật, cấu hình quyền hiện tại
  cũng chưa có gì.

**Yếu tố giảm nhẹ:** `RolesGuard` (toàn cục) vẫn kiểm tra vai trò thô trên hầu hết route,
và nhiều service có tự kiểm tra vai trò (`assertStudent`, `assertSystemAdministrator`,
`assertCriteriaManager`, kiểm tra `ownerMajorHeadId`…). Vì vậy đây **không phải leo thang
đặc quyền tức thì giữa các vai trò**, nhưng toàn bộ lớp "quyền + phạm vi" trong thiết kế
RBAC đang là trang trí.

**Khuyến nghị:**
1. Đăng ký `PermissionsGuard` làm `APP_GUARD` **sau** `AccessTokenGuard` (và sau
   `RolesGuard`), hoặc `@UseGuards` ở các controller cần.
2. Bổ sung test e2e: gọi một route có `@RequirePermission` bằng token thiếu quyền → mong
   đợi 403.
3. Seed collection `role_permissions` cho mọi vai trò (kèm migration + kiểm thử).
4. Quyết định rõ hành vi khi `scopeRequired` cần dữ liệu từ body/param (guard hiện chưa
   đọc `scopeField`).

---

### 🔴 #2 — Thiếu chống CSRF, production dùng cookie `SameSite=None`

**Vị trí:**
- `backend/src/auth/auth.service.ts:314-322` — `baseCookieOptions()`:
  `sameSite: isProduction ? 'none' : 'lax'`, `httpOnly: true`.
- `backend/src/auth/guards/access-token.guard.ts:36` — xác thực bằng cookie `access_token`
  đọc từ header `Cookie`. Không yêu cầu header tuỳ biến, không kiểm tra `Origin`/`Referer`,
  không có token CSRF.
- `grep -rniE "csrf|csurf" backend/src` → **không có gì**.
- `backend/src/main.ts` không tắt body-parser → NestJS mặc định parse cả
  `application/x-www-form-urlencoded` và `text/plain` (đây là các content-type "đơn giản",
  trình duyệt **không** gửi preflight).

**Kịch bản khai thác (production):**
Nạn nhân đang đăng nhập, truy cập trang web độc hại. Trang này auto-submit form:

```html
<form action="https://api.example.edu/api/achievements/my/<id>/submit" method="POST"></form>
<script>document.forms[0].submit()</script>
```

Vì `SameSite=None`, trình duyệt đính kèm cookie `access_token` → request được xác thực và
thực thi (nộp hồ sơ ngoài ý muốn). CORS **không** ngăn được: CORS chỉ chặn *đọc* phản hồi,
không chặn *gửi* request. Với các endpoint không cần body hoặc nhận form-encoded, request
được gửi mà không cần preflight.

Bề mặt bị ảnh hưởng: mọi endpoint `POST` đổi trạng thái không bắt buộc body JSON, ví dụ
`POST /api/achievements/my/:id/submit`, `POST /api/auth/logout`, `POST /api/auth/login`
(login-CSRF: ép nạn nhân đăng nhập vào tài khoản của kẻ tấn công). Nếu một admin mở trang
độc hại, các thao tác admin dạng POST cũng bị ảnh hưởng.

**Yếu tố giảm nhẹ:** ở dev (`SameSite=Lax`) khó khai thác hơn nhiều. Các request body JSON
thật sự bị preflight và bị CORS chặn.

**Khuyến nghị (chọn một, ưu tiên trên xuống):**
1. Thêm chống CSRF dạng **double-submit token** hoặc bắt buộc header tuỳ biến
   (`X-Requested-With`) cho mọi route đổi trạng thái + kiểm tra ở guard.
2. Chuyển sang `SameSite=Lax` và cùng domain (frontend + backend chung site) nếu kiến trúc
   cho phép → loại bỏ phần lớn CSRF.
3. Kiểm tra `Origin` header khớp `FRONTEND_URL` cho mọi request không phải GET/HEAD.
4. Tắt `urlencoded`/`text` body parser nếu API chỉ dùng JSON:
   `NestFactory.create(AppModule, { bodyParser: false })` rồi bật riêng `json()`.

---

### 🟠 #3 — Endpoint "chết": thiếu `@Roles` khiến `RolesGuard` chặn 403 vĩnh viễn

**Vị trí & hành vi:** `RolesGuard` (`backend/src/auth/guards/roles.guard.ts:32-34`) ném
`ForbiddenException('API này chưa khai báo chính sách vai trò.')` nếu route không public và
không có `@Roles`. Các route sau **chỉ** có `@RequirePermission` (vốn cũng đang vô hiệu -
xem #1) nên **luôn trả 403 cho mọi người dùng**:

- `backend/src/users/users.controller.ts`
  - `GET /api/users/creation-options` (dòng 44 — không có decorator nào)
  - `GET /api/users/coordinators` (dòng 49)
  - `POST /api/users/coordinators` (dòng 55)
  - `PUT /api/users/coordinators/:id/delegation` (dòng 61)
  - `DELETE /api/users/coordinators/:id/delegation` (dòng 71)
- `backend/src/achievements/achievement-evidence.controller.ts` — **toàn bộ controller**:
  - `GET /api/achievement-evidence/:fileId/download`
  - `DELETE /api/achievement-evidence/:fileId`

Đây là *fail-closed* nên **không phải lỗ hổng**, nhưng là **lỗi chức năng nghiêm trọng**:
chức năng tải/xoá minh chứng và quản lý điều phối viên hiện không dùng được. Đáng chú ý:
service `getEvidenceDownload` (`achievements.service.ts:1012`) đã có logic phân quyền
đúng nhưng không route nào chạm tới được.

**Khuyến nghị:** bổ sung `@Roles(...)` phù hợp cho từng route (ví dụ
`achievement-evidence` cho `STUDENT`, `MAJOR_HEAD`, `KSTN_PROGRAM_COORDINATOR`,
`SYSTEM_ADMINISTRATOR`; `coordinators` cho `MAJOR_HEAD`). Thêm test smoke gọi mọi route
với vai trò hợp lệ để bắt sớm loại lỗi này.

---

### 🟠 #4 — Secret API worker: tĩnh, mặc định đoán được, không kiểm tra độ dài

**Vị trí:**
- `worker/src/adapters/http_gateway.py:33` —
  `os.getenv("EXTRACTION_WORKER_SECRET", "dev-worker-secret")` (giá trị mặc định trong mã).
- `worker/.env.example` — ship sẵn `EXTRACTION_WORKER_SECRET=dev-worker-secret`.
- `backend/src/config/environment.ts:79` —
  `EXTRACTION_WORKER_SECRET: environment.EXTRACTION_WORKER_SECRET?.trim() || undefined`
  (không ép độ dài tối thiểu, khác với JWT secret bị ép ≥ 32 ký tự).
- `backend/src/extraction/extraction-worker.controller.ts:28-30` — `@Public()`, chỉ được
  bảo vệ bởi header `X-Extraction-Worker-Key` (so sánh bằng `timingSafeEqual`).

**Hệ quả:** API `/api/internal/extraction-worker/*` có thể: nhận job, **tải tài liệu minh
chứng gốc của sinh viên (dữ liệu cá nhân)**, và ghi kết quả trích xuất/phân loại tuỳ ý.
Nếu người vận hành copy `worker/.env.example` và đặt cùng giá trị ở backend cho khớp, secret
bảo vệ toàn bộ API này là `dev-worker-secret` — đoán được. Backend *fail-closed* khi không
đặt secret (tốt), nhưng rủi ro nằm ở giá trị mẫu.

**Khuyến nghị:**
1. Bỏ giá trị mặc định trong `http_gateway.py` — nếu thiếu env thì dừng hẳn.
2. Xoá giá trị thật trong `worker/.env.example`, thay bằng placeholder giống backend
   (`replace_with_a_distinct_32_character_worker_secret`).
3. Ép độ dài tối thiểu 32 ký tự trong `environment.ts` (kể cả khi optional).
4. Cân nhắc hạ tầng: chỉ cho phép truy cập route `internal/*` từ mạng nội bộ / mTLS.

---

### 🟡 #5 — Swagger UI công khai ở mọi môi trường

**Vị trí:** `backend/src/main.ts:37-61` — `SwaggerModule.setup('api/docs', ...)` gọi vô
điều kiện. Được mount trực tiếp lên Express nên **bỏ qua toàn bộ guard** của Nest.

**Hệ quả:** `GET /api/docs` và file OpenAPI JSON truy cập được không cần đăng nhập ở
production, để lộ toàn bộ bề mặt API, hình dạng DTO, và cả các endpoint worker nội bộ.

**Khuyến nghị:** chỉ bật khi `NODE_ENV !== 'production'`, hoặc đặt sau Basic-Auth/allowlist IP.

---

### 🟡 #6 — CSP tắt toàn cục + thiếu `nosniff` khi trả tệp

**Vị trí:** `backend/src/main.ts:19-23` — `helmet({ contentSecurityPolicy: false })`.
Các controller tải tệp (`attachments.controller.ts:69-74`,
`achievement-evidence.controller.ts:24-29`) chỉ set `Content-Type` + `Content-Disposition`,
**không set `X-Content-Type-Options: nosniff`**. `attachments` dùng `Content-Disposition:
inline`.

Loại tệp đã được giới hạn bằng magic-byte (chỉ PDF/PNG/JPEG — `achievements.service.ts:1509`)
nên rủi ro XSS lưu trữ thấp, nhưng nên phòng thủ theo chiều sâu.

**Khuyến nghị:** bật CSP tối thiểu (`default-src 'none'` cho API; policy riêng cho trang
docs), thêm `X-Content-Type-Options: nosniff` và cân nhắc `Content-Disposition: attachment`
cho mọi tệp tải xuống.

---

### 🟡 #7 — Rate limit / lockout in-memory; `TRUST_PROXY` mặc định `false`

**Vị trí:** `backend/src/app.module.ts:34-39` (ThrottlerModule mặc định lưu bộ nhớ),
`backend/src/auth/login-attempts.service.ts:15` (`Map` in-process),
`backend/src/config/environment.ts:45-49` (`TRUST_PROXY` mặc định `false` ngoài dev).

**Hệ quả:**
- Sau reverse proxy/LB mà không bật `trust proxy`, `req.ip` = IP của proxy → **mọi người
  dùng chung một "xô" rate-limit** (`loginIp` 20/phút, global 100/phút) → một IP có thể gây
  DoS / khoá đăng nhập toàn hệ thống.
- Khi scale nhiều instance, throttle + lockout theo từng pod → hiệu lực giảm.

Khoá theo định danh tài khoản (`login-attempts.service`, key bằng HMAC) vẫn hoạt động đúng.

**Khuyến nghị:** dùng store dùng chung (Redis) cho throttler + login-attempts; tài liệu hoá
rõ yêu cầu đặt `TRUST_PROXY=loopback` khi có reverse proxy nội bộ; kiểm tra cấu hình khi
khởi động.

---

### 🟡 #8 — Mặc định gán cứng khoa `'FIT'`

**Vị trí:** `backend/src/programs/programs.service.ts` — trong `getCreationOptions` và
`createProgram`: `!isSystemAdministrator && (!user.facultyCodes || length===0) ? ['FIT'] : ...`.

**Hệ quả:** một tài khoản `MAJOR_HEAD`/`FACULTY_ADMINISTRATOR` bị tạo thiếu `facultyCodes`
sẽ **âm thầm được cấp phạm vi trên khoa FIT** thay vì bị từ chối. `buildScopeFilter` (đọc
danh sách) lại xử lý đúng bằng sentinel `'__NONE__'` — không nhất quán.

**Khuyến nghị:** bỏ fallback `'FIT'`; nếu tài khoản thiếu phạm vi thì từ chối thao tác
(giống pattern `'__NONE__'`).

---

### 🟡 #9 — `.gitignore` dòng `database` che luôn `backend/src/database/`

**Vị trí:** cuối `.gitignore` có dòng `database` (không có `/`), khớp mọi thành phần đường
dẫn tên `database`, bao gồm `backend/src/database/`. File đã commit vẫn được theo dõi,
nhưng **file mới thêm vào `backend/src/database/` (ví dụ migration mới) sẽ bị bỏ qua âm
thầm**.

**Khuyến nghị:** đổi thành `/database/` (chỉ neo ở thư mục gốc).

---

### 🟡 #10 — `dns.setServers(['8.8.8.8','1.1.1.1'])` cứng trong `main.ts`

**Vị trí:** `backend/src/main.ts:10`.

**Hệ quả:** ép toàn bộ phân giải DNS của Node qua resolver công cộng → có thể hỏng phân
giải DNS nội bộ (MongoDB SRV, service mesh) và làm lộ tên host nội bộ cho bên thứ ba.

**Khuyến nghị:** bỏ, hoặc chỉ đặt qua biến môi trường tuỳ chọn.

---

## 3. Những điểm đã làm tốt (không cần sửa)

- JWT có `aud`/`iss`/`authVersion`/`jwtid`, gắn `sessionId` + kiểm tra phiên còn hoạt động
  ở mỗi request (`auth.service.ts`).
- Xoay vòng refresh token có phát hiện tái sử dụng / refresh đồng thời
  (`auth-sessions.repository.ts`, `ConcurrentRefreshException`).
- Chống dò tài khoản bằng `DUMMY_PASSWORD_HASH` (so sánh thời gian không đổi) khi login.
- bcrypt cost 12.
- Kiểm tra loại tệp bằng magic-byte, không tin `mimetype` do client gửi
  (`achievements.service.ts:1509`).
- Tên file lưu trữ sinh từ UUID v7 + `basename()` → không có path traversal.
- Kiểm tra quyền sở hữu ở tầng service cho tệp đính kèm, job trích xuất, AI intake
  (`{ _id, ownerId/uploadedByUserId: user.id }`).
- `ValidationPipe` toàn cục: `whitelist` + `forbidNonWhitelisted` + `transform`.
- So sánh secret worker bằng `timingSafeEqual` (có kiểm tra độ dài trước).
- Regex tìm kiếm người dùng được escape (`users.service.ts:78`) → không ReDoS/injection.
- LoginDto ép `IsString` → không có NoSQL injection qua `identifier`.

---

## 4. Thứ tự xử lý đề xuất

1. **#2 (CSRF)** và **#1 (PermissionsGuard)** — trước khi có bất kỳ triển khai production nào.
2. **#3** — khôi phục các endpoint bị chết (ảnh hưởng chức năng ngay).
3. **#4**, **#5** — trước production.
4. **#6–#10** — dọn dẹp trong sprint kế tiếp.
