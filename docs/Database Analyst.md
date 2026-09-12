# Báo cáo Phân tích Kiến trúc Cơ sở Dữ liệu (Database Analysis)
## Hệ thống Quản lý Kỹ sư Tài năng (KSTN Program Management System)

> **Tài liệu tham khảo chuyên sâu về cấu trúc dữ liệu cho Nhà phát triển, Kiến trúc sư phần mềm và Quản trị cơ sở dữ liệu.**  
> **Cập nhật:** 2026-09-11  
> **Công nghệ lõi:** MongoDB 7.x, Mongoose ODM 11.x, NestJS 11.x, TypeScript Strict Mode, UUIDv7.

---

## 1. Tổng quan Kiến trúc Cơ sở Dữ liệu

Hệ thống Quản lý Kỹ sư Tài năng (KSTN) được xây dựng dựa trên kiến trúc **Domain-Driven Design (DDD)** kết hợp mô hình lưu trữ **Hybrid Document-Relational** trên nền tảng **MongoDB**.

### 1.1. Đặc điểm Kiến trúc Lõi
- **Mô hình Hybrid**: Tận dụng tính linh hoạt của Document NoSQL (cho cấu hình Schema động, Snapshot hồ sơ tại thời điểm nộp, kết quả bóc tách OCR/AI) kết hợp tính toàn vẹn quan hệ (sử dụng UUIDv7 đồng nhất, Unique Compound Indexes, Partial Filter Indexes và tham chiếu ID chặt chẽ).
- **Quy mô Hệ thống**: Bao gồm **44 Collections (bảng)** được phân định rõ ràng thành **9 cụm chức năng (Clusters)** độc lập nhưng liên kết hữu cơ.
- **Tính Bất biến & Kiểm toán (Immutability & Auditability)**: Dữ liệu hồ sơ xét tuyển, tiêu chí chấm điểm, kết quả bóc tách AI và lịch sử thay đổi trạng thái đều được lưu vết phiên bản (Versioning) hoặc Snapshot để phục vụ đối soát, phúc tra và bảo vệ tính công bằng học thuật.
- **Phân quyền 3 Lớp (3-Layer Authorization)**: Tích hợp trực tiếp kiểm soát truy cập từ tầng dữ liệu thông qua cấu trúc phân quyền: *Role Permissions* -> *Hierarchical Scope (ALL > FACULTY > MAJOR > PROGRAM > OWN)* -> *Dynamic Delegations*.

---

## 2. Sơ đồ Kiến trúc & Thực thể Tổng quan (Architecture & Core ERD)

> [!TIP]
> **Khám phá Bảng Trực quan Obsidian Canvas:** Bạn có thể mở trực tiếp file **[[Database Canvas.canvas]]** trong Obsidian để trải nghiệm bảng vô cực (Infinite Canvas) tương tác mượt mà: thu phóng (zoom/pan), di chuyển các card bảng theo màu cụm, và theo dõi trực tiếp các mũi tên liên kết giữa 44 bảng.

Để tránh việc hiển thị một biểu đồ quá khổ (hơn 40 bảng làm tràn khung hình), phần này chia làm hai góc nhìn trực quan:
1. **Sơ đồ Luồng Kiến trúc 9 Phân hệ (System Topology & Data Flow)**: Tổng quan mối liên kết dữ liệu giữa 9 cụm.
2. **Sơ đồ Thực thể Hạt nhân Liên Cụm (Core Hubs ERD)**: Các thực thể trung tâm làm cầu nối giữa các phân hệ.

### 2.1. Sơ đồ Luồng Dữ liệu giữa 9 Phân hệ (System Topology)

```mermaid
flowchart TD
    subgraph C1["Cụm 1: Phân quyền & Người dùng"]
        U["users / roles / permissions"]
    end

    subgraph C2["Cụm 2: Tổ chức & Chương trình"]
        P["organizational_units / majors / programs"]
    end

    subgraph C3["Cụm 3: Tiêu chí & Chấm điểm"]
        S["scoring_sets / scoring_criteria / scoring_rules"]
    end

    subgraph C4["Cụm 4: Chuẩn hóa Ngoại ngữ"]
        L["languages / certificates / normalization_rules"]
    end

    subgraph C5["Cụm 5: Thành tích & Minh chứng"]
        A["files / student_achievements"]
    end

    subgraph C6["Cụm 6: AI Intake Pipeline"]
        AI["extraction_jobs / results / confirmations"]
    end

    subgraph C7["Cụm 7: Đợt tuyển & Đơn đăng ký"]
        CY["program_cycles / applications"]
    end

    subgraph C8["Cụm 8: Nhập học & Quá trình"]
        E["program_enrollments / progression_history"]
    end

    subgraph C9["Cụm 9: Kiểm toán Toàn hệ thống"]
        AUD["audit_logs"]
    end

    U -->|Phân quyền & Định danh| P
    U -->|Sở hữu & Tải lên| A
    P -->|Cấu hình bộ tiêu chí| S
    L -->|Cung cấp chuẩn quy đổi| S
    A -->|Hàng đợi xử lý OCR/AI| AI
    AI -->|Xác nhận tạo thành tích| A
    P -->|Tổ chức đợt xét tuyển| CY
    S -->|Barem chấm áp dụng| CY
    A -->|Chọn minh chứng dự tuyển| CY
    CY -->|Công bố trúng tuyển| E
    P -->|Quản lý lớp KSTN| E
    U -.->|Kiểm toán thao tác| AUD
```

---

### 2.2. Sơ đồ Thực thể Hạt nhân Liên Cụm (Core Domain Hubs ERD)

Biểu đồ dưới đây thể hiện 8 bảng hạt nhân trung tâm đóng vai trò "xương sống" liên kết toàn bộ 9 cụm nghiệp vụ của hệ thống:

```mermaid
erDiagram
    users ||--o{ programs : "creates"
    users ||--o{ student_achievements : "owns"
    users ||--o{ extraction_jobs : "submits"
    users ||--o{ applications : "submits"
    
    programs ||--o{ scoring_sets : "has"
    programs ||--o{ program_cycles : "conducts"
    programs ||--o{ program_enrollments : "enrolls"

    scoring_sets ||--o{ program_cycles : "applies_rubric"

    files ||--o{ student_achievements : "attaches"
    files ||--o{ extraction_jobs : "scans"
    extraction_jobs ||--o| student_achievements : "generates"

    program_cycles ||--o{ applications : "receives"
    student_achievements ||--o{ applications : "proves"
    applications ||--o| program_enrollments : "admits"

    users {
        string institutionalCode PK "unique"
        string institutionalEmail "unique"
        string name
        string role
        string status
    }

    programs {
        string _id PK
        string code "unique"
        string majorCode FK
        string facultyCode FK
        string entryCohortCode
        string status
    }

    scoring_sets {
        string _id PK
        string programId FK
        string name
        string publicationScope
        boolean isActive
    }

    files {
        string _id PK
        string originalName
        string storageKey "unique"
        string checksum
    }

    student_achievements {
        string _id PK
        string studentId FK
        string achievementTypeId FK
        string title
        string status
        string sourceFlow
    }

    extraction_jobs {
        string _id PK
        string ownerId FK
        string fileId FK
        string status
    }

    program_cycles {
        string _id PK
        string programId FK
        string academicYear
        string type
        string status
    }

    applications {
        string _id PK
        string studentId FK
        string evaluationCycleId FK
        decimal totalScore
        string result
        string status
    }

    program_enrollments {
        string _id PK
        string studentId FK
        string programId FK
        string status
        datetime admittedAt
    }
```

---

## 3. Phân tích Chi tiết Từng Cụm Bảng (Table Clusters)

---

### CỤM 1: Xác thực, Người dùng & Phân quyền 3 Lớp (Identity & Access Control)

