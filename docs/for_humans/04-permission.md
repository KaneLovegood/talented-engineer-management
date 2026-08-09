# 04 — Phân quyền & Cách ly dữ liệu (Permission & Multi-tenant Isolation)

---

## 1. Ba lớp kiểm soát truy cập (Theo mô hình Roomify)

Hệ thống quản lý chương trình KSTN kiểm soát truy cập bằng **ba lớp độc lập, xếp chồng**. Một request phải vượt qua cả ba mới chạm được dữ liệu.

```mermaid
flowchart TD
    REQ[HTTP Request] --> L1

    subgraph L1 [Layer 1: Authentication - JwtAuthGuard]
        A1[Has @Public? -> Skip]
        A2[Verify JWT from cookie/header]
        A3[Query DB: user exists and active]
    end

    L1 -->|401 if invalid| ERR1[401 Unauthorized]
    L1 --> L2

    subgraph L2 [Layer 2: Roles - RolesGuard]
        B1[Read @Roles metadata on handler/class]
        B2[No @Roles -> Skip]
        B3[roles.includes request.user.roleCodes]
    end

    L2 -->|403 if invalid role| ERR2[403 Forbidden]
    L2 --> L3

    subgraph L3 [Layer 3: Scope/Data Ownership]
        C1[Authorize based on Data Ownership]
        C2[Query DB: Record belongs to user scope?]
    end

    L3 -->|404 if out of scope| ERR3[404 Not Found]
    L3 --> OK[Access Granted]
```

| Lớp | Câu hỏi trả lời | Sai thì trả về |
|---|---|---|
| 1 — Xác thực | *Bạn là ai?* | **401** |
| 2 — Vai trò | *Vai trò của bạn có được dùng chức năng này không?* | **403** |
| 3 — Phạm vi | *Bản ghi cụ thể này có thuộc phạm vi quản lý của bạn không?* | **404** |

> **Quyết định thiết kế quan trọng:** Vi phạm quyền sở hữu/phạm vi (Lớp 3) phải trả về **404 Not Found** chứ không phải 403 Forbidden. Điều này nhằm không tiết lộ sự tồn tại của tài nguyên (ví dụ: Sinh viên A dò ID hồ sơ của Sinh viên B sẽ nhận 404, như thể hồ sơ đó không tồn tại).

---

## 2. Lớp 2 — Phân quyền theo vai trò (RBAC)

### 2.1. Cơ chế hoạt động

- Dựa trên danh sách `ROLE_CODES` từ `JWT payload` (`request.user.roleCodes`).
- Decorator `@Roles('STUDENT', 'MAJOR_HEAD', ...)` sẽ kiểm tra xem mảng role của user có giao với mảng role yêu cầu hay không.

### 2.2. Ma trận quyền hạn tổng quan

**Lưu ý đặc biệt về Quản trị viên hệ thống (SYSTEM_ADMINISTRATOR):**
Quản trị viên hệ thống có toàn quyền xem (Read) mọi dữ liệu và cấu hình hệ thống, nhưng **KHÔNG CÓ QUYỀN GHI (Write/Update/Delete)** đối với các quyết định nghiệp vụ cốt lõi (như duyệt hồ sơ, sửa tiêu chí xét tuyển, chấm điểm).

Ký hiệu: 
- **C** = Create, **R** = Read, **U** = Update, **D** = Delete, **A** = Approve/Reject.
- **-** = Không có quyền.

| Chức năng | Sinh viên | Phụ trách KSTN (Program Coord) | Chủ nhiệm ngành (Major Head) | Lãnh đạo Khoa / Quản trị Khoa | Lãnh đạo Trường / Phòng ĐT | Quản trị Hệ thống |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| **Quản lý Tài khoản & Phân quyền** | - | - | - | R (trong Khoa) | R (Toàn trường) | CRUD |
| **Quản lý Tổ chức (Khoa, Ngành)** | - | - | - | R, U (trong Khoa) | R (Toàn trường) | CRUD |
| **Cấu hình Chương trình KSTN** | R | CRUD (trong C.Trình) | CRUD (trong Ngành) | R (trong Khoa) | R (Toàn trường) | CRUD |
| **Quản lý Đợt xét tuyển** | R | R (trong C.Trình) | CRUD (trong Ngành) | R (trong Khoa) | R (Toàn trường) | R |
| **Bộ tiêu chí & Quy tắc điểm** | R | CRUD (trong C.Trình) | CRUD (trong Ngành) | R (trong Khoa) | R (Toàn trường) | R |
| **Công bố kết quả / Công bố Tiêu chí**| - | - | **A** (Quyết định cuối) | - | - | - |
| **Hồ sơ / Thành tích Sinh viên** | CRUD (Bản thân) | R, U, **A** (Ủy quyền) | R, U, **A** (Quyết định cuối) | R (trong Khoa) | R (Toàn trường) | R |

