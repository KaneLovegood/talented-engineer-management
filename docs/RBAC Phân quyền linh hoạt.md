# Tài liệu RBAC — Hệ thống Quản lý Kỹ sư Tài năng (KSTN)

> **Dành cho:** Intern / Developer mới tiếp nhận dự án  
> **Cập nhật:** 2026-09-06  
> **Nhánh tham khảo:** `fix/rbac`

---

## Mục lục

1. [RBAC là gì và tại sao cần nó?](#1-rbac-là-gì-và-tại-sao-cần-nó)
2. [Tổng quan kiến trúc 3 lớp](#2-tổng-quan-kiến-trúc-3-lớp)
3. [Các khái niệm cốt lõi](#3-các-khái-niệm-cốt-lõi)
4. [Danh sách vai trò (Roles)](#4-danh-sách-vai-trò-roles)
5. [Danh sách quyền (Permissions)](#5-danh-sách-quyền-permissions)
6. [Ma trận quyền mặc định theo vai trò](#6-ma-trận-quyền-mặc-định-theo-vai-trò)
7. [Phạm vi (Scope) — Ai được xem gì?](#7-phạm-vi-scope--ai-được-xem-gì)
8. [Ủy quyền (Delegation) cho Coordinator](#8-ủy-quyền-delegation-cho-coordinator)
9. [Luồng kiểm tra quyền từ đầu đến cuối](#9-luồng-kiểm-tra-quyền-từ-đầu-đến-cuối)
10. [Cấu trúc database](#10-cấu-trúc-database)
11. [Cách sử dụng trong code NestJS](#11-cách-sử-dụng-trong-code-nestjs)
12. [Quản trị qua giao diện UI](#12-quản-trị-qua-giao-diện-ui)
13. [Các giới hạn cứng (Hard Limits)](#13-các-giới-hạn-cứng-hard-limits)
14. [FAQ cho intern](#14-faq-cho-intern)

---

## 1. RBAC là gì và tại sao cần nó?

**RBAC** = Role-Based Access Control = Kiểm soát truy cập dựa trên vai trò.

Ý tưởng đơn giản: thay vì gán quyền trực tiếp cho từng người dùng (rất khó quản lý khi hàng trăm người), hệ thống gán **vai trò** cho người dùng và gán **quyền** cho vai trò đó.

```
Người dùng  →  có Vai trò  →  Vai trò có Quyền  →  Quyền cho phép thao tác
Nguyễn Văn A  →  MAJOR_HEAD  →  PROGRAM_CREATE, CRITERIA_READ, ...
```

Hệ thống KSTN mở rộng thêm 2 khái niệm:
- **Scope (Phạm vi):** Quyền chỉ áp dụng trong phạm vi nhất định (toàn trường / khoa / ngành). Trong đây có 2 role đặc biệt là System_admin (Toàn trường) và Student (cá nhân) được gán thẳng scope.
- **Delegation (Ủy quyền):** Coordinator được cấp trên ủy quyền cho từng chương trình cụ thể.

---

## 2. Tổng quan kiến trúc 3 lớp

```
┌─────────────────────────────────────────────────────┐
│               HTTP Request đến API                  │
└─────────────────┬───────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────┐
│  Lớp 1: Base Permission Check                       │
│  "Vai trò của bạn có quyền này không?"              │
│  Nguồn: role_permissions collection (MongoDB)       │
│  Fallback: ROLE_BASE_PERMISSIONS trong rbac.types   │
└─────────────────┬───────────────────────────────────┘
                  │ ✅ có quyền
                  ▼
┌─────────────────────────────────────────────────────┐
│  Lớp 2: Hierarchical Scope Check                    │
│  "Tài nguyên này có nằm trong phạm vi của bạn?"     │
│  ALL > FACULTY > MAJOR > PROGRAM > OWN              │
└─────────────────┬───────────────────────────────────┘
                  │ ✅ trong phạm vi
                  ▼
┌─────────────────────────────────────────────────────┐
│  Lớp 3: Delegation Constraint (chỉ Coordinator)     │
│  "Bạn đã được ủy quyền trên chương trình này chưa?" │
│  Nguồn: delegations collection (MongoDB)            │
└─────────────────┬───────────────────────────────────┘
                  │ ✅ đã ủy quyền
                  ▼
                ✅ ALLOWED
```

> **Lưu ý quan trọng:** Cả 3 lớp phải đều PASS thì mới được phép. Fail bất kỳ lớp nào → 403 Forbidden.
> **Một lưu ý quan trọng khác:** trong kiến trúc này Role chỉ là container để chứa các Permission vì vậy không dùng role để xét tính hợp lệ cho API thay vào đó dựa vào Permission để quyết định Role đó có quyền thực thi với Resource đó hay không và dùng Scope để biết được họ có thể thao tác tới mức nào.

---

## 3. Các khái niệm cốt lõi

### 3.1 Permission (Quyền)

Một quyền = một thao tác cụ thể trên một loại tài nguyên (Resource ở đây được xác định là các table trong cơ sở dữ liệu).

**Cú pháp:** `{RESOURCE}_{ACTION}`  
**Ví dụ:** `PROGRAM_CREATE`, `CRITERIA_READ`, `ACHIEVEMENT_DELETE`

Có **5 hành động (actions):**

| Action    | Ý nghĩa                     |
| --------- | --------------------------- |
| `READ`    | Xem / đọc dữ liệu           |
| `CREATE`  | Tạo mới                     |
| `UPDATE`  | Chỉnh sửa                   |
| `DELETE`  | Xóa                         |
| `APPROVE` | Phê duyệt / công bố kết quả |

Có **7 loại tài nguyên (resources):**

| Resource | Ý nghĩa |
|----------|---------|
| `PROGRAM` | Chương trình đào tạo KSTN |
| `CRITERIA` | Bộ tiêu chí đánh giá & thang điểm |
| `ACHIEVEMENT` | Thành tích & minh chứng của sinh viên |
| `PROGRAM_CYCLE` | Đợt xét tuyển (admission cycle) |
| `COORDINATOR` | Phân công người phụ trách |
| `USER` | Tài khoản người dùng |
| `ROLE` | Vai trò & ma trận quyền |

### 3.2 Role (Vai trò)

Vai trò là nhóm quyền được đặt tên. Mỗi người dùng có đúng **1 vai trò chính** (field `role` trong collection `auth_users`).

Có thêm `user_role_assignments` cho trường hợp cần gán đa vai trò (multi-role), nhưng chức năng chính vẫn là 1 vai trò.

### 3.3 Scope (Phạm vi)

Scope xác định người dùng có thể thao tác với dữ liệu của phạm vi nào:

| Scope | Ký hiệu `scopeId` | Ý nghĩa |
|-------|-------------------|---------|
| `ALL` | `*` | Toàn hệ thống |
| `FACULTY` | VD: `FIT` | Trong 1 khoa cụ thể |
| `MAJOR` | VD: `SE` | Trong 1 ngành cụ thể |
| `OWN` | `{userId}` | Chỉ dữ liệu của chính mình |

**Hệ phân cấp:** `ALL` > `FACULTY` > `MAJOR` > `OWN`  
Ví dụ: người có scope `FACULTY=FIT` được thao tác với tất cả ngành thuộc khoa FIT.

### 3.4 Delegation (Ủy quyền)

Chỉ dành cho vai trò **KSTN_PROGRAM_COORDINATOR**. Coordinator không tự động có quyền trên mọi chương trình trong ngành của mình — họ cần được **ủy quyền (delegate)** cụ thể vào từng chương trình hoặc ngành.

**Quy tắc giao thoa (Intersection Rule):**
```
Quyền thực tế = Quyền cơ sở của vai trò ∩ Quyền được ủy quyền
```
Ví dụ: Vai trò Coordinator có `PROGRAM_CYCLE_APPROVE`, nhưng delegation chỉ cấp `PROGRAM_CYCLE_READ` → kết quả cuối chỉ có `PROGRAM_CYCLE_READ`.

---

## 4. Danh sách vai trò (Roles)

Hệ thống có **8 vai trò hệ thống** (field `isSystem: true` trong DB):

| Mã vai trò | Tên hiển thị | Scope mặc định | Ghi chú |
|-----------|-------------|----------------|---------|
| `SYSTEM_ADMINISTRATOR` | Quản trị viên hệ thống | `ALL` | Quyền tối cao, **không thể xem/sửa/xóa qua UI** |
| `SCHOOL_LEADERSHIP` | Ban giám hiệu | `ALL` | Chỉ xem, không sửa |
| `ACADEMIC_AFFAIRS_REPRESENTATIVE` | Phòng Đào tạo | `ALL` | Chỉ xem |
| `FACULTY_LEADERSHIP_REPRESENTATIVE` | Lãnh đạo Khoa | `FACULTY` | Xem trong phạm vi khoa |
| `FACULTY_ADMINISTRATOR` | Giáo vụ Khoa | `FACULTY` | Quản lý user & coordinator trong khoa |
| `MAJOR_HEAD` | Trưởng Ngành | `MAJOR` | Toàn quyền trong phạm vi ngành |
| `KSTN_PROGRAM_COORDINATOR` | Phụ trách chương trình KSTN | `MAJOR` | Cần delegation cụ thể mới hoạt động |
| `STUDENT` | Sinh viên | `OWN` | Chỉ thao tác dữ liệu của chính mình, **không thể xem/sửa qua UI** |

> **Intern cần nhớ:** `SYSTEM_ADMINISTRATOR` và `STUDENT` là 2 vai trò bị khoá hoàn toàn khỏi UI quản lý — không sửa được, không xoá được. Đây là quy tắc cứng trong code.

---

## 5. Danh sách quyền (Permissions)

Tổng cộng **29 quyền** được định nghĩa trong `backend/src/auth/rbac.types.ts`:

### PROGRAM (4 quyền)

| Mã | Tên |
|----|-----|
| `PROGRAM_READ` | Xem chương trình đào tạo |
| `PROGRAM_CREATE` | Tạo chương trình đào tạo |
| `PROGRAM_UPDATE` | Cập nhật chương trình đào tạo |
| `PROGRAM_DELETE` | Xóa chương trình đào tạo |

### CRITERIA (4 quyền)

| Mã | Tên |
|----|-----|
| `CRITERIA_READ` | Xem tiêu chí đánh giá |
| `CRITERIA_CREATE` | Tạo bộ tiêu chí |
| `CRITERIA_UPDATE` | Cập nhật bộ tiêu chí |
| `CRITERIA_DELETE` | Xóa bộ tiêu chí |

### ACHIEVEMENT (4 quyền)

| Mã | Tên |
|----|-----|
| `ACHIEVEMENT_READ` | Xem thành tích sinh viên |
| `ACHIEVEMENT_CREATE` | Khai báo thành tích |
| `ACHIEVEMENT_UPDATE` | Cập nhật thành tích |
| `ACHIEVEMENT_DELETE` | Xóa thành tích |

### PROGRAM_CYCLE (5 quyền)

| Mã | Tên |
|----|-----|
| `PROGRAM_CYCLE_READ` | Xem đợt xét tuyển |
| `PROGRAM_CYCLE_CREATE` | Mở / Tạo đợt xét tuyển |
| `PROGRAM_CYCLE_UPDATE` | Cập nhật đợt xét tuyển |
| `PROGRAM_CYCLE_DELETE` | Xóa đợt xét tuyển |
| `PROGRAM_CYCLE_APPROVE` | Phê duyệt đợt xét tuyển & hồ sơ |

### COORDINATOR (4 quyền)

| Mã | Tên |
|----|-----|
| `COORDINATOR_READ` | Xem người phụ trách |
| `COORDINATOR_CREATE` | Phân công người phụ trách |
| `COORDINATOR_UPDATE` | Cập nhật phân công |
| `COORDINATOR_DELETE` | Hủy phân công |

### USER (4 quyền)

| Mã | Tên |
|----|-----|
| `USER_READ` | Xem danh sách tài khoản |
| `USER_CREATE` | Tạo tài khoản |
| `USER_UPDATE` | Cập nhật tài khoản |
| `USER_DELETE` | Xóa / vô hiệu hoá tài khoản |

### ROLE (4 quyền)

| Mã | Tên |
|----|-----|
| `ROLE_READ` | Xem danh sách vai trò |
| `ROLE_CREATE` | Tạo vai trò mới |
| `ROLE_UPDATE` | Cập nhật vai trò & ma trận quyền |
| `ROLE_DELETE` | Xóa vai trò |

---

## 6. Ma trận quyền mặc định theo vai trò

Bảng dưới đây thể hiện quyền mặc định khi seed DB. Admin có thể thay đổi sau qua UI.

| Quyền | SYS_ADMIN | SCHOOL | ACAD | FAC_LEAD | FAC_ADMIN | MAJOR_HEAD | COORDINATOR | STUDENT |
|-------|:---------:|:------:|:----:|:--------:|:---------:|:----------:|:-----------:|:-------:|
| PROGRAM_READ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| PROGRAM_CREATE | ✅ | | | | | ✅ | | |
| PROGRAM_UPDATE | ✅ | | | | | ✅ | | |
| PROGRAM_DELETE | ✅ | | | | | ✅ | | |
| CRITERIA_READ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| CRITERIA_CREATE | ✅ | | | | | ✅ | | |
| CRITERIA_UPDATE | ✅ | | | | | ✅ | | |
| CRITERIA_DELETE | ✅ | | | | | ✅ | | |
| ACHIEVEMENT_READ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| ACHIEVEMENT_CREATE | ✅ | | | | | | | ✅ |
| ACHIEVEMENT_UPDATE | ✅ | | | | | | | ✅ |
| ACHIEVEMENT_DELETE | ✅ | | | | | | | ✅ |
| PROGRAM_CYCLE_READ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| PROGRAM_CYCLE_CREATE | ✅ | | | | | ✅ | | |
| PROGRAM_CYCLE_UPDATE | ✅ | | | | | ✅ | | |
| PROGRAM_CYCLE_DELETE | ✅ | | | | | ✅ | | |
| PROGRAM_CYCLE_APPROVE | ✅ | | | | | ✅ | ✅ | |
| COORDINATOR_READ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | | |
| COORDINATOR_CREATE | ✅ | | | | ✅ | ✅ | | |
| COORDINATOR_UPDATE | ✅ | | | | ✅ | ✅ | | |
| COORDINATOR_DELETE | ✅ | | | | ✅ | ✅ | | |
| USER_READ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | | |
| USER_CREATE | ✅ | | | | ✅ | | | |
| USER_UPDATE | ✅ | | | | ✅ | | | |
| USER_DELETE | ✅ | | | | ✅ | | | |
| ROLE_READ | ✅ | | | | ✅ | | | |
| ROLE_CREATE | ✅ | | | | | | | |
| ROLE_UPDATE | ✅ | | | | | | | |
| ROLE_DELETE | ✅ | | | | | | | |

> **Lưu ý:** Đây là quyền mặc định khi seed. Admin có thể tuỳ chỉnh qua UI (trừ SYSTEM_ADMINISTRATOR và STUDENT được set theo bộ quyền mặc định).

---

## 7. Phạm vi (Scope) — Ai được xem gì?

### Cách hệ thống xác định scope của người dùng

Khi request đến, engine tìm scope từ:
1. Lấy `roleCodes` của user từ JWT token
2. Tra cứu `scopeType` của từng role trong DB
3. Kết hợp với `facultyCodes`, `majorCodes`, `programIds` trong profile của user

**Ví dụ cụ thể:**

```
Người dùng: Trưởng Ngành Kỹ thuật Phần mềm (SE)
  role: MAJOR_HEAD
  majorCodes: ["SE"]
  facultyCodes: ["FIT"]

→ Scope được tính: { scopeType: "MAJOR", scopeId: "SE" }
→ Được thao tác: tất cả chương trình/dữ liệu thuộc ngành SE
→ Không được thao tác: chương trình thuộc ngành CS, CS_AI...
```

### Cách scope kiểm tra với tài nguyên

Khi request vào endpoint `/programs/FIT_SE_K18`, engine:
1. Tra DB: `program.majorCode = "SE"`, `program.facultyCode = "FIT"`
2. So sánh với scopes của user:
   - User scope `MAJOR=SE`? Khớp → PASS ✅
   - User scope `FACULTY=FIT`? Khớp → PASS ✅
   - User scope `ALL`? Luôn PASS ✅
   - User scope `MAJOR=CS`? Không khớp → FAIL → 403 ❌

### Trường hợp endpoint không chứa thông tin scope

Nếu request không có `facultyCode`, `majorCode`, `programCode` nào trong params/query/body thì scope check tự động PASS — việc filter dữ liệu theo scope được uỷ nhiệm cho service layer tự xử lý.

---

## 8. Ủy quyền (Delegation) cho Coordinator

### Tại sao cần Delegation?

Coordinator (`KSTN_PROGRAM_COORDINATOR`) là vai trò đặc biệt — họ được phân công phụ trách **từng chương trình cụ thể**, không phải toàn bộ ngành. Nếu chỉ dùng scope, họ sẽ thao tác được tất cả chương trình trong ngành → không đúng.

### Delegation hoạt động như thế nào?

Admin hoặc Major Head tạo delegation record trong DB:

```json
{
  "userId": "coordinator-123",
  "resourceType": "PROGRAM",
  "resourceId": "FIT_SE_K18",
  "permissions": ["PROGRAM_CYCLE_READ", "PROGRAM_CYCLE_APPROVE"],
  "validFrom": "2026-01-01",
  "validTo": "2026-12-31",
  "status": "ACTIVE"
}
```

Khi Coordinator gọi API liên quan đến `FIT_SE_K18`:
1. Engine tìm delegation active của user trên `FIT_SE_K18`
2. Tính **giao thoa**: `Quyền vai trò ∩ Quyền delegation`
3. Nếu quyền cần thiết nằm trong giao thoa → ALLOWED

**Quan trọng:** Nếu Coordinator gọi endpoint **không có programCode/majorCode** (ví dụ: xem danh sách chương trình), delegation check bị bỏ qua → ALLOWED để coordinator thấy được danh sách; filter sẽ do service layer xử lý.

### Trạng thái Delegation

| Status | Ý nghĩa |
|--------|---------|
| `ACTIVE` | Đang hiệu lực |
| `REVOKED` | Bị thu hồi thủ công |
| `EXPIRED` | Hết hạn (`validTo` đã qua) |

---

## 9. Luồng kiểm tra quyền từ đầu đến cuối

Ví dụ: **Coordinator `user-A` muốn APPROVE hồ sơ trong đợt xét tuyển của chương trình `FIT_SE_K18`**

```
Request: PATCH /admission-cycles/cycle-001/approve
         (programCode = "FIT_SE_K18" trích từ body/params)

Bước 1 — Base Permission Check:
  → roleCode của user-A: ["KSTN_PROGRAM_COORDINATOR"]
  → Tra DB: role_permissions của KSTN_PROGRAM_COORDINATOR
  → Có "PROGRAM_CYCLE_APPROVE"? ✅ YES → tiếp tục

Bước 2 — Ownership Check (nếu endpoint yêu cầu OWN):
  → Endpoint này không yêu cầu ownership → bỏ qua

Bước 3 — Hierarchical Scope Check:
  → user-A.majorCodes = ["SE"]
  → scopeType = "MAJOR", scopeId = "SE"
  → Program FIT_SE_K18 thuộc majorCode = "SE" ✅ → PASS

Bước 4 — Delegation Check (user là COORDINATOR):
  → Tìm delegation: userId=user-A, resourceType=PROGRAM, resourceId=FIT_SE_K18, status=ACTIVE
  → Tìm thấy: permissions = ["PROGRAM_CYCLE_READ", "PROGRAM_CYCLE_APPROVE"]
  → Giao thoa với base permissions của vai trò
  → "PROGRAM_CYCLE_APPROVE" có trong giao thoa? ✅ YES

Kết quả: ✅ ALLOWED
```

---

## 10. Cấu trúc database

### Collections liên quan đến RBAC

#### `roles` — Danh sách vai trò

```json
{
  "code": "MAJOR_HEAD",
  "name": "Trưởng Ngành",
  "description": "...",
  "scopeType": "MAJOR",
  "isSystem": true,
  "status": "ACTIVE"
}
```

#### `permissions` — Danh sách quyền (auto-sync khi start app)

```json
{
  "code": "PROGRAM_CREATE",
  "resource": "PROGRAM",
  "action": "CREATE",
  "name": "Tạo chương trình đào tạo",
  "description": "..."
}
```

#### `role_permissions` — Quyền của từng vai trò

```json
{
  "roleCode": "MAJOR_HEAD",
  "permissionCode": "PROGRAM_CREATE",
  "scope": "MAJOR",
  "scopes": ["MAJOR"]
}
```

> **Chú ý field `scopes` vs `scope`:** `scopes` (array) là field mới, ưu tiên hơn. `scope` (string) là field cũ, giữ lại để tương thích ngược. Khi cả hai đều có thì dùng `scopes`. Khi viết code mới, luôn set cả hai.

#### `user_role_assignments` — Gán vai trò cho user (hỗ trợ đa vai trò)

```json
{
  "userId": "user-123",
  "roleCode": "MAJOR_HEAD",
  "scopeType": "MAJOR",
  "scopeId": "SE",
  "status": "ACTIVE",
  "validFrom": "2026-01-01",
  "validTo": null,
  "assignedBy": "admin-001"
}
```

#### `delegations` — Ủy quyền cho Coordinator

```json
{
  "userId": "coordinator-123",
  "roleAssignmentId": "assignment-456",
  "resourceType": "PROGRAM",
  "resourceId": "FIT_SE_K18",
  "permissions": ["PROGRAM_CYCLE_READ", "PROGRAM_CYCLE_APPROVE"],
  "delegatedBy": "major-head-789",
  "validFrom": "2026-01-01",
  "validTo": "2026-12-31",
  "status": "ACTIVE"
}
```

#### `auth_users` — Thông tin user (các field quan trọng với RBAC)

```json
{
  "role": "MAJOR_HEAD",
  "facultyCodes": ["FIT"],
  "majorCodes": ["SE"],
  "programIds": ["id-001"]
}
```

---

## 11. Cách sử dụng trong code NestJS

### Bảo vệ endpoint bằng decorator

```typescript
import { RequirePermission } from '../auth/decorators/permissions.decorator';

@Controller('programs')
export class ProgramsController {

  // Bất kỳ ai có PROGRAM_READ đều xem được
  @Get()
  @RequirePermission('PROGRAM_READ')
  listPrograms() { ... }

  // Cần PROGRAM_CREATE mới tạo được
  @Post()
  @RequirePermission('PROGRAM_CREATE')
  createProgram(@Body() dto: CreateProgramDto) { ... }

  // Cần quyền VÀ phải là chính chủ (scope OWN)
  @Patch(':id')
  @RequirePermission('ACHIEVEMENT_UPDATE', { scopeRequired: 'OWN' })
  updateMyAchievement() { ... }
}
```

### Kiểm tra quyền thủ công trong service

```typescript
constructor(private readonly authEngine: AuthorizationEngineService) {}

async doSomething(user: AuthUser, programCode: string) {
  // Cách 1: Chỉ kiểm tra có quyền không
  const hasPerm = await this.authEngine.hasPermission(user, 'PROGRAM_UPDATE');

  // Cách 2: Kiểm tra quyền + scope context đầy đủ
  const allowed = await this.authEngine.checkAccess(
    user,
    'PROGRAM_UPDATE',
    { programCode }   // ResourceContext
  );

  if (!allowed) throw new ForbiddenException();
}
```

### Lấy danh sách programId user được truy cập

```typescript
// null  → user có ALL scope, không cần filter
// []    → user không có quyền trên bất kỳ program nào
// [...] → chỉ filter trong danh sách này
const accessibleIds = await this.authEngine.resolveAccessibleProgramIds(user);

if (accessibleIds !== null) {
  query._id = { $in: accessibleIds };
}
```

### Endpoint không cần auth

```typescript
import { Public } from '../auth/decorators/public.decorator';

@Get('health')
@Public()
healthCheck() { return 'OK'; }
```

---

## 12. Quản trị qua giao diện UI

Truy cập menu **"Phân quyền"** trên sidebar để:

### Xem và sửa ma trận quyền của vai trò

- Vào trang `/dashboard/permissions`
- Chọn vai trò → thấy bảng checkbox quyền × scope
- Thay đổi → Save

### Tạo vai trò tuỳ chỉnh

- Click "Tạo vai trò mới"
- Điền mã (code), tên, scope mặc định
- Chọn preset:
  - `VIEWER` → chỉ cấp các quyền READ
  - `EDITOR` → cấp READ + CREATE + UPDATE
  - `MANAGER` → cấp READ + CREATE + UPDATE + DELETE
  - `FULL_ACCESS` → cấp tất cả quyền

### Clone vai trò

- Nhân bản vai trò hiện có → tạo vai trò mới với cùng bộ quyền
- Hữu ích khi muốn tạo "Trưởng Ngành tuỳ chỉnh" từ MAJOR_HEAD gốc

### Xem quyền hiệu lực của một user cụ thể

- Vào `/dashboard/users` → Chọn user → "Xem quyền hiệu lực"
- Hiển thị: Vai trò → Quyền cụ thể → Scope của từng quyền

### Các hạn chế trên UI

- **Không thể** xem/sửa/xóa vai trò `SYSTEM_ADMINISTRATOR` và `STUDENT`
- **Không thể** xóa vai trò đang có user sử dụng
- **Không thể** tự sửa vai trò của chính mình (trừ SYSTEM_ADMINISTRATOR)

---

## 13. Các giới hạn cứng (Hard Limits)

Các rule được code cứng, **không thể thay đổi qua UI hay API:**

| # | Giới hạn | Lý do |
|---|---------|-------|
| 1 | `SYSTEM_ADMINISTRATOR` và `STUDENT` không hiển thị trong danh sách vai trò UI | Tránh vô tình sửa nhầm |
| 2 | Không thể sửa vai trò của chính mình (trừ SYS_ADMIN) | Ngăn privilege escalation |
| 3 | Không thể xóa vai trò `isSystem = true` | Bảo vệ cấu hình hệ thống |
| 4 | Không thể xóa vai trò đang có user | Tránh orphaned user |
| 5 | Permissions được auto-sync khi app khởi động | Luôn đồng bộ với code |
| 6 | Quyền lỗi thời (không có trong `SYSTEM_PERMISSIONS`) tự động bị xóa | Dọn dẹp DB tự động |

---

## 14. FAQ cho intern

**Q: User có đúng quyền nhưng vẫn bị 403, tại sao?**  
A: Kiểm tra theo thứ tự: (1) Quyền có trong `role_permissions` của vai trò họ không? (2) `facultyCodes`/`majorCodes` có match với tài nguyên không? (3) Nếu là Coordinator, delegation có đang ACTIVE và đúng `programCode` không?

**Q: Làm sao biết user hiện tại có quyền gì?**  
A: Vào UI → Users → chọn user → "Xem quyền hiệu lực". Hoặc gọi API `GET /roles/users/:userId/effective-permissions`.

**Q: Tôi thêm permission mới vào `SYSTEM_PERMISSIONS`, có cần chạy script migrate không?**  
A: Không cần. Khi app khởi động, `RolesService.onModuleInit()` tự động sync permissions vào DB. Quyền cũ không còn trong code cũng tự bị xóa.

**Q: Coordinator có thể thấy danh sách tất cả chương trình không?**  
A: Có thể thấy danh sách (scope check bỏ qua khi không có context cụ thể), nhưng khi thao tác trên từng chương trình thì cần delegation. Service layer filter thêm bằng `resolveAccessibleProgramIds`.

**Q: `scopes` và `scope` trong `role_permissions` khác gì nhau?**  
A: `scopes` (array, mới) cho phép một quyền áp dụng trên nhiều scope cùng lúc. `scope` (string, cũ) chỉ 1 scope — giữ lại để tương thích ngược. Khi `scopes` có giá trị thì engine dùng `scopes`, ngược lại fallback về `scope`. Khi viết code mới, luôn set cả hai.

**Q: Tôi muốn thêm vai trò mới, làm theo thứ tự nào?**  
A: (1) Tạo role qua UI hoặc `POST /roles`. (2) Cập nhật permissions qua `PUT /roles/:code/permissions`. (3) Assign role cho user qua `PUT /users/:id`. (4) Nếu là Coordinator mới, tạo delegation qua phần phân công coordinator.

---

*Tài liệu này phản ánh code tại nhánh `fix/rbac`. Khi có thay đổi lớn về RBAC, cần cập nhật file này.*
