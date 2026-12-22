export type AssistantProviderKind =
  'openrouter' | 'gemini' | 'groq' | 'openai-compatible' | 'ollama';

export type AssistantProviderRole = 'general' | 'fast' | 'smart';

export type AssistantRoutingStrategy = 'priority_fallback' | 'smart_routing';

export interface AssistantProviderConfig {
  apiKey?: string;
  apiKeyConfigured?: boolean;
  apiKeyMask?: string;
  baseUrl: string;
  enabled: boolean;
  id: string;
  label: string;
  model: string;
  priority: number;
  provider: AssistantProviderKind;
  role: AssistantProviderRole;
  supportsTools?: boolean;
}

export interface AssistantOrchestrationConfig {
  allowEnvFallback: boolean;
  enableHybridPreGrounding: boolean;
  maxToolIterations: number;
  routingStrategy: AssistantRoutingStrategy;
  strictGrounding: boolean;
}

export const DEFAULT_ASSISTANT_ORCHESTRATION: AssistantOrchestrationConfig = {
  allowEnvFallback: true,
  enableHybridPreGrounding: true,
  maxToolIterations: 4,
  routingStrategy: 'priority_fallback',
  strictGrounding: true,
};

export interface AssistantKnowledgeDocument {
  audience: 'STUDENT' | 'STAFF' | 'BOTH';
  category: string;
  content: string;
  id: string;
  isActive: boolean;
  title: string;
  updatedAt: string;
}

export interface AssistantConfigData {
  assistantName: string;
  enabled: boolean;
  knowledgeDocuments: AssistantKnowledgeDocument[];
  modelOverride?: string;
  orchestration?: AssistantOrchestrationConfig;
  providers?: AssistantProviderConfig[];
  systemInstructions: string;
  temperature: number;
  welcomeGreeting: string;
}

