# 📚 KSTN Documentation Hub

Hệ sinh thái tài liệu kỹ thuật, kiến trúc và quy chuẩn phát triển cho Hệ thống Quản lý Chương trình Kỹ sư Tài năng (KSTN).

---

## 🗺️ Cấu trúc Thư mục Tài liệu (Documentation Structure)

```
docs/
├── README.md                      # [Bạn đang ở đây] Bản đồ tổng quan toàn bộ tài liệu
├── CONTEXT.md                     # Từ điển thuật ngữ chuẩn (Single-context domain glossary)
├── PLAN.md                        # Bản kế hoạch tổng thể: Đợt tuyển sinh & Hồ sơ ứng tuyển
│
├── architecture/                  # Kiến trúc hệ thống, phân quyền & mô hình kỹ thuật
│   ├── current-architecture.md        # Tổng quan kiến trúc hiện tại
│   ├── implementation-gap-analysis.md # Phân tích độ chênh giữa thiết kế và triển khai
│   └── rbac-flexible-permissions.md   # Hướng dẫn chi tiết kiểm soát truy cập 3 lớp (RBAC/ABAC)
│
├── database/                      # Cơ sở dữ liệu, phân tích entity & trực quan hóa
│   ├── database-analysis.md           # Tài liệu chi tiết các collection, schema & quan hệ
│   └── database-canvas.canvas         # Obsidian canvas trực quan hóa toàn bộ CSDL
│
├── diagrams/                      # Sơ đồ luồng tương tác dạng HTML & Sequence
│   ├── copy-criteria-flow.html            # Trực quan hóa luồng sao chép bộ tiêu chí
│   ├── copy-criteria-flow.*.json          # Dữ liệu kịch bản & kiểm tra trực quan
│   ├── talented-engineer-architecture.html# Sơ đồ runtime kiến trúc KSTN
│   └── talented-engineer-architecture.*   # Dữ liệu cấu hình trực quan
│
├── reports/                       # Báo cáo kiểm toán, đánh giá bảo mật & luồng nghiệp vụ
│   └── security-audit-2026-08-29-vi.md    # Báo cáo đánh giá an toàn thông tin
│
├── handoffs/                      # Biên bản bàn giao phiên làm việc & tính năng
│   └── handoff-student-profile-review-20260908.md # Handoff màn hình duyệt hồ sơ
│
├── guides/                        # Quy chuẩn phát triển, quy tắc Agent & quy trình làm việc
│   ├── clean-code-frontend.md         # Bộ quy tắc viết code sạch cho Next.js (App Router, Clean Code)
│   ├── agent-verification-rules.md    # Quy tắc kiểm tra build/typecheck & data loading
│   ├── project-rules.md               # Quy chuẩn cốt lõi Superpowers (TDD, commit atomic)
│   └── superpower-style.md            # Tiêu chuẩn phong cách giao tiếp & viết kế hoạch
│
├── adr/                           # Architecture Decision Records (Quyết định kiến trúc)
│   ├── 0001-rabbitmq-extraction-with-polling-fallback.md
│   └── 0002-standardize-criteria-and-program-cycles-naming.md
│
├── for_agents/                    # Đặc tả quy chuẩn cho AI Agent & KSTN core spec
│   ├── kstn-spec/                     # Bộ đặc tả hệ thống KSTN chi tiết (01 -> 08)
│   ├── KSTN_Agent_Spec_EN.md          # Tóm tắt vai trò và luồng nghiệp vụ chính
│   ├── KSTN_Criteria_Scoring_Agent_EN.md # Đặc tả chấm điểm và barem tiêu chí
│   ├── KSTN_Database_Setup_Guide_For_Agents.md # Hướng dẫn thiết lập CSDL cho Agent
│   ├── be-scoring-criteria-scope-guide.md # Hướng dẫn phạm vi tiêu chí (Scope)
│   ├── criteria-deletion-and-archive-backend-guide.md
│   ├── criteria-deletion-and-archive-ui-guide.md
│   ├── authentication-current-state.md
│   ├── error-handling-current-state.md
│   ├── security-audit-2026-08-29.md
│   └── README.md
│
├── agents/                        # Cấu hình môi trường agent (Domain, Tracker, Labels)
│   ├── domain.md                      # Quy định bố cục ngữ cảnh chung
│   ├── issue-tracker.md               # Tích hợp theo dõi issue
│   └── triage-labels.md               # Bảng phân loại nhãn triage
│
├── reference/                     # Tài liệu kỹ thuật nền tảng tham chiếu
│   ├── 03-authentication.md           # Cơ chế xác thực JWT & Cookie
│   ├── 04-permission.md               # Danh mục Role, Permission & Resource
│   ├── rate-limiting.md               # Chính sách giới hạn tần suất request
│   └── README.md
│
└── superpowers/                   # Lịch sử các bản kế hoạch (plans) và đặc tả (specs)
    ├── plans/                         # Kế hoạch triển khai từng đợt
    └── specs/                         # Bản thiết kế chi tiết từng tính năng
```

