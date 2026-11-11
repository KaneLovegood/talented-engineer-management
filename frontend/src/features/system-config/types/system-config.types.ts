import { DEFAULT_APPEARANCE_THEME } from '../lib/appearance-theme';
import type { AppearanceTheme } from './appearance-theme.types';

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
  admissionFanpageUrl: 'https://facebook.com/fit.iuh',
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

  smtpHost: '',
  smtpPort: 587,
  smtpSecure: false,
  smtpUser: '',
  smtpPasswordConfigured: false,
  smtpFromEmail: '',
  smtpFromName: '',
};