export const DEFAULT_ASSISTANT_CONFIG: AssistantConfigData = {
  assistantName: 'Trợ lý ảo KSTN IUH',
  enabled: true,
  knowledgeDocuments: [
    {
      audience: 'STUDENT',
      category: 'Tuyển sinh & Hồ sơ',
      content: [
        '### Đăng ký tài khoản & Nộp hồ sơ xét tuyển KSTN',
        '- Sinh viên đăng ký tại **Đăng ký sinh viên** bằng MSSV và Họ tên để nhận email IUH chuẩn kèm mã OTP kích hoạt.',
        '- Vào mục **Đợt xét tuyển**: hệ thống tự lọc đợt đang mở khớp Ngành & Khóa của bạn (hoặc chương trình đang học với đợt chuyển tiếp/hoàn thành).',
        '- Nhấn **Nộp hồ sơ**, gắn thành tích từ Kho thành tích cá nhân hoặc khai báo mới theo từng tiêu chí, có thể bấm **Lưu nháp** nhiều lần trước khi bấm **Nộp hồ sơ** chính thức.',
        '- Khi hồ sơ báo **Yêu cầu bổ sung**, vào **Hồ sơ xét tuyển → Chỉnh sửa hồ sơ**, đọc nhận xét giảng viên ở từng tiêu chí, tải lại minh chứng rõ nét rồi bấm **Nộp lại hồ sơ** trước hạn chót.',
      ].join('\n'),
      id: 'doc-quy-trinh-nop-ho-so',
      isActive: true,
      title: 'Quy trình đăng ký, nộp & bổ sung hồ sơ sinh viên KSTN',
      updatedAt: '2026-11-20T00:00:00.000Z',
    },
    {
      audience: 'STUDENT',
      category: 'Thành tích & Minh chứng',
      content: [
        '### Kho thành tích cá nhân & Quy định tệp minh chứng',
        '- Mỗi sinh viên lưu tối đa **20 mục** trong **Kho thành tích cá nhân** (mục **Thành tích cá nhân → Khai báo thành tích**).',
        '- Xóa mục trong kho để dọn chỗ **không làm mất** minh chứng đã nộp trong các hồ sơ trước đó.',
        '- Định dạng tệp cho phép mặc định: **PDF, PNG, JPG, JPEG**, dung lượng tối đa **10 MB/tệp**. Phải dùng tệp đúng định dạng gốc, không tự đổi đuôi tệp từ Word/Excel.',
      ].join('\n'),
      id: 'doc-kho-thanh-tich-minh-chung',
      isActive: true,
      title: 'Kho thành tích cá nhân (tối đa 20 mục) & Quy định tệp minh chứng',
      updatedAt: '2026-11-20T00:00:00.000Z',
    },
    {
      audience: 'STUDENT',
      category: 'Lớp học & Liên hệ',
      content: [
        '### Xem lớp KSTN & Nhắn tin với Giảng viên điều phối',
        '- Sau khi trúng tuyển và Điều phối viên bấm **Công bố danh sách lớp**, sinh viên vào mục **Lớp của tôi** để xem tên chương trình, mã lớp và **Danh sách thành viên** cùng lớp.',
        '- Sinh viên đang theo học chương trình KSTN mở biểu tượng **Tin nhắn / Liên hệ** trên thanh tiện ích bên phải để nhắn tin 1–1 thời gian thực với Điều phối viên phụ trách chương trình.',
      ].join('\n'),
      id: 'doc-lop-hoc-va-lien-he-sv',
      isActive: true,
      title: 'Xem lớp KSTN của tôi & Nhắn tin Điều phối viên',
      updatedAt: '2026-11-20T00:00:00.000Z',
    },
    {
      audience: 'STAFF',
      category: 'Xét duyệt hồ sơ',
      content: [
        '### Quy trình thẩm định & chấm điểm hồ sơ (KHÔNG tạo đợt mới)',
        '1. Vào menu **CHƯƠNG TRÌNH → Đợt xét duyệt**, nhấn trực tiếp vào **tên đợt đang diễn ra** (không bấm nút Tạo đợt xét tuyển).',
        '2. Mở **Danh sách hồ sơ sinh viên**, lọc theo trạng thái Chờ duyệt, Yêu cầu bổ sung hoặc nhãn **Nộp lại**, rồi bấm **Duyệt hồ sơ**.',
        '3. Đối chiếu tệp minh chứng từng tiêu chí: xác nhận **Đạt** kèm điểm, hoặc chọn **Yêu cầu bổ sung** kèm nhận xét cụ thể.',
        '4. Có thể xác nhận **Đã nhận hồ sơ giấy** (nếu đợt áp dụng) và **Hoàn tác quyết định** kèm lý do trước khi khóa sổ phê duyệt cuối.',
      ].join('\n'),
      id: 'doc-quy-trinh-cham-duyet',
      isActive: true,
      title: 'Quy trình thẩm định, chấm điểm và yêu cầu bổ sung hồ sơ',
      updatedAt: '2026-11-20T00:00:00.000Z',
    },
    {
      audience: 'STAFF',
      category: 'Đợt xét duyệt & Phê duyệt',
      content: [
        '### Tạo đợt xét duyệt, Vận hành & Trình phê duyệt 4 bước',
        '- 4 loại đợt: **Tuyển đầu vào**, **Xét chuyển tiếp**, **Xét hoàn thành/Tốt nghiệp** và **Tuyển bổ sung**.',
        '- Vào **CHƯƠNG TRÌNH → Đợt xét duyệt → Tạo đợt xét tuyển** (Bản nháp) → chuyển **Đang diễn ra** → có thể bật **Tạm dừng nhận hồ sơ** giữa chừng mà vẫn chấm tiếp hồ sơ đã nộp → **Đã kết thúc**.',
        '- Quy trình phê duyệt trúng tuyển 4 bước: (1) Điều phối viên lập dự thảo danh sách đề xuất → (2) Gửi **Phòng Đào tạo** kiểm tra → (3) Trình **Ban Giám hiệu** phê duyệt & ghi nhận quyết định → (4) **Công bố kết quả trúng tuyển**.',
      ].join('\n'),
      id: 'doc-van-hanh-dot-phe-duyet',
      isActive: true,
      title: 'Vận hành vòng đời Đợt xét duyệt & Phê duyệt trúng tuyển 4 bước',
      updatedAt: '2026-11-20T00:00:00.000Z',
    },
    {
      audience: 'STAFF',
      category: 'Chương trình & Lớp học',
      content: [
        '### Quản lý Chương trình KSTN, Xếp lớp & Công bố lớp',
        '- Vào **CHƯƠNG TRÌNH → Danh sách chương trình** để tạo chương trình KSTN (gắn Khoa, Ngành, Khóa tuyển sinh, chỉ tiêu) hoặc mở chi tiết chương trình.',
        '- Tạo các lớp KSTN kèm sĩ số, xếp sinh viên đã trúng tuyển vào lớp, chuyển lớp giữa các lớp trong chương trình khi cần và bấm **Công bố danh sách lớp** để sinh viên thấy lớp ở mục **Lớp của tôi**.',
      ].join('\n'),
      id: 'doc-chuong-trinh-xep-lop',
      isActive: true,
      title: 'Quản lý Chương trình đào tạo, Xếp lớp và Công bố lớp KSTN',
      updatedAt: '2026-11-20T00:00:00.000Z',
    },
    {
      audience: 'STAFF',
      category: 'Tiêu chí & Thư viện mẫu',
      content: [
        '### Bộ tiêu chí đánh giá (3 cách tính điểm) & Thư viện mẫu',
        '- Vào **CHƯƠNG TRÌNH → Tiêu chí đánh giá**: hỗ trợ 3 công thức tính điểm tự động gồm **Theo bậc/ngưỡng điểm**, **Tuyến tính** (có trần tối đa) và **Ma trận kết hợp** (hàng × cột như Cấp giải × Hạng giải).',
        '- Mỗi đợt khóa riêng phiên bản bộ tiêu chí đã gắn nên cập nhật cho khóa sau không ảnh hưởng điểm đợt cũ. Hỗ trợ lưu trữ, khôi phục và chia sẻ bộ tiêu chí qua email.',
        '- Vào **CHƯƠNG TRÌNH → Thư viện mẫu** để tạo và tái sử dụng Mẫu đơn đăng ký, Mẫu kế hoạch học tập và Mẫu tiêu chí chuẩn.',
      ].join('\n'),
      id: 'doc-tieu-chi-thu-vien-mau',
      isActive: true,
      title: 'Tiêu chí đánh giá (3 phương pháp chấm) & Thư viện mẫu',
      updatedAt: '2026-11-20T00:00:00.000Z',
    },
    {
      audience: 'STAFF',
      category: 'Quản trị & Cấu hình',
      content: [
        '### Cơ cấu tổ chức, Phân quyền, Cấu hình hệ thống, SEO & Trợ lý ảo',
        '- **CƠ CẤU TỔ CHỨC:** Quản lý khoa, Quản lý ngành và phân công điều phối viên/cán bộ chấm duyệt.',
        '- **QUẢN TRỊ HỆ THỐNG:** Quản lý Tài khoản (lọc, tạo/sửa, khóa, gán phạm vi Khoa/Ngành/Chương trình) và **Cấu hình vai trò** (ma trận phân quyền).',
        '- **CẤU HÌNH HỆ THỐNG → Thông tin hệ thống** gồm 4 tab: (1) Đơn vị & Nhận diện, (2) Quy định & Vận hành (dung lượng/đuôi tệp, biểu ngữ, bảo trì), (3) Máy chủ Email SMTP (kèm gửi thử), (4) Tài liệu hướng dẫn Markdown cho SV & Cán bộ.',
        '- **Quản lý SEO:** Meta tags, ảnh Open Graph, Robots, Sitemap, Analytics. **Cấu hình trợ lý ảo:** tên, lời chào, chỉ đạo hành vi và Kho tài liệu tri thức động.',
      ].join('\n'),
      id: 'doc-quan-tri-cau-hinh-he-thong',
      isActive: true,
      title: 'Quản trị hệ thống, 4 tab Thông tin hệ thống, SEO & Trợ lý ảo',
      updatedAt: '2026-11-20T00:00:00.000Z',
    },
    {
      audience: 'BOTH',
      category: 'Tiện ích & Giao diện',
      content: [
        '### Thanh tiện ích cá nhân, Thông báo, Trang cá nhân & Giao diện',
        '- Thanh tiện ích bên phải (Companion Panel) gồm 4 công cụ riêng cho từng tài khoản: **Lịch** (gộp tự động mốc đợt tuyển và sự kiện cá nhân), **Ghi chú**, **Nhiệm vụ** và **Tin nhắn / Liên hệ** 1–1 thời gian thực.',
        '- Biểu tượng **Chuông Thông báo** góc trên phải giúp nhảy thẳng đến hồ sơ/đợt cần xử lý; bấm ảnh đại diện góc trên phải → **Trang cá nhân** để đổi ảnh đại diện và đổi mật khẩu.',
        '- Đổi nhanh Sáng/Tối ở góc trên phải hoặc vào **Tùy chỉnh giao diện** để chỉnh màu sắc, phông chữ, cỡ chữ.',
      ].join('\n'),
      id: 'doc-tien-ich-ca-nhan-giao-dien',
      isActive: true,
      title: 'Tiện ích cá nhân (Lịch, Ghi chú, Nhiệm vụ, Chat), Thông báo & Giao diện',
      updatedAt: '2026-11-20T00:00:00.000Z',
    },
    {
      audience: 'BOTH',
      category: 'Quy định & Chính sách',
      content: [
        '### Chính sách KSTN & Quy tắc an toàn của Trợ lý ảo',
        '- Sinh viên KSTN được hưởng chính sách ưu đãi, học bổng khuyến khích tài năng, phòng lab nghiên cứu chuyên biệt và cần duy trì kết quả học tập GPA/rèn luyện qua các đợt xét chuyển tiếp.',
        '- Trợ lý ảo hoạt động theo chế độ **chỉ đọc và hướng dẫn thao tác** (kèm Chỉ đường trực tiếp trên giao diện và Hỏi bước này ngay trong khung chỉ đường), khóa chặt phạm vi Khoa/Ngành/Chương trình và không tự ý sửa điểm, duyệt hồ sơ hay can thiệp phân quyền.',
      ].join('\n'),
      id: 'doc-chinh-sach-hoc-bong-kstn',
      isActive: true,
      title: 'Chính sách học bổng KSTN & Quy tắc bảo mật Trợ lý ảo',
      updatedAt: '2026-11-20T00:00:00.000Z',
    },
  ],
  modelOverride: '',
  orchestration: DEFAULT_ASSISTANT_ORCHESTRATION,
  providers: [],
  systemInstructions:
    'LUÔN trả lời 100% bằng tiếng Việt tự nhiên, súc tích và đi thẳng vào trọng tâm, kể cả khi người dùng hỏi bằng tiếng Anh hoặc từ mượn (như role, deadline, GPA, IELTS). Khi hỏi về vai trò/role, số liệu thực tế, hồ sơ hay tiêu chí, BẮT BUỘC tra cứu công cụ và nêu chính xác tên vai trò/số liệu từ cơ sở dữ liệu; chủ động phân tích ngắn gọn điều kiện đạt/chưa đạt và gợi ý bước thao tác tiếp theo đúng theo vai trò người hỏi, không tự bịa nút bấm hay dữ liệu ngoài hệ thống.',
  temperature: 0.15,
  welcomeGreeting:
    'Xin chào! Tôi là Trợ lý ảo của Hệ thống Quản lý Kỹ sư Tài năng IUH. Tôi có thể hỗ trợ gì cho bạn hôm nay?',
};
