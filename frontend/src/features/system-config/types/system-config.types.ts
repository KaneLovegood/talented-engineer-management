import { DEFAULT_APPEARANCE_THEME } from '../lib/appearance-theme';
import type { AppearanceTheme } from './appearance-theme.types';

export type AssistantProviderKind =
  'openrouter' | 'gemini' | 'groq' | 'openai-compatible' | 'ollama';

export type AssistantProviderRole = 'general' | 'fast' | 'smart';

export type AssistantRoutingStrategy = 'priority_fallback' | 'smart_routing';

export interface AssistantProviderConfig {
  /** Write-only when saving a new key or '__CLEAR__'. Never returned by API in plaintext. */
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

export interface AssistantConfig {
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

export interface SystemConfig {
  id?: string;
  // System Info & Academic Institution
  systemName: string;
  shortName: string;
  institutionName?: string;
  facultyName?: string;
  description?: string;
  faviconUrl: string;
  faviconStorageKey?: string;
  logoUrl: string;
  logoStorageKey?: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  copyrightText: string;

  // Admission Portal & Social Sharing
  admissionZaloGroupUrl?: string;
  admissionFanpageUrl?: string;
  admissionHandbookUrl?: string;
  metaTitle: string;
  metaDescription: string;
  metaKeywords: string;
  canonicalUrl: string;
  ogTitle: string;
  ogDescription: string;
  ogImageUrl: string;
  ogImageStorageKey?: string;
  robotsIndexing: boolean;

  // Evidence & Operational Rules
  maxEvidenceFileSizeMb?: number;
  allowedEvidenceExtensions?: string;
  announcementBanner?: string;
  announcementEnabled?: boolean;
  maintenanceMode?: boolean;

  // Sitemap Config (Optional/Legacy)
  sitemapEnabled: boolean;
  sitemapChangeFreq: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
  sitemapPriority: number;
  sitemapCustomUrls: string;
  googleAnalyticsId?: string;

  // User Guides (Markdown)
  studentGuide: string;
  staffGuide: string;
  appearance: AppearanceTheme;

  // Virtual Assistant Config & Dynamic Knowledge Documents
  assistantConfig?: AssistantConfig;

  // SMTP Email Server Config
  smtpHost?: string;
  smtpPort?: number;
  smtpSecure?: boolean;
  smtpUser?: string;
  smtpPasswordConfigured?: boolean;
  smtpFromEmail?: string;
  smtpFromName?: string;