#### 1. Sơ đồ Thực thể Cụm 1 (ERD)

```mermaid
erDiagram
    users ||--o{ auth_sessions : "has"
    users ||--o{ user_role_assignments : "has"
    users ||--o{ delegations : "has"
    users ||--o| student_profiles : "profile"
    users ||--o| staff_profiles : "profile"
    users ||--o| students : "identity"
    roles ||--o{ role_permissions : "grants"
    permissions ||--o{ role_permissions : "defined_in"
    roles ||--o{ user_role_assignments : "assigned"
    user_role_assignments ||--o{ delegations : "scoped_by"

    users {
        string institutionalCode PK "unique"
        string institutionalEmail "unique"
        string name
        string role
        string status
        array facultyCodes
        array majorCodes
        array programIds
    }
    auth_sessions {
        string sessionId PK
        string userId FK
        string refreshTokenHash
        datetime expiresAt
    }
    roles {
        string code PK
        string name
        string scopeType
        boolean isSystem
        string status
    }
    permissions {
        string code PK
        string resource
        string action
        string name
    }
    role_permissions {
        string roleCode PK, FK
        string permissionCode PK, FK
        string scope
        array scopes
    }
    user_role_assignments {
        string userId FK
        string roleCode FK
        string scopeType
        string scopeId
        string status
        datetime validFrom
        datetime validTo
    }
    delegations {
        string roleAssignmentId FK
        string userId FK
        string resourceType
        string resourceId
        array permissions
        string status
    }
    students {
        string accountId PK, FK
        string studentCode "unique"
        string fullName
        string majorId
        string cohort
    }
    student_profiles {
        string _id PK
        string userId FK "unique"
        string studentCode
        string majorId
        string cohort
        string phone
        datetime dateOfBirth
        string placeOfBirth
        string className
        array publishedFields
    }
    staff_profiles {
        string _id PK
        string userId FK "unique"
        string phone
        datetime dateOfBirth
    }
```

#### 2. Mục đích & Nghiệp vụ Cốt lõi
Cụm này chịu trách nhiệm quản lý danh tính người dùng (sinh viên, giảng viên, lãnh đạo khoa/trường, quản trị viên), phiên đăng nhập an toàn, và triển khai **Kiến trúc phân quyền 3 lớp (3-Layer Authorization Architecture)**:
1. **Lớp 1 (Base Permissions)**: Vai trò người dùng có quyền thực hiện thao tác hay không (`role_permissions`).
2. **Lớp 2 (Hierarchical Scope)**: Quyền có hiệu lực trong phạm vi tổ chức nào (`ALL > FACULTY > MAJOR > PROGRAM > OWN`).
3. **Lớp 3 (Delegation Constraint)**: Dành riêng cho `COORDINATOR`, chỉ được thao tác khi có ủy quyền bằng văn bản điện tử trên từng chương trình cụ thể (`delegations`).

#### 3. Chi tiết Các Bảng trong Cụm