---

## 📌 Hướng dẫn Tra cứu Nhanh (Quick Navigation)

| Nhu cầu tìm kiếm | Thư mục / File chính | Mô tả |
|---|---|---|
| **Thuật ngữ & Khái niệm cốt lõi** | [`CONTEXT.md`](CONTEXT.md) | Định nghĩa chuẩn xác các thực thể (`ProgramCohort`, `ProgramCycle`, `ScoringSet`...) |
| **Kế hoạch tuyển sinh & hồ sơ** | [`PLAN.md`](PLAN.md) | Thiết kế tổng thể đợt tuyển sinh, biểu mẫu Phụ lục 1, nộp và chấm điểm |
| **Kiểm soát truy cập & Phân quyền** | [`architecture/rbac-flexible-permissions.md`](architecture/rbac-flexible-permissions.md) | Mô hình 3 lớp: Auth -> RBAC (`@Roles`) -> Data Scoping (ABAC) |
| **Cơ sở dữ liệu & Bảng biểu** | [`database/database-analysis.md`](database/database-analysis.md) | Chi tiết các collection, khóa chính UUIDv7, chỉ mục và ràng buộc dữ liệu |
| **Sơ đồ trực quan CSDL** | [`database/database-canvas.canvas`](database/database-canvas.canvas) | Mở bằng Obsidian để xem canvas đồ họa toàn bộ bảng CSDL |
| **Sơ đồ luồng HTML tương tác** | [`diagrams/`](diagrams/) | Mở các file `.html` trực tiếp trên trình duyệt để xem diễn giải động |
| **Quy chuẩn lập trình & xác minh** | [`guides/`](guides/) | Quy chuẩn TDD, các lệnh verify trước khi xong việc (`tsc`, `build`) |
| **Quyết định kiến trúc (ADR)** | [`adr/`](adr/) | Ghi nhận quyết định kỹ thuật nền tảng: RabbitMQ và Pure Naming |
| **Đặc tả nghiệp vụ chi tiết** | [`for_agents/kstn-spec/`](for_agents/kstn-spec/) | 8 tài liệu đặc tả nền tảng, chấm điểm, xếp hạng và luồng tuyển sinh |
| **Bàn giao phiên làm việc** | [`handoffs/`](handoffs/) | Ghi chép trạng thái chuyển giao ca giữa các phiên phát triển |
| **Báo cáo an toàn bảo mật** | [`reports/`](reports/) | Báo cáo rà soát lỗ hổng, quyền hạn và kiểm toán |

---

## ⚖️ Quy tắc Ưu tiên (Precedence Rules)

1. **Yêu cầu kinh doanh đã xác nhận** (`docs/PLAN.md`, `docs/CONTEXT.md`) luôn có độ ưu tiên cao nhất khi giải quyết xung đột với tài liệu cũ.
2. Khi phát triển tính năng mới, phải tuân thủ chuẩn danh pháp thống nhất trong [`docs/adr/0002-standardize-criteria-and-program-cycles-naming.md`](adr/0002-standardize-criteria-and-program-cycles-naming.md) và [`docs/CONTEXT.md`](CONTEXT.md).
3. Tuyệt đối không tạo lại các file handoff hay rules ở thư mục gốc của repository. Hãy đặt đúng vào `docs/handoffs/` và `docs/guides/`.