  updatedAt?: string;
}

export type UpdateSystemConfigInput = Partial<SystemConfig> & {
  /** Write-only credential. The API never returns this value. */
  smtpPassword?: string;
};

export const DEFAULT_SYSTEM_CONFIG: SystemConfig = {
  systemName: 'Hệ thống Quản lý Kỹ sư Tài năng - KSTN IUH',
  shortName: 'KSTN - IUH',
  institutionName: 'Trường Đại học Công nghiệp TP. Hồ Chí Minh (IUH)',
  facultyName: 'Khoa Công nghệ Thông tin - Bộ phận KSTN',
  faviconUrl: '/favicon.ico',
  logoUrl: '/login/logo.webp',
  contactEmail: 'kstn@fit.iuh.edu.vn',
  contactPhone: '028 38940 390',
  address: '12 Nguyễn Văn Bảo, Phường 4, Quận Gò Vấp, TP. Hồ Chí Minh',
  copyrightText: '© 2026 Khoa Công nghệ Thông tin - Trường Đại học Công nghiệp TP.HCM (IUH)',

  admissionZaloGroupUrl: 'https://zalo.me/g/kstniuh',
  admissionFanpageUrl: 'https://www.facebook.com/sviuh?locale=vi_VN',
  admissionHandbookUrl: '',
  metaTitle: 'KSTN - Chương trình Kỹ sư Tài năng | Đại học Công nghiệp TP.HCM',
  metaDescription:
    'Cổng thông tin tuyển sinh và quản lý chương trình đào tạo Kỹ sư Tài năng (KSTN) - Khoa Công nghệ Thông tin, Đại học Công nghiệp TP.HCM.',
  metaKeywords:
    'KSTN, Kỹ sư tài năng, IUH, Công nghệ thông tin, FIT-IUH, Tuyển sinh KSTN, Đại học Công nghiệp',
  canonicalUrl: 'https://kstn.fit.iuh.edu.vn',
  ogTitle: 'KSTN - Chương trình Kỹ sư Tài năng IUH',
  ogDescription:
    'Cổng tiếp nhận hồ sơ xét tuyển Chương trình Đào tạo Kỹ sư Tài năng - Khoa CNTT, Đại học Công nghiệp TP.HCM.',
  ogImageUrl: '/login/logo.webp',
  robotsIndexing: true,

  maxEvidenceFileSizeMb: 10,
  allowedEvidenceExtensions: 'pdf,png,jpg,jpeg',
  announcementBanner: '',
  announcementEnabled: false,
  maintenanceMode: false,

  sitemapEnabled: true,
  sitemapChangeFreq: 'weekly',
  sitemapPriority: 0.8,
  sitemapCustomUrls: '',
  googleAnalyticsId: '',

  studentGuide: `# HƯỚNG DẪN DÀNH CHO SINH VIÊN KSTN

Chào mừng bạn đến với Cổng thông tin Kỹ sư Tài năng (KSTN) - Trường Đại học Công nghiệp TP.HCM!

## 1. Xem và đăng ký đợt xét tuyển
- Truy cập menu **"Đợt xét tuyển"** để xem các đợt tuyển sinh KSTN đang mở.
- Nhấn **"Nộp hồ sơ"** để bắt đầu quy trình đăng ký tham gia chương trình.

## 2. Nộp hồ sơ và minh chứng
- Điền đầy đủ thông tin cá nhân và điểm học tập (GPA, Điểm rèn luyện).
- Tải lên minh chứng cho từng tiêu chí xét tuyển (chứng chỉ ngoại ngữ, giải thưởng học thuật, hoạt động nghiên cứu khoa học).
- Hệ thống hỗ trợ định dạng PDF, JPG, PNG với kích thước tối đa 10MB/tệp.

## 3. Theo dõi và bổ sung hồ sơ
- Kiểm tra trạng thái hồ sơ tại menu **"Hồ sơ xét tuyển"**.
- Nếu nhận thông báo **"Yêu cầu bổ sung minh chứng"**, hãy cập nhật minh chứng theo phản hồi của cán bộ xét duyệt trước hạn chót.

## 4. Quản lý thành tích cá nhân
- Vào menu **"Quản lý thành tích cá nhân"** để chủ động khai báo các chứng chỉ, giải thưởng đạt được trong suốt quá trình học tập.

## 5. Xem lớp KSTN
- Sau khi có kết quả trúng tuyển chính thức, bạn có thể xem danh sách lớp và thành viên tại menu **"Lớp của tôi"**.`,

  staffGuide: `# HƯỚNG DẪN DÀNH CHO CÁN BỘ & GIẢNG VIÊN PHỤ TRÁCH KSTN

Tài liệu hướng dẫn nghiệp vụ dành cho Cán bộ Quản trị, Trưởng ngành, và Giảng viên phụ trách chương trình Kỹ sư Tài năng.

## 1. Quản lý chương trình và đợt xét tuyển
- **Chương trình đào tạo**: Thiết lập cấu trúc chương trình, ngành áp dụng và năm học KSTN.
- **Đợt xét duyệt**: Mở đợt tuyển sinh mới, quy định thời gian nhận hồ sơ, chỉ tiêu tuyển sinh và chọn bộ tiêu chí đánh giá.

## 2. Cấu hình tiêu chí đánh giá
- Vào menu **"Tiêu chí đánh giá"** để thiết lập hoặc điều chỉnh thang điểm: Điểm học lực (GPA), Điểm rèn luyện, Trình độ ngoại ngữ, Thành tích thi đấu học thuật, NCKH.
- Cấu hình điểm sàn và điều kiện tiên quyết cho từng chuyên ngành.

## 3. Phân công cán bộ xét duyệt
- Tại menu **"Người phụ trách"**, phân công giảng viên đánh giá hồ sơ theo từng Khoa/Ngành.
- Theo dõi tiến độ chấm điểm và phân chia khối lượng công việc đồng đều.

## 4. Quy trình xét duyệt hồ sơ
- Tiếp nhận hồ sơ sinh viên nộp trên hệ thống.
- Thẩm định minh chứng hợp lệ, chấm điểm theo barem hoặc gửi yêu cầu bổ sung nếu minh chứng chưa rõ ràng.
- Đề xuất danh sách trúng tuyển sơ bộ chuyển Hội đồng phê duyệt.

## 5. Quản trị phân quyền
- Truy cập **"Cấu hình vai trò"** để phân bổ quyền hạn chi tiết theo vai trò hoặc theo đơn vị Khoa/Bộ môn.`,

  appearance: DEFAULT_APPEARANCE_THEME,

  assistantConfig: {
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
      'Luôn trả lời bằng tiếng Việt thân thiện, chính xác, bám sát tài liệu nghiệp vụ KSTN IUH. Không tự bịa nút bấm hay gộp nhầm bước giữa các quy trình, tuân thủ nghiêm phạm vi dữ liệu theo vai trò.',
    temperature: 0.15,
    welcomeGreeting:
      'Xin chào! Tôi là Trợ lý ảo của Hệ thống Quản lý Kỹ sư Tài năng IUH. Tôi có thể hỗ trợ gì cho bạn hôm nay?',
  },

  smtpHost: '',
  smtpPort: 587,
  smtpSecure: false,
  smtpUser: '',
  smtpPasswordConfigured: false,
  smtpFromEmail: '',
  smtpFromName: '',
};
