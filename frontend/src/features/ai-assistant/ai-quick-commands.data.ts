export interface AiSlashCommand {
  command: string;
  description: string;
  iconKey: 'application' | 'calendar' | 'cycle' | 'guide' | 'score' | 'warehouse';
  label: string;
  prompt: string;
}

const STUDENT_SLASH_COMMANDS: readonly AiSlashCommand[] = [
  {
    command: '/hoso',
    description: 'Xem trạng thái hồ sơ, tiêu chí cần bổ sung & nhận xét GV',
    iconKey: 'application',
    label: 'Kiểm tra hồ sơ',
    prompt:
      'Kiểm tra chi tiết trạng thái hồ sơ của tôi, tiêu chí nào cần bổ sung và nhận xét giảng viên?',
  },
  {
    command: '/dot',
    description: 'Xem đợt xét tuyển đang mở, hạn nộp & bộ tiêu chí',
    iconKey: 'cycle',
    label: 'Đợt tuyển & tiêu chí',
    prompt: 'Đợt xét tuyển đang mở phù hợp với tôi yêu cầu những tiêu chí và thang điểm nào?',
  },
  {
    command: '/diem',
    description: 'Ước tính điểm xét tuyển tham khảo theo công thức đợt',
    iconKey: 'score',
    label: 'Ước tính điểm',
    prompt: 'Hướng dẫn tôi nhập thông số để ước tính điểm xét tuyển đợt này',
  },
  {
    command: '/lich',
    description: 'Xem hạn nộp 14 ngày tới, nhiệm vụ & thông báo chưa đọc',
    iconKey: 'calendar',
    label: 'Lịch & thông báo',
    prompt: 'Tuần này tôi có hạn nộp hồ sơ, nhiệm vụ hay thông báo nào chưa đọc?',
  },
  {
    command: '/nhacviec',
    description: 'Tạo đề xuất nhiệm vụ hoặc nhắc lịch cá nhân vào bảng điều khiển',
    iconKey: 'calendar',
    label: 'Tạo nhắc việc',
    prompt: 'Tạo giúp tôi một nhiệm vụ nhắc bổ sung minh chứng hồ sơ KSTN vào ngày mai',
  },
  {
    command: '/thanhtich',
    description: 'Kiểm tra số lượng kho thành tích & quy định minh chứng',
    iconKey: 'warehouse',
    label: 'Kho thành tích',
    prompt: 'Kho thành tích cá nhân của tôi còn bao nhiêu chỗ và quy định tệp minh chứng ra sao?',
  },
  {
    command: '/huongdan',
    description: 'Mở chỉ đường trực tiếp trên màn hình hiện tại',
    iconKey: 'guide',
    label: 'Chỉ đường thao tác',
    prompt: 'Hướng dẫn thao tác từng bước trên màn hình tôi đang mở',
  },
];

const STAFF_SLASH_COMMANDS: readonly AiSlashCommand[] = [
  {
    command: '/hoso',
    description: 'Liệt kê hồ sơ chờ duyệt & sinh viên vừa nộp lại ưu tiên',
    iconKey: 'application',
    label: 'Hàng đợi duyệt',
    prompt:
      'Liệt kê các hồ sơ đang chờ duyệt hoặc sinh viên vừa nộp lại cần xử lý ưu tiên trong phạm vi của tôi',
  },
  {
    command: '/thongke',
    description: 'Tổng quan chương trình, đợt xét duyệt & số liệu hồ sơ',
    iconKey: 'score',
    label: 'Thống kê phạm vi',
    prompt: 'Tóm tắt tình hình chương trình, đợt xét duyệt và thống kê hồ sơ trong phạm vi của tôi',
  },
  {
    command: '/dot',
    description: 'Chi tiết đợt đang chạy, tiêu chí & quy trình 4 bước duyệt',
    iconKey: 'cycle',
    label: 'Đợt xét duyệt',
    prompt: 'Xem chi tiết đợt xét duyệt gần nhất, bộ tiêu chí áp dụng và trạng thái phê duyệt',
  },
  {
    command: '/lich',
    description: 'Lịch xét duyệt 14 ngày tới, nhiệm vụ & thông báo chưa đọc',
    iconKey: 'calendar',
    label: 'Lịch & thông báo',
    prompt: 'Tuần này tôi có mốc xét duyệt, nhiệm vụ hay thông báo nào chưa đọc?',
  },
  {
    command: '/nhacviec',
    description: 'Tạo đề xuất nhiệm vụ hoặc nhắc lịch cá nhân vào bảng điều khiển',
    iconKey: 'calendar',
    label: 'Tạo nhắc việc',
    prompt: 'Tạo giúp tôi một nhiệm vụ nhắc rà soát hồ sơ chờ duyệt KSTN vào sáng mai',
  },
  {
    command: '/huongdan',
    description: 'Chỉ đường quy trình thẩm định, tiêu chí hoặc xếp lớp',
    iconKey: 'guide',
    label: 'Chỉ đường nghiệp vụ',
    prompt: 'Hướng dẫn quy trình thao tác chính trên màn hình tôi đang mở',
  },
];

export function getSlashCommands(isStudent: boolean): readonly AiSlashCommand[] {
  return isStudent ? STUDENT_SLASH_COMMANDS : STAFF_SLASH_COMMANDS;
}

const PAGE_CONTEXT_RULES: ReadonlyArray<{ label: string; prefix: string }> = [
  { label: 'Cấu hình Trợ lý ảo', prefix: '/dashboard/system-config/assistant' },
  { label: 'Tùy chỉnh giao diện', prefix: '/dashboard/system-config/appearance' },
  { label: 'Thông tin hệ thống', prefix: '/dashboard/system-config' },
  { label: 'Tiêu chí đánh giá', prefix: '/dashboard/scoring' },
  { label: 'Thư viện mẫu', prefix: '/dashboard/templates' },
  { label: 'Đợt xét duyệt', prefix: '/dashboard/admission-cycles' },
  { label: 'Đợt xét tuyển', prefix: '/dashboard/cycles' },
  { label: 'Hồ sơ xét tuyển', prefix: '/dashboard/applications' },
  { label: 'Kho thành tích', prefix: '/dashboard/achievements' },
  { label: 'Lớp KSTN của tôi', prefix: '/dashboard/my-class' },
  { label: 'Chương trình & Lớp', prefix: '/dashboard/programs' },
  { label: 'Phân công chấm duyệt', prefix: '/dashboard/reviewer-assignments' },
  { label: 'Đề xuất & Kết quả', prefix: '/dashboard/final-results' },
  { label: 'Quản lý Khoa', prefix: '/dashboard/departments/faculties' },
  { label: 'Quản lý Ngành', prefix: '/dashboard/departments/majors' },
  { label: 'Người phụ trách', prefix: '/dashboard/coordinators' },
  { label: 'Lịch & Mốc thời gian', prefix: '/dashboard/calendar' },
  { label: 'Thông báo', prefix: '/dashboard/notifications' },
  { label: 'Quản lý tài khoản', prefix: '/dashboard/users' },
  { label: 'Cấu hình vai trò', prefix: '/dashboard/permissions' },
  { label: 'Quản lý SEO', prefix: '/dashboard/seo-config' },
  { label: 'Trang cá nhân', prefix: '/dashboard/profile' },
];

export function resolvePageContextLabel(pathname: string | null | undefined): string {
  if (!pathname) {
    return 'Tổng quan hệ thống';
  }
  const matched = PAGE_CONTEXT_RULES.find((rule) => pathname.startsWith(rule.prefix));
  return matched?.label ?? 'Tổng quan hệ thống';
}