| Tên Bảng (Collection)   | Entity TypeScript          | Khóa Chính / Index Đáng Chú Ý                                                | Mô tả & Công dụng                                                                                                                                                                                                                  |
| :---------------------- | :------------------------- | :--------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`                 | `AuthUserEntity`           | `_id` (ObjectId/String), `institutionalCode` (UK), `institutionalEmail` (UK) | Lưu trữ tài khoản người dùng toàn hệ thống. Hỗ trợ gán nhanh mã khoa (`facultyCodes`), mã ngành (`majorCodes`), danh sách chương trình (`programIds`) và vai trò mặc định. Trường `passwordHash` bị ẩn mặc định (`select: false`). |
| `auth_sessions`         | `AuthSessionEntity`        | `sessionId` (UK), `userId` (Index), `expiresAt` (TTL Index)                  | Quản lý phiên đăng nhập với kỹ thuật **Refresh Token Rotation**. Lưu trữ token hash hiện tại và token hash liền trước để xử lý race condition. Tự động xóa phiên hết hạn bằng MongoDB TTL Index (`expireAfterSeconds: 0`).         |
| `roles`                 | `RoleEntity`               | `code` (UK, uppercase)                                                       | Định nghĩa các vai trò trong hệ thống (`SYSTEM_ADMIN`, `FACULTY_ADMIN`, `MAJOR_HEAD`, `COORDINATOR`, `STUDENT`,...). Thuộc tính `isSystem` bảo vệ các vai trò mặc định không bị xóa.                                               |
| `permissions`           | `PermissionEntity`         | `code` (UK, uppercase: `{RESOURCE}_{ACTION}`)                                | Danh mục quyền nguyên tử (ví dụ: `PROGRAM_CREATE`, `CRITERIA_READ`, `APPLICATION_APPROVE`).                                                                                                                                        |
| `role_permissions`      | `RolePermissionEntity`     | Compound Unique: `{ roleCode: 1, permissionCode: 1 }`                        | Ma trận liên kết vai trò và quyền. Lưu trữ phạm vi áp dụng (`scope` và mảng đa phạm vi `scopes`: `ALL`, `FACULTY`, `MAJOR`, `PROGRAM`, `OWN`).                                                                                     |
| `user_role_assignments` | `UserRoleAssignmentEntity` | Compound Index: `{ userId: 1, roleCode: 1, status: 1 }`                      | Cho phép một người dùng có thể đảm nhiệm nhiều vai trò tại các đơn vị tổ chức khác nhau (ví dụ: Trưởng bộ môn SE nhưng đồng thời là Giảng viên chấm thi khoa FIT). Lưu `scopeType` và `scopeId`.                                   |
| `delegations`           | `DelegationEntity`         | Compound Index: `{ userId: 1, resourceType: 1, resourceId: 1, status: 1 }`   | Quản lý việc Ban chủ nhiệm khoa hoặc Trưởng ngành ủy quyền quản lý hồ sơ/tiêu chí của một chương trình KSTN cho `COORDINATOR` trong khoảng thời gian có hiệu lực (`validFrom` -> `validTo`).                                       |
| `students`              | `StudentEntity`            | `accountId` (UK_FK), `studentCode` (UK)                                      | Thực thể sinh viên học vụ cốt lõi, liên kết tài khoản hệ thống với mã số sinh viên (MSSV), ngành học và khóa nhập học (`cohort`, ví dụ: K18).                                                                                      |
| `student_profiles`      | `StudentProfileEntity`     | `_id` (UUIDv7), `userId` (UK)                                                | Hồ sơ sinh viên chi tiết mở rộng: ngày sinh, nơi sinh, lớp sinh hoạt, chuyên ngành hẹp, avatar và cờ cấu hình các trường được phép công khai (`publishedFields`).                                                                  |
| `staff_profiles`        | `StaffProfileEntity`       | `_id` (UUIDv7), `userId` (UK)                                                | Hồ sơ thông tin cá nhân của cán bộ/giảng viên: số điện thoại, ngày sinh, đường dẫn lưu trữ avatar.                                                                                                                                 |

---

### CỤM 2: Cơ cấu Tổ chức, Đào tạo & Chương trình KSTN (Academic Organization & Programs)

#### 1. Sơ đồ Thực thể Cụm 2 (ERD)

```mermaid
erDiagram
    organizational_units ||--o{ majors : "manages"
    organizational_units ||--o{ programs : "faculty_scope"
    majors ||--o{ programs : "major_scope"
    programs ||--o{ program_versions : "versions"
    programs ||--o{ program_classes : "contains"

    organizational_units {
        string code PK
        string name
        boolean isActive
    }
    majors {
        string code PK
        string facultyCode FK
        string name
        boolean isActive
    }
    programs {
        string _id PK
        string code "unique"
        string majorCode FK
        string facultyCode FK
        string entryCohortCode
        int entryYear
        int talentedEngineerYear
        string status
    }
    program_versions {
        string _id PK
        string programId FK
        string versionCode
        string status
    }
    program_classes {
        string _id PK
        string code
        string name
        string programId FK
    }
```

#### 2. Mục đích & Nghiệp vụ Cốt lõi
Quản lý cây phân cấp tổ chức học thuật: **Khoa (Faculty) -> Ngành (Major) -> Chương trình KSTN (Program) -> Lớp KSTN (Program Class)**.
- Một chương trình KSTN được định danh duy nhất bởi cặp **(Ngành, Khóa tuyển sinh)** (ví dụ: Kỹ sư tài năng Kỹ thuật phần mềm Khóa 18 = `SE/K18`). Không thể tồn tại hai chương trình trùng ngành và khóa.
- Quản lý trạng thái vòng đời của chương trình (`DRAFT` -> `ACTIVE` -> `INACTIVE`).

#### 3. Chi tiết Các Bảng trong Cụm

| Tên Bảng (Collection)  | Entity TypeScript      | Khóa Chính / Index Đáng Chú Ý                                                        | Mô tả & Công dụng                                                                                                                                                                                      |
| :--------------------- | :--------------------- | :----------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `organizational_units` | `FacultyEntity`        | `code` (UK, e.g. 'FIT', 'SEEE')                                                      | Đại diện cho các Khoa quản lý đào tạo cấp trường. Được dùng làm ranh giới phạm vi phân quyền `FACULTY` scope.                                                                                          |
| `majors`               | `MajorEntity`          | `code` (UK, e.g. 'SE', 'CS', 'IT'), `facultyCode` (Index)                            | Danh mục Ngành đào tạo trực thuộc một Khoa. Ranh giới cho `MAJOR` scope.                                                                                                                               |
| `programs`             | `ProgramEntity`        | `_id` (UUIDv7), `code` (UK), Compound Unique: `{ majorCode: 1, entryCohortCode: 1 }` | Thực thể hạt nhân của KSTN. Lưu trữ thông tin chương trình: năm vào trường (`entryYear`), chỉ tiêu sinh viên mỗi lớp (`studentsPerClass`), năm học KSTN (`talentedEngineerYear`), trạng thái vận hành. |
| `program_versions`     | `ProgramVersionEntity` | `_id` (UUIDv7), Compound Unique: `{ programId: 1, versionCode: 1 }`                  | Lưu trữ phiên bản cấu hình chương trình. Cho phép sửa đổi lộ trình đào tạo theo từng năm mà không làm đứt gãy lịch sử các khóa trước.                                                                  |
| `program_classes`      | `ProgramClassEntity`   | `_id` (UUIDv7), Compound Unique: `{ programId: 1, code: 1 }`                         | Danh sách lớp sinh viên KSTN chính thức (ví dụ: `KSTN-SE-K18-01`). Sau khi công bố trúng tuyển, sinh viên sẽ được phân bổ vào các lớp này.                                                             |

---

### CỤM 3: Quản lý Tiêu chí & Quy tắc Chấm điểm (Scoring Sets, Criteria & Rules Engine)

#### 1. Sơ đồ Thực thể Cụm 3 (ERD)

```mermaid
erDiagram
    scoring_sets ||--o{ scoring_set_versions : "versions"
    scoring_set_versions ||--o{ scoring_criteria : "defines"
    scoring_criteria ||--o{ scoring_rules : "converts_with"
    scoring_criterion_templates ||--o{ scoring_criteria : "instantiates"

    scoring_sets {
        string _id PK
        string programId FK
        string ownerMajorHeadId FK
        string name
        string publicationScope
        string majorCode FK
        boolean isActive
    }
    scoring_set_versions {
        string _id PK
        string scoringRuleSetId FK
        int versionNumber
        string status
        datetime publishedAt
    }
    scoring_criteria {
        string _id PK
        string scoringRuleSetVersionId FK
        string code
        string criterionTypeCode
        string achievementTypeId FK
        decimal maxScore
        decimal weight
        decimal fallbackScore
        boolean isMandatory
    }
    scoring_rules {
        string _id PK
        string evaluationCriterionId FK
        string ruleType
        string metricCode
        decimal minValue
        decimal maxValue
        string categoryValue
        decimal convertedScore
    }
    scoring_criterion_templates {
        string _id PK
        string code "unique"
        string name
        string category
        string publicationScope
        decimal maxScore
        decimal weight
    }
```

#### 2. Mục đích & Nghiệp vụ Cốt lõi
Đây là **Trái tim Đánh giá (Evaluation Engine)** của KSTN. Cung cấp khả năng cấu hình mềm dẻo các bộ tiêu chí chấm điểm mà không cần viết lại mã nguồn (Code-free configuration).
- **Tính Phiên bản Bất biến (Immutable Snapshot)**: Mỗi bộ tiêu chí (`scoring_sets`) có nhiều phiên bản (`scoring_set_versions`). Khi một phiên bản được `PUBLISHED`, nó bị đóng băng vĩnh viễn nhằm đảm bảo kỳ thi tuyển chọn diễn ra minh bạch, không bị sửa đổi quy tắc giữa chừng.
- **Quy tắc chuyển đổi linh hoạt**: Hỗ trợ quy tắc theo thang điểm GPA, chứng chỉ, bài báo khoa học, giải thưởng quốc tế bằng các hàm chuyển đổi điểm liên tục hoặc rời rạc (`scoring_rules`).

#### 3. Chi tiết Các Bảng trong Cụm

| Tên Bảng (Collection) | Entity TypeScript | Khóa Chính / Index Đáng Chú Ý | Mô tả & Công dụng |
| :--- | :--- | :--- | :--- |
| `scoring_criterion_templates` | `CriterionTemplateEntity` | `_id` (UUIDv7), `code` (UK) | Ngân hàng tiêu chí mẫu cấp Trường/Khoa (ví dụ: "Tiêu chuẩn GPA", "Chứng chỉ Tiếng Anh B2", "NCKH cấp Bộ"). Cho phép tái sử dụng nhanh khi tạo bộ tiêu chí mới. Hỗ trợ `publicationScope` (`SECTOR`, `DEPARTMENT`, `SCHOOL_WIDE`). |
| `scoring_sets` | `ScoringRuleSetEntity` | `_id` (UUIDv7), `programId` (Index), `majorCode` (Index), `deletedAt` (Index) | Bộ tiêu chí KSTN tổng hợp cho một chương trình hoặc một ngành. Chứa thông tin tác giả, phạm vi công khai và cờ xóa mềm (`deletedAt`). |
| `scoring_set_versions` | `ScoringRuleSetVersionEntity` | `_id` (UUIDv7), Compound Unique: `{ scoringRuleSetId: 1, versionNumber: 1 }` | Phiên bản của bộ tiêu chí. Mang các trạng thái: `DRAFT` (đang soạn thảo), `PUBLISHED` (đã ban hành), `ARCHIVED` (đã lưu trữ). Một kỳ tuyển sinh chỉ được liên kết với phiên bản đã `PUBLISHED`. |
| `scoring_criteria` | `EvaluationCriterionEntity` | `_id` (UUIDv7), Compound Unique: `{ scoringRuleSetVersionId: 1, code: 1 }` | Một chiều đánh giá cụ thể trong bộ tiêu chí (ví dụ: "Điểm rèn luyện", "GPA tích lũy", "Giải Olympic"). Lưu trữ điểm tối đa (`maxScore`), trọng số (`weight`), điểm sàn (`fallbackScore`), cờ bắt buộc (`isMandatory`), và các cấu hình chuyên sâu (`gpaConfig`, `creditConfig`). |
| `scoring_rules` | `ScoringRuleEntity` | `_id` (UUIDv7), `evaluationCriterionId` (Index), `metricCode` (Index) | Từng dòng barem quy đổi cụ thể của tiêu chí: Ánh xạ giá trị số (`minValue` <= X <= `maxValue`) hoặc giá trị định danh (`categoryValue`) ra điểm quy đổi chuẩn (`convertedScore`). Sử dụng kiểu dữ liệu `Decimal128` để tránh sai số dấu phẩy động. |

---

### CỤM 4: Chuẩn hóa Ngôn ngữ & Chứng chỉ Ngoại ngữ (Language Normalization Engine)

#### 1. Sơ đồ Thực thể Cụm 4 (ERD)

```mermaid
erDiagram
    languages ||--o{ language_certificates : "classifies"
    language_certificates ||--o{ language_certificate_schemes : "defines_bands"
    language_certificate_schemes ||--o{ language_normalization_rules : "maps_to_framework"

    languages {
        string _id PK
        string code "unique"
        string name
        boolean isActive
    }
    language_certificates {
        string _id PK
        string languageCode FK
        string code "unique"
        string name
        string issuer
    }
    language_certificate_schemes {
        string _id PK
        string certificateCode FK
        string code "unique"
        string name
        string valueType
        decimal minScore
        decimal maxScore
    }
    language_normalization_rules {
        string _id PK
        string schemeCode FK
        string targetFramework
        string status
        json rules
    }
```

#### 2. Mục đích & Nghiệp vụ Cốt lõi
Xử lý bài toán phức tạp trong xét tuyển đại học: **Đa dạng chứng chỉ ngoại ngữ**.
Sinh viên nộp các loại chứng chỉ khác nhau (IELTS, TOEIC 2 kỹ năng, TOEIC 4 kỹ năng, TOEFL iBT, HSK, TOPIK, JLPT...). Hệ thống cần một động cơ tự động quy đổi điểm số của mọi chứng chỉ về một **Khung tham chiếu chuẩn chung** (như Khung 6 bậc Việt Nam VN6 hoặc CEFR Châu Âu) để tính điểm công bằng.

#### 3. Chi tiết Các Bảng trong Cụm

| Tên Bảng (Collection) | Entity TypeScript | Khóa Chính / Index Đáng Chú Ý | Mô tả & Công dụng |
| :--- | :--- | :--- | :--- |
| `languages` | `LanguageEntity` | `_id` (String), `code` (UK: 'EN', 'ZH', 'JA', 'KO', 'FR'...) | Danh mục các ngôn ngữ được chấp nhận trong hệ thống đánh giá KSTN. |
| `language_certificates` | `LanguageCertificateEntity` | `_id` (String), `code` (UK: 'IELTS', 'TOEIC_LR', 'HSK'...), `languageCode` (Index) | Danh mục bài thi / chứng chỉ cụ thể và đơn vị cấp chứng chỉ (`issuer`: IDP, British Council, ETS, Hanban...). |
| `language_certificate_schemes` | `LanguageCertificateSchemeEntity` | `_id` (String), `code` (UK: 'IELTS_OVERALL', 'TOEIC_TOTAL_SCORE'...), `certificateCode` (Index) | Định nghĩa cấu trúc thang điểm của chứng chỉ: dạng số (`NUMBER`), dạng dải điểm (`BAND`), dạng bậc (`LEVEL`) kèm giá trị chặn `minScore`, `maxScore`, `step` và các bậc hợp lệ (`allowedLevels`). |
| `language_normalization_rules` | `LanguageNormalizationRuleEntity` | `_id` (String), `schemeCode` (Index), `ruleSetCode` (Index) | Bảng ma trận quy đổi chi tiết: Chứa danh sách `rules` ánh xạ từng dải điểm/bậc thi cụ thể sang bậc chuẩn (`targetLevel`, ví dụ B1, B2, C1) và xếp hạng số hóa (`rank`: 1..6) có hiệu lực theo thời gian (`effectiveFrom` -> `effectiveTo`). |

---

### CỤM 5: Hồ sơ Minh chứng & Thành tích Sinh viên (Student Achievements & Evidence Management)

#### 1. Sơ đồ Thực thể Cụm 5 (ERD)

```mermaid
erDiagram
    users ||--o{ files : "uploads"
    achievement_types ||--o{ student_achievements : "categorizes"
    users ||--o{ student_achievements : "owns"
    student_achievements ||--o{ achievement_files : "attaches"
    files ||--o{ achievement_files : "provides_content"
    student_achievements ||--o{ achievement_histories : "tracks"
    users ||--o{ achievement_intake_batches : "creates"

    files {
        string _id PK
        string originalName
        string storageProvider
        string storageKey "unique"
        string mimeType
        int sizeBytes
        string checksum
        string uploadedByUserId FK
    }
    achievement_types {
        string _id PK
        string code "unique"
        string name
        string configurationType
        json attributesSchema
        string publicationScope
    }
    student_achievements {
        string _id PK
        string studentId FK
        string achievementTypeId FK
        string title
        datetime issuedDate
        decimal numericValue
        string textValue
        json attributes
        string status
        string sourceFlow
        string aiJobId FK "unique"
    }
    achievement_files {
        string _id PK
        string achievementId FK
        string fileId FK
        string documentType
        int slot
        string verificationStatus
    }
    achievement_histories {
        string _id PK
        string achievementId FK
        string actorId FK
        string action
        string previousStatus
        string newStatus
        datetime timestamp
    }
    achievement_intake_batches {
        string _id PK
        string ownerId FK
        int totalItems
    }
```

#### 2. Mục đích & Nghiệp vụ Cốt lõi
Quản lý kho tài sản minh chứng của sinh viên (Student-owned Portfolio).
- **Quyền sở hữu độc lập**: Thành tích (`student_achievements`) thuộc sở hữu của sinh viên, tồn tại độc lập với bất kỳ đợt nộp hồ sơ nào. Sinh viên có thể dùng một thành tích (ví dụ IELTS 7.5) nộp cho nhiều đợt xét tuyển khác nhau.
- **Quản lý Tệp an toàn**: Tệp minh chứng (`files`) được băm kiểm tra checksum SHA256 chống trùng lặp, lưu trên hạ tầng lưu trữ đối tượng (S3 / MinIO) với đường dẫn bảo mật `storageKey`.
- **Nhật ký thay đổi (Audit History)**: Mọi hành động tạo, nộp, chỉnh sửa, thẩm định thành tích đều được ghi vết tại `achievement_histories`.

#### 3. Chi tiết Các Bảng trong Cụm

| Tên Bảng (Collection) | Entity TypeScript | Khóa Chính / Index Đáng Chú Ý | Mô tả & Công dụng |
| :--- | :--- | :--- | :--- |
| `files` | `FileEntity` | `_id` (UUIDv7), `storageKey` (UK, private), Compound Unique: `{ uploadedByUserId: 1, checksum: 1 }` (với file chưa xóa) | Lưu trữ siêu dữ liệu tệp đính kèm. Ngăn chặn sinh viên tải lên 2 tệp hoàn toàn trùng nhau (dựa vào `checksum`). Hỗ trợ nhà cung cấp lưu trữ linh hoạt (`local` hoặc `minio`). |
| `achievement_types` | `AchievementTypeEntity` | `_id` (UUIDv7), `code` (UK) | Danh mục cấu hình phân loại thành tích (STANDARD, LANGUAGE_CERTIFICATE, PORTFOLIO, COMPETITION). Định nghĩa schema động `attributesSchema` để sinh viên điền thông tin tương ứng từng loại thành tích. |
| `student_achievements` | `StudentAchievementEntity` | `_id` (UUIDv7), Compound Index: `{ studentId: 1, updatedAt: -1 }`, Partial UK: `{ aiJobId: 1 }` | Bản ghi thành tích cụ thể của sinh viên. Chứa tiêu đề, đơn vị cấp, ngày cấp, điểm số/xếp loại, thuộc tính JSON động, trạng thái xét duyệt (`DRAFT`, `SUBMITTED`, `VERIFIED`, `REJECTED`), và nguồn gốc tạo (`MANUAL` hoặc `AI_ASSISTED`). |
| `achievement_files` | `AchievementFileEntity` | `_id` (UUIDv7), Compound Unique: `{ achievementId: 1, fileId: 1 }`, Compound Unique: `{ achievementId: 1, slot: 1 }` | Bảng liên kết N-N giữa Thành tích và Tệp minh chứng. Mỗi thành tích được cấp tối đa 5 vị trí minh chứng (`slot`: 0..4) và trạng thái thẩm định riêng cho từng tệp (`PENDING`, `VERIFIED`, `REJECTED`). |
| `achievement_histories` | `AchievementHistoryEntity` | `_id` (UUIDv7), `achievementId` (Index), `timestamp` (Index) | Lưu vết toàn bộ lịch sử biến động trạng thái của một thành tích: ai thao tác (`actorId`), hành động (`CREATE`, `UPDATE`, `SUBMIT`, `REVIEW`), trạng thái cũ/mới và lý do. |
| `achievement_intake_batches` | `AchievementIntakeBatchEntity` | `_id` (UUIDv7), Compound Index: `{ ownerId: 1, createdAt: -1 }` | Gom nhóm các tệp tải lên đồng thời của một sinh viên trong một phiên bốc tách AI (tối đa 10 tệp/đợt) nhằm theo dõi tiến độ xử lý hàng loạt. |

---

### CỤM 6: Trích xuất Thông tin & Thị giác Máy tính AI (AI Intake & Extraction Pipeline)

#### 1. Sơ đồ Thực thể Cụm 6 (ERD)

```mermaid
erDiagram
    document_definitions ||--o{ definition_catalog_snapshots : "snapshotted_in"
    extraction_jobs ||--|| extraction_results : "produces"
    extraction_jobs ||--|| execution_manifests : "audits_runtime"
    extraction_jobs ||--o{ extraction_confirmations : "confirms"
    extraction_jobs ||--o{ verification_revisions : "revises"
    extraction_jobs ||--o{ classification_decisions : "classifies"

    document_definitions {
        string _id PK
        string definitionId
        int version
        string definitionHash
        string status
        string category
        string achievementTypeCode FK
    }
    definition_catalog_snapshots {
        string _id PK
        string snapshotId "unique"
        string catalogHash
        boolean isCurrentActive
        json definitions
    }
    extraction_jobs {
        string _id PK
        string ownerId FK
        string fileId FK
        string batchId FK
        string status
        string workerId
        datetime leasedUntil
        int attemptCount
    }
    extraction_results {
        string _id PK
        string jobId FK "unique"
        string fileId FK
        decimal overallConfidence
        json fields
        json ocrOutput
    }
    extraction_confirmations {
        string _id PK
        string jobId FK
        string fieldKey
        json confirmedValue
        string status
        string confirmedByUserId FK
    }
    execution_manifests {
        string _id PK
        string jobId FK "unique"
        json input
        json runtime
        json catalog
        json ocr
    }
    verification_revisions {
        string _id PK
        string jobId FK
        int revisionNumber
        json corrections
        string revisedBy FK
    }
    classification_decisions {
        string _id PK
        string jobId FK
        string decisionSource
        string selectedDefinitionId
        string selectedAchievementTypeId FK
    }
```

#### 2. Mục đích & Nghiệp vụ Cốt lõi
Phân hệ tự động hóa việc số hóa và bóc tách thông tin từ văn bằng, chứng chỉ, bảng điểm PDF/Ảnh bằng OCR và LLM/Computer Vision:
- **Xử lý Bất đồng bộ Phân tán (Distributed Async Queue)**: Các tác vụ trích xuất (`extraction_jobs`) chạy theo cơ chế cấp phát lease token (`leasedUntil`), hỗ trợ thử lại khi lỗi (`attemptCount`), phân loại độ ưu tiên (`priority`).
- **Nguyên tắc "Human-in-the-loop"**: AI không tự ý phê duyệt thành tích. AI chỉ đóng vai trò trợ lý đề xuất (`extraction_results`). Sinh viên bắt buộc phải kiểm tra, chỉnh sửa và gửi xác nhận (`extraction_confirmations`) thì dữ liệu mới chính thức chuyển đổi thành `student_achievements`.
- **Khả năng Tái lập & Kiểm định (Reproducibility & Auditability)**: Bảng `execution_manifests` ghi lại chính xác Docker image digest, phiên bản OCR engine, model hash, catalog snapshot để bất kỳ kết quả bóc tách nào cũng có thể kiểm chứng lại.

#### 3. Chi tiết Các Bảng trong Cụm

| Tên Bảng (Collection) | Entity TypeScript | Khóa Chính / Index Đáng Chú Ý | Mô tả & Công dụng |
| :--- | :--- | :--- | :--- |
| `document_definitions` | `DocumentDefinitionEntity` | `_id` (UUIDv7), Compound Unique: `{ definitionId: 1, version: 1 }` | Định nghĩa quy tắc nhận dạng loại văn bản: mẫu regex, từ khóa định danh (`indicatorPatterns`), tọa độ vùng (`region`), danh sách trường cần trích xuất (`fields`), chính sách xác minh (`verificationPolicy`) và chính sách khớp thông tin sinh viên (`identityPolicy`). |
| `definition_catalog_snapshots` | `DefinitionCatalogSnapshotEntity` | `_id` (UUIDv7), `snapshotId` (UK) | Đóng băng một tập hợp các định nghĩa văn bản tại một thời điểm nhất định để cung cấp phiên bản danh mục ổn định cho Worker xử lý, tránh trường hợp cập nhật định nghĩa làm hỏng các job đang chạy. |
| `extraction_jobs` | `ExtractionJobEntity` | `_id` (UUIDv7), Compound Index: `{ status: 1, nextAttemptAt: 1, priority: -1 }`, TTL Index: `expiresAt` | Hàng đợi tác vụ trích xuất. Theo dõi trạng thái worker (`leaseToken`, `heartbeatAt`), thời gian hết hạn xử lý, thông tin lỗi trích xuất (`error`) và liên kết ngược với thành tích đã xác nhận (`confirmedAchievementId`). |
| `extraction_results` | `ExtractionResultEntity` | `_id` (UUIDv7), `jobId` (UK_FK) | Chứa kết quả trích xuất dữ liệu thô: mảng các trường bóc tách được (`fields`), điểm tin cậy tổng thể (`overallConfidence`), các cảnh báo (`warnings`), và cấu trúc OCR thô (`ocrOutput`). |
| `extraction_confirmations` | `ExtractionConfirmationEntity` | `_id` (UUIDv7), Compound Unique: `{ jobId: 1, fieldKey: 1 }` | Lưu trữ quyết định xác nhận của sinh viên đối với từng trường dữ liệu: Giữ nguyên (`ACCEPTED`), Chỉnh sửa lại cho đúng (`EDITED`), hoặc Bỏ qua (`REJECTED`). |
| `execution_manifests` | `ExecutionManifestEntity` | `_id` (UUIDv7), `jobId` (UK_FK) | Bản ghi kiểm toán môi trường thực thi: Mã băm SHA256 file gốc, image digest của worker, phiên bản Python/NestJS, phiên bản OCR engine, model weights hash. |
| `verification_revisions` | `VerificationRevisionEntity` | `_id` (UUIDv7), Compound Unique: `{ jobId: 1, revisionNumber: 1 }` | Lưu lại lịch sử các đợt chỉnh sửa trường dữ liệu trong quá trình sinh viên hoặc cán bộ hậu kiểm rà soát lại thông tin. |
| `classification_decisions` | `ClassificationDecisionEntity` | `_id` (UUIDv7), `jobId` (Index) | Lưu lại quyết định phân loại loại tài liệu: Máy tự động phân loại (`MACHINE`) hay có sự can thiệp chỉ định của con người (`HUMAN`), điểm số matching của từng loại tài liệu ứng viên. |

---

### CỤM 7: Đợt Tuyển chọn, Đơn Đăng ký & Hội đồng Xét tuyển (Program Cycles & Applications)

#### 1. Sơ đồ Thực thể Cụm 7 (ERD)

```mermaid
erDiagram
    program_cycles ||--o{ applications : "receives"
    applications ||--o{ application_achievements : "contains"

    program_cycles {
        string _id PK
        string programId FK
        string academicYear
        string type
        int roundNumber
        string scoringRuleSetVersionId FK
        int quota
        string rosterLockKey "unique"
        string status
        datetime applicationStartAt
        datetime applicationEndAt
    }
    applications {
        string _id PK
        string studentId FK
        string evaluationCycleId FK
        string enrollmentId FK
        string status
        decimal totalScore
        int rank
        string result
        string submissionMethod
        json scoreBreakdown
    }
    application_achievements {
        string _id PK
        string applicationId FK
        string sourceAchievementId FK
        string criterionCode
        json achievementSnapshot
        string reviewStatus
    }
```

#### 2. Mục đích & Nghiệp vụ Cốt lõi
Điều phối toàn bộ quá trình nộp hồ sơ, chấm điểm và xét duyệt sinh viên vào chương trình KSTN:
- **Đợt đánh giá (`program_cycles`)**: Phục vụ nhiều mục đích: Tuyển sinh đầu vào (`ADMISSION`), Đánh giá duy trì học tập (`PROMOTION`), Tuyển bổ sung (`SUPPLEMENTARY_RECRUITMENT`), hoặc Xét hoàn thành chương trình tốt nghiệp (`COMPLETION`).
- **Khóa Danh sách Độc quyền (`rosterLockKey`)**: Cơ chế ngăn chặn việc mở đồng thời hai kỳ đánh giá sàng lọc/duy trì trên cùng một chương trình, đảm bảo tính toàn vẹn trạng thái học viên.
- **Hồ sơ dự tuyển (`applications`)**: Nhận đơn đăng ký trực tuyến (`ONLINE`) hoặc nộp bản cứng tại văn phòng khoa (`PAPER`).
- **Chấm điểm chi tiết (`application_achievements`)**: Ánh xạ từng thành tích sinh viên đã chọn vào tiêu chí tương ứng. Lưu trữ điểm số chi tiết từng tiêu chí (`scoreBreakdown`) phục vụ xếp hạng tự động theo chỉ tiêu (`quota`).

#### 3. Chi tiết Các Bảng trong Cụm

| Tên Bảng (Collection) | Entity TypeScript | Khóa Chính / Index Đáng Chú Ý | Mô tả & Công dụng |
| :--- | :--- | :--- | :--- |
| `program_cycles` | `EvaluationCycleEntity` | `_id` (UUIDv7), Compound Unique: `{ programId: 1, academicYear: 1, type: 1, roundNumber: 1 }`, Partial UK: `rosterLockKey` | Đại diện cho một kỳ tuyển sinh/đánh giá của chương trình KSTN. Lưu trữ năm học (`academicYear`), số vòng tuyển chọn (`roundNumber`), chỉ tiêu (`quota`), điểm sàn (`minimumRequiredScore`), thời gian mở/đóng nhận hồ sơ và thời gian chấm thi. Liên kết chặt với phiên bản bộ tiêu chí `scoringRuleSetVersionId`. |
| `applications` | `ApplicationEntity` | `_id` (UUIDv7), Compound Unique: `{ evaluationCycleId: 1, studentId: 1 }` | Đơn xét tuyển của một sinh viên trong một kỳ cụ thể. Lưu trạng thái hồ sơ (`DRAFT`, `SUBMITTED`, `UNDER_REVIEW`, `SCORED`, `APPROVED`, `PUBLISHED`...), phương thức nộp, tổng điểm tích lũy (`totalScore`), thứ hạng (`rank`), kết quả trúng tuyển (`result`: `ADMITTED`, `WAITLISTED`, `PROMOTED`, `REMOVED`...), và bảng chi tiết điểm từng tiêu chí (`scoreBreakdown`). |
| `application_achievements` | `ApplicationAchievementEntity` | `_id` (UUIDv7), Compound Unique: `{ applicationId: 1, criterionCode: 1, sourceAchievementId: 1 }` | Bảng gán minh chứng vào tiêu chí. Cho phép một đơn xét tuyển dùng các minh chứng thành tích cụ thể để đáp ứng tiêu chí đánh giá. Đóng băng dữ liệu thành tích tại thời điểm nộp (`achievementSnapshot`) và ghi nhận ý kiến đánh giá của giám khảo (`reviewStatus`, `reviewerComment`). |

---

### CỤM 8: Quản lý Tình trạng Nhập học & Quá trình Học tập KSTN (Enrollments & Progression)

#### 1. Sơ đồ Thực thể Cụm 8 (ERD)

```mermaid
erDiagram
    program_enrollments ||--o{ enrollment_progression_history : "progresses"

    program_enrollments {
        string _id PK
        string studentId FK
        string programId FK
        string programVersionId FK
        string classId FK
        string entryCycleId FK
        string status
        datetime admittedAt
    }
    enrollment_progression_history {
        string _id PK
        string enrollmentId FK
        string evaluationCycleId FK
        string decision
        datetime effectiveAt
        string decidedByUserId FK
    }
```

#### 2. Mục đích & Nghiệp vụ Cốt lõi
Quản lý vòng đời sinh viên KSTN sau khi trúng tuyển:
- **Công nhận nhập học chính thức (`program_enrollments`)**: Khi kết quả đợt tuyển sinh được `PUBLISHED`, hệ thống tự động sinh ra bản ghi `program_enrollments` cho các sinh viên trúng tuyển. Đây là cơ sở pháp lý công nhận học viên KSTN chính thức.
- **Sàng lọc học vụ (Academic Progression)**: Theo quy chế KSTN, sinh viên phải trải qua các kỳ đánh giá hàng năm. Sinh viên không đạt chuẩn sẽ bị chuyển trạng thái (`REMOVED`) hoặc bảo lưu (`SUSPENDED`). Bảng `enrollment_progression_history` lưu vết toàn bộ các quyết định thăng cấp, duy trì hoặc buộc thôi học KSTN.

#### 3. Chi tiết Các Bảng trong Cụm

| Tên Bảng (Collection) | Entity TypeScript | Khóa Chính / Index Đáng Chú Ý | Mô tả & Công dụng |
| :--- | :--- | :--- | :--- |
| `program_enrollments` | `ProgramEnrollmentEntity` | `_id` (UUIDv7), Partial Unique: `{ studentId: 1, programId: 1 }` (cho trạng thái `ACTIVE`), Indexes: `{ programId: 1, status: 1 }`, `{ classId: 1, status: 1 }` | Lưu trạng thái nhập học chính thức của sinh viên trong một chương trình KSTN (`ACTIVE`, `SUSPENDED`, `REMOVED`, `COMPLETED`, `WITHDRAWN`). Một sinh viên tại một thời điểm chỉ có tối đa một bản ghi nhập học `ACTIVE` trong cùng một chương trình. Liên kết với lớp KSTN cụ thể (`classId`). |
| `enrollment_progression_history` | `EnrollmentProgressionHistoryEntity` | `_id` (UUIDv7), Compound Unique: `{ enrollmentId: 1, evaluationCycleId: 1, decision: 1 }` | Lịch sử tiến trình học vụ KSTN. Lưu lại quyết định của Hội đồng trong từng kỳ đánh giá (`PROMOTED` - Đủ điều kiện học tiếp, `COMPLETED` - Tốt nghiệp KSTN, `REMOVED` - Sàng lọc khỏi chương trình), thời điểm có hiệu lực và người ký duyệt quyết định (`decidedByUserId`). |

---

### CỤM 9: Nhật ký Kiểm toán Toàn hệ thống (System Auditing & Governance)

#### 1. Sơ đồ Thực thể Cụm 9 (ERD)

```mermaid
erDiagram
    audit_logs {
        string _id PK
        string actorUserId FK
        string actorRole
        string action
        string entityType
        string entityId
        json beforeState
        json afterState
        datetime createdAt
    }
```

#### 2. Mục đích & Nghiệp vụ Cốt lõi
Đảm bảo tính giải trình (Accountability) và tuân thủ các quy định bảo mật thông tin giáo dục đại học.
- Theo dõi mọi biến động dữ liệu quan trọng: thay đổi điểm số, xuất bản bộ tiêu chí, phê duyệt đơn dự tuyển, phân quyền quản trị, xóa tệp...
- Lưu lại trạng thái trước và sau khi biến động (`beforeState`, `afterState`) dưới dạng JSON Snapshot.

#### 3. Chi tiết Bảng trong Cụm

| Tên Bảng (Collection) | Entity TypeScript | Khóa Chính / Index Đáng Chú Ý | Mô tả & Công dụng |
| :--- | :--- | :--- | :--- |
| `audit_logs` | `AuditLogEntity` | `_id` (UUIDv7), Compound Index: `{ entityType: 1, entityId: 1, createdAt: -1 }`, Index: `{ actorUserId: 1, createdAt: -1 }` | Nhật ký kiểm toán tổng thể. Ghi lại định danh người thao tác (`actorUserId`), vai trò lúc thao tác (`actorRole`), hành động (`action`), loại thực thể bị tác động (`entityType`), ID thực thể (`entityId`), dữ liệu snapshot trước/sau thay đổi và lý do thực hiện. |

---

## 4. Bảng Tra cứu Tổng hợp 44 Collections (Data Dictionary Summary)

| STT | Tên Collection | Tên Entity TypeScript | Cụm Phân Hệ | Công Dụng Nghiệp Vụ Chính | Tần Suất Đọc / Ghi |
| :---: | :--- | :--- | :--- | :--- | :---: |
| 1 | `users` | `AuthUserEntity` | Cụm 1: Auth & RBAC | Tài khoản đăng nhập, email trường, vai trò cơ bản | R: Rất cao / W: Thấp |
| 2 | `auth_sessions` | `AuthSessionEntity` | Cụm 1: Auth & RBAC | Phiên đăng nhập, refresh token rotation | R: Rất cao / W: Cao |
| 3 | `roles` | `RoleEntity` | Cụm 1: Auth & RBAC | Danh mục các vai trò người dùng trong hệ thống | R: Cao / W: Rất thấp |
| 4 | `permissions` | `PermissionEntity` | Cụm 1: Auth & RBAC | Danh mục các quyền nguyên tử (Resource_Action) | R: Cao / W: Rất thấp |
| 5 | `role_permissions` | `RolePermissionEntity` | Cụm 1: Auth & RBAC | Ma trận vai trò - quyền kèm phạm vi áp dụng | R: Rất cao / W: Rất thấp |
| 6 | `user_role_assignments` | `UserRoleAssignmentEntity`| Cụm 1: Auth & RBAC | Gán vai trò cho người dùng kèm phạm vi tổ chức | R: Cao / W: Thấp |
| 7 | `delegations` | `DelegationEntity` | Cụm 1: Auth & RBAC | Ủy quyền quản trị chương trình cho Coordinator | R: Trung bình / W: Thấp |
| 8 | `students` | `StudentEntity` | Cụm 1: Auth & RBAC | Định danh học vụ sinh viên (MSSV, khóa, ngành) | R: Cao / W: Thấp |
| 9 | `student_profiles` | `StudentProfileEntity` | Cụm 1: Auth & RBAC | Thông tin cá nhân, hồ sơ mở rộng của sinh viên | R: Cao / W: Trung bình |
| 10 | `staff_profiles` | `StaffProfileEntity` | Cụm 1: Auth & RBAC | Thông tin cá nhân, hồ sơ cán bộ / giảng viên | R: Trung bình / W: Thấp |
| 11 | `organizational_units` | `FacultyEntity` | Cụm 2: Academic & Programs | Danh mục Khoa quản trị chuyên môn | R: Cao / W: Rất thấp |
| 12 | `majors` | `MajorEntity` | Cụm 2: Academic & Programs | Danh mục Ngành đào tạo trực thuộc Khoa | R: Cao / W: Rất thấp |
| 13 | `programs` | `ProgramEntity` | Cụm 2: Academic & Programs | Chương trình KSTN cụ thể theo (Ngành + Khóa) | R: Cao / W: Thấp |
| 14 | `program_versions` | `ProgramVersionEntity` | Cụm 2: Academic & Programs | Phiên bản lộ trình đào tạo của chương trình | R: Trung bình / W: Rất thấp |
| 15 | `program_classes` | `ProgramClassEntity` | Cụm 2: Academic & Programs | Danh mục các lớp KSTN thuộc chương trình | R: Cao / W: Thấp |
| 16 | `scoring_criterion_templates`| `CriterionTemplateEntity` | Cụm 3: Scoring & Criteria | Ngân hàng mẫu tiêu chí chấm điểm dùng chung | R: Trung bình / W: Thấp |
| 17 | `scoring_sets` | `ScoringRuleSetEntity` | Cụm 3: Scoring & Criteria | Bộ tiêu chí đánh giá KSTN theo chương trình | R: Cao / W: Thấp |
| 18 | `scoring_set_versions` | `ScoringRuleSetVersionEntity`| Cụm 3: Scoring & Criteria| Phiên bản bộ tiêu chí (DRAFT, PUBLISHED) | R: Cao / W: Thấp |
| 19 | `scoring_criteria` | `EvaluationCriterionEntity`| Cụm 3: Scoring & Criteria | Từng tiêu chí đánh giá thành phần trong phiên bản | R: Cao / W: Thấp |
| 20 | `scoring_rules` | `ScoringRuleEntity` | Cụm 3: Scoring & Criteria | Barem quy đổi điểm số chi tiết của tiêu chí | R: Cao / W: Thấp |
| 21 | `languages` | `LanguageEntity` | Cụm 4: Language Engine | Danh mục các ngôn ngữ (EN, ZH, JA, KO...) | R: Cao / W: Rất thấp |
| 22 | `language_certificates` | `LanguageCertificateEntity`| Cụm 4: Language Engine | Danh mục các loại chứng chỉ (IELTS, TOEIC...) | R: Cao / W: Rất thấp |
| 23 | `language_certificate_schemes`| `LanguageCertificateSchemeEntity`| Cụm 4: Language Engine| Cấu trúc thang điểm từng chứng chỉ (Overall, Bậc) | R: Cao / W: Rất thấp |
| 24 | `language_normalization_rules`| `LanguageNormalizationRuleEntity`| Cụm 4: Language Engine| Bảng quy đổi chứng chỉ ngoại ngữ về chuẩn CEFR/VN6| R: Cao / W: Thấp |
| 25 | `files` | `FileEntity` | Cụm 5: Achievements & Files| Quản lý tệp tải lên, storageKey, checksum SHA256 | R: Cao / W: Cao |
| 26 | `achievement_types` | `AchievementTypeEntity` | Cụm 5: Achievements & Files| Cấu hình loại thành tích, thuộc tính schema động | R: Cao / W: Thấp |
| 27 | `student_achievements` | `StudentAchievementEntity` | Cụm 5: Achievements & Files| Bản ghi thành tích, giải thưởng của sinh viên | R: Cao / W: Cao |
| 28 | `achievement_files` | `AchievementFileEntity` | Cụm 5: Achievements & Files| Liên kết N-N giữa Thành tích và Tệp minh chứng | R: Cao / W: Cao |
| 29 | `achievement_histories` | `AchievementHistoryEntity` | Cụm 5: Achievements & Files| Lịch sử biến động trạng thái của thành tích | R: Trung bình / W: Cao |
| 30 | `achievement_intake_batches`| `AchievementIntakeBatchEntity`| Cụm 5: Achievements & Files| Đợt tải lên hàng loạt để đưa vào xử lý AI Intake | R: Trung bình / W: Trung bình |
| 31 | `document_definitions` | `DocumentDefinitionEntity` | Cụm 6: AI Intake Pipeline | Định nghĩa cấu trúc tài liệu, mẫu nhận dạng cho AI | R: Cao / W: Thấp |
| 32 | `definition_catalog_snapshots`| `DefinitionCatalogSnapshotEntity`| Cụm 6: AI Intake Pipeline| Snapshot catalog đóng băng cho Worker AI xử lý | R: Cao / W: Thấp |
| 33 | `extraction_jobs` | `ExtractionJobEntity` | Cụm 6: AI Intake Pipeline | Hàng đợi tác vụ trích xuất OCR/AI, lease worker | R: Rất cao / W: Rất cao |
| 34 | `extraction_results` | `ExtractionResultEntity` | Cụm 6: AI Intake Pipeline | Kết quả bóc tách dữ liệu và cấu trúc OCR thô | R: Cao / W: Cao |
| 35 | `extraction_confirmations` | `ExtractionConfirmationEntity`| Cụm 6: AI Intake Pipeline| Ghi nhận sinh viên xác nhận / sửa kết quả AI | R: Trung bình / W: Cao |
| 36 | `execution_manifests` | `ExecutionManifestEntity` | Cụm 6: AI Intake Pipeline | Hồ sơ kiểm toán runtime, image hash, model weights | R: Thấp / W: Cao |
| 37 | `verification_revisions` | `VerificationRevisionEntity`| Cụm 6: AI Intake Pipeline| Lịch sử các phiên chỉnh sửa dữ liệu trích xuất | R: Thấp / W: Trung bình |
| 38 | `classification_decisions`| `ClassificationDecisionEntity`| Cụm 6: AI Intake Pipeline| Nhật ký quyết định phân loại văn bản (Machine/Human)| R: Trung bình / W: Cao |
| 39 | `program_cycles` | `EvaluationCycleEntity` | Cụm 7: Cycles & Application| Đợt tuyển sinh / sàng lọc KSTN, chỉ tiêu, lịch trình| R: Cao / W: Trung bình |
| 40 | `applications` | `ApplicationEntity` | Cụm 7: Cycles & Application| Đơn dự tuyển của sinh viên, điểm tổng, thứ hạng | R: Rất cao / W: Cao |
| 41 | `application_achievements`| `ApplicationAchievementEntity`| Cụm 7: Cycles & Application| Ánh xạ thành tích vào tiêu chí kèm snapshot minh chứng| R: Rất cao / W: Cao |
| 42 | `program_enrollments` | `ProgramEnrollmentEntity` | Cụm 8: Enrollment & Roster | Bản ghi công nhận sinh viên nhập học KSTN chính thức | R: Cao / W: Thấp |
| 43 | `enrollment_progression_history`| `EnrollmentProgressionHistoryEntity`| Cụm 8: Enrollment & Roster| Lịch sử sàng lọc, thăng cấp, thôi học KSTN qua các năm| R: Trung bình / W: Thấp |
| 44 | `audit_logs` | `AuditLogEntity` | Cụm 9: Auditing | Nhật ký kiểm toán toàn bộ thao tác nhạy cảm hệ thống| R: Thấp / W: Rất cao |

---

## 5. Các Kỹ thuật Tối ưu Hóa Cơ sở Dữ liệu & Lưu ý Vận hành

### 5.1. Chiến lược Đánh Index Chuyên sâu
- **Compound Unique Indexes**:
  - `programs`: `{ majorCode: 1, entryCohortCode: 1 }` -> Ngăn chặn tuyệt đối việc tạo trùng chương trình KSTN cho cùng một ngành và khóa.
  - `applications`: `{ evaluationCycleId: 1, studentId: 1 }` -> Một sinh viên chỉ được phép nộp duy nhất một hồ sơ trong một đợt tuyển chọn.
  - `scoring_criteria`: `{ scoringRuleSetVersionId: 1, code: 1 }` -> Mã tiêu chí không được trùng trong cùng một phiên bản bộ tiêu chí.
- **Partial Filter Expressions**:
  - `program_enrollments`: `{ studentId: 1, programId: 1 }` với điều kiện `{ status: 'ACTIVE' }` -> Cho phép sinh viên có nhiều dòng lịch sử tuyển sinh nhưng tại một thời điểm chỉ có duy nhất một trạng thái đang học `ACTIVE`.
  - `program_cycles`: `rosterLockKey` là unique với điều kiện `{ rosterLockKey: { $type: 'string' } }` -> Đảm bảo tại một thời điểm chỉ có đúng 1 chu kỳ sàng lọc/đánh giá chiếm quyền khóa dữ liệu học viên của chương trình.
  - `files`: `{ uploadedByUserId: 1, checksum: 1 }` với `{ deletedAt: null }` -> Chống tải trùng file nhưng vẫn hỗ trợ sinh viên tải lại nếu file cũ đã bị xóa mềm.
- **MongoDB TTL (Time-To-Live) Indexes**:
  - `auth_sessions`: Trường `expiresAt` tự động dọn dẹp các phiên đăng nhập hết hạn khỏi RAM/Disk mà không cần background cronjob.
  - `extraction_jobs`: Trường `expiresAt` tự động xóa các job trích xuất tạm thời sau chu kỳ lưu trữ quy định.

### 5.2. Đảm bảo Tính Toàn vẹn Dữ liệu Không Dùng Foreign Key Ràng buộc Cứng
MongoDB không có cơ chế Foreign Key Cascade như RDBMS truyền thống. Hệ thống KSTN giải quyết bài toán toàn vẹn dữ liệu bằng các tầng kiến trúc:
1. **Application-level Transaction (Mongoose Sessions)**:
   - Thao tác xuất bản kết quả tuyển sinh (`PUBLISH_CYCLE_RESULTS`) sử dụng `ClientSession.withTransaction()`: Cùng lúc cập nhật trạng thái đơn `applications`, sinh mới bản ghi `program_enrollments`, ghi nhận `enrollment_progression_history` và ghi `audit_logs`. Nếu có bất kỳ lỗi nào xảy ra, toàn bộ thao tác được rollback nguyên vẹn.
2. **Immutability by Design (Bất biến qua Snapshot)**:
   - Khi nộp hồ sơ, dữ liệu hồ sơ sinh viên (`studentProfileSnapshot`) và dữ liệu thành tích (`achievementSnapshot`) được sao chép nguyên trạng dạng JSON nhúng vào `applications` và `application_achievements`. Do đó, dù sau này sinh viên có sửa đổi hồ sơ cá nhân thì hồ sơ đã nộp vẫn giữ nguyên giá trị pháp lý tại thời điểm nộp.
3. **Decimal128 cho Điểm số Học thuật**:
   - Tất cả các trường liên quan đến điểm (`maxScore`, `weight`, `fallbackScore`, `totalScore`, `convertedScore`) đều dùng kiểu `Decimal128` của BSON MongoDB nhằm loại bỏ triệt để sai số làm tròn số thực dấu phẩy động (`IEEE 754 float precision loss`), đảm bảo tính công bằng tuyệt đối trong xếp hạng tuyển chọn.

---
*Tài liệu được biên soạn và chuẩn hóa toàn diện dựa trên phân tích trực tiếp mã nguồn schema tại `backend/src` của dự án Talented-Engineer-Management.*