---

## 3. Lớp 3 — Cách ly dữ liệu nhiều cấp (Scope Data Isolation)

### 3.1. Chuỗi phân cấp dữ liệu

Hệ thống phân cấp quyền sở hữu dữ liệu từ lớn đến nhỏ:
`Trường -> Khoa -> Ngành -> Chương trình -> Đợt xét -> Hồ sơ sinh viên`

User được gán vào một cấp nào đó (thông qua `facultyCodes`, `majorCodes`, `programCodes` trong JWT) sẽ **chỉ thấy** dữ liệu thuộc cây phân cấp đó.

### 3.2. Cơ chế lọc dữ liệu (Data Scoping)

Việc kiểm tra "dữ liệu này có thuộc về tôi không" **không được thực hiện bằng vòng lặp trong code (RAM)**, mà phải được **đẩy thẳng vào câu truy vấn Database (SQL/Prisma)**.

#### Ví dụ lấy danh sách Hồ sơ (List)

- **Sinh viên:** `WHERE studentId = user.sub`
- **Chủ nhiệm ngành:** `WHERE majorCode IN user.majorCodes`
- **Người phụ trách chương trình:** `WHERE programCode IN user.programCodes`
- **Quản trị hệ thống:** Không có mệnh đề WHERE giới hạn phạm vi (nhưng chỉ lấy Read-only).

#### Ví dụ kiểm tra quyền ghi một bản ghi cụ thể (Detail/Mutation)

| Hành động | Điều kiện kiểm tra Lớp 3 | Thất bại trả về |
|---|---|---|
| Sinh viên sửa Thành tích | `Achievement.studentId == user.sub` | 404 `Achievement not found` |
| Phụ trách KSTN duyệt Hồ sơ | `Application.programCode IN user.programCodes` | 404 `Application not found` |
| Chủ nhiệm ngành sửa Tiêu chí | `CriteriaProfile.majorCode IN user.majorCodes` | 404 `CriteriaProfile not found` |

### 3.3. Ví dụ luồng kiểm tra sở hữu đầy đủ

```mermaid
sequenceDiagram
    autonumber
    participant U as Student A
    participant G as Guards
    participant C as ApplicationController
    participant S as ApplicationService
    participant DB as Database

    U->>G: GET /student/applications/active (ID of Student B)
    G->>G: Layer 1 - JWT Valid
    G->>G: Layer 2 - Role Student Valid
    G->>C: Request Passed
    C->>S: getApplication(Id of B, user = A)
    S->>DB: SELECT from Application WHERE id = B AND studentId = A
    DB-->>S: NULL (No matching record for student A)
    S-->>U: throw NotFoundException (404)
```

---

## 4. Xử lý ngoại lệ với Quản trị Hệ thống (System Admin)

Theo yêu cầu nghiệp vụ, Quản trị viên hệ thống là Role lớn nhất về mặt kỹ thuật, nhưng **không phải là người làm nghiệp vụ**.
- API lấy danh sách (`GET`): System Admin sẽ lấy được dữ liệu không bị giới hạn Scope (ví dụ lấy toàn bộ tiêu chí của hệ thống).
- API thay đổi dữ liệu (`POST`, `PUT`, `DELETE`): Các API liên quan đến Module Nghiệp vụ (Chấm điểm, Hồ sơ, Tiêu chí) sẽ **loại bỏ `SYSTEM_ADMINISTRATOR` khỏi `@Roles(...)`** để ngăn chặn admin sửa đổi dữ liệu nghiệp vụ, đảm bảo tính toàn vẹn (ví dụ: Admin không thể sửa điểm của sinh viên).
