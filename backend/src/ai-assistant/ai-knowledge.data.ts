import type { AuthUser, RoleCode } from '../auth/auth.types';

export interface AppGuideEntry {
  audience: 'STUDENT' | 'STAFF' | 'BOTH';
  href: string;
  keywords: string[];
  label: string;
  requiredAnyPermissions?: readonly string[];
  requiredPermission?: string;
  steps: string[];
  summary: string;
  topic: string;
}

export const ROLE_DISPLAY_LABELS: Record<RoleCode, string> = {
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 'Đại diện Phòng Đào tạo',
  FACULTY_ADMINISTRATOR: 'Quản trị Khoa',
  FACULTY_LEADERSHIP_REPRESENTATIVE: 'Lãnh đạo Khoa',
  KSTN_PROGRAM_COORDINATOR: 'Điều phối viên / Giảng viên phụ trách KSTN',
  MAJOR_HEAD: 'Trưởng ngành',
  SCHOOL_LEADERSHIP: 'Ban Giám hiệu',
  STUDENT: 'Sinh viên',
  SYSTEM_ADMINISTRATOR: 'Quản trị hệ thống',
};

export const APP_NAVIGATION_GUIDES: readonly AppGuideEntry[] = [
  {
    audience: 'STUDENT',
    href: '/dashboard',
    keywords: ['trang chu', 'cong sinh vien', 'tong quan', 'dashboard'],
    label: 'Cổng sinh viên',
    steps: [
      'Xem nhanh các đợt xét tuyển đang mở thuộc ngành và khóa của bạn.',
      'Theo dõi tiến độ hồ sơ gần nhất và trạng thái lớp KSTN (nếu đã trúng tuyển và được công bố).',
    ],
    summary: 'Trang tổng quan dành cho sinh viên tham gia hoặc dự tuyển chương trình KSTN.',
    topic: 'overview',
  },
  {
    audience: 'STUDENT',
    href: '/dashboard/cycles',
    keywords: ['dot xet tuyen', 'dot tuyen', 'dang ky', 'nop ho so', 'ung tuyen', 'tuyen sinh'],
    label: 'Đợt xét tuyển',
    steps: [
      'Mở mục "Đợt xét tuyển" từ thanh menu bên trái (hoặc thanh dưới trên điện thoại).',
      'Kiểm tra thời hạn nộp hồ sơ, chỉ tiêu và bộ tiêu chí đánh giá của đợt đang mở.',
      'Nhấn vào đợt phù hợp để mở biểu mẫu khai báo và nộp hồ sơ.',
    ],
    summary: 'Xem danh sách các đợt tuyển sinh / xét chuyển tiếp KSTN đang mở.',
    topic: 'apply',
  },
  {
    audience: 'STUDENT',
    href: '/dashboard/applications',
    keywords: [
      'ho so',
      'bo sung',
      'minh chung',
      'nop lai',
      'sua ho so',
      'trang thai',
      'needs_supplement',
      'tu choi',
      'trung tuyen',
    ],
    label: 'Hồ sơ xét tuyển',
    steps: [
      'Vào mục "Hồ sơ xét tuyển" để xem toàn bộ hồ sơ đã tạo hoặc đã nộp.',
      'Bạn có thể lưu nháp trước khi nộp chính thức.',
      'Nếu hồ sơ có trạng thái "Yêu cầu bổ sung", mở chi tiết hồ sơ để đọc nhận xét của giảng viên ở từng tiêu chí, cập nhật lại minh chứng/thông tin và nhấn "Nộp lại".',
    ],
    summary: 'Theo dõi kết quả xét duyệt, chỉnh sửa bản nháp và bổ sung minh chứng.',
    topic: 'supplement',
  },
  {
    audience: 'STUDENT',
    href: '/dashboard/achievements',
    keywords: [
      'thanh tich',
      'kho thanh tich',
      'chung chi',
      'giai thuong',
      'nckh',
      'khai bao',
      'toi da 20',
    ],
    label: 'Thành tích cá nhân',
    requiredPermission: 'ACHIEVEMENT_READ',
    steps: [
      'Vào "Thành tích cá nhân" để quản lý kho thành tích (tối đa 20 mục trong kho).',
      'Nhấn khai báo mới để nhập tên thành tích, đơn vị cấp, ngày cấp và tải tệp minh chứng (PDF, PNG, JPG, JPEG).',
      'Khi nộp hồ sơ xét tuyển, bạn có thể gắn trực tiếp thành tích từ kho vào từng tiêu chí tương ứng.',
    ],
    summary: 'Khai báo và lưu trữ thành tích học thuật, ngoại ngữ, nghiên cứu khoa học.',
    topic: 'achievement',
  },
  {
    audience: 'STUDENT',
    href: '/dashboard/my-class',
    keywords: ['lop cua toi', 'lop kstn', 'thanh vien lop', 'danh sach lop', 'xep lop'],
    label: 'Lớp của tôi',
    steps: [
      'Sau khi trúng tuyển và giảng viên/điều phối viên công bố lớp, mở mục "Lớp của tôi".',
      'Xem thông tin chương trình, mã lớp và danh sách các thành viên cùng lớp KSTN.',
    ],
    summary: 'Xem lớp KSTN chính thức và danh sách sinh viên cùng lớp sau khi công bố.',
    topic: 'class',
  },
  {
    audience: 'STUDENT',
    href: '/dashboard',
    keywords: [
      'nhan tin',
      'lien he',
      'dieu phoi vien',
      'giang vien phu trach',
      'chat',
      'hoi thay co',
    ],
    label: 'Liên hệ & Nhắn tin giảng viên',
    steps: [
      'Nhấn biểu tượng "Liên hệ" trên thanh tiện ích bên phải (hoặc nút "Mở tin nhắn" ở góc dưới bên phải).',
      'Chọn Điều phối viên KSTN phụ trách chương trình của bạn để nhắn tin trao đổi trực tiếp 1–1.',
    ],
    summary: 'Nhắn tin trực tiếp với giảng viên điều phối chương trình KSTN bạn đang theo học.',
    topic: 'contact_staff',
  },
  {
    audience: 'STAFF',
    href: '/dashboard/programs',
    keywords: [
      'chuong trinh',
      'lop kstn',
      'xep lop',
      'cong bo lop',
      'chi tieu',
      'tao chuong trinh',
    ],
    label: 'Danh sách chương trình',
    requiredPermission: 'PROGRAM_READ',
    steps: [
      'Vào "Chương trình -> Danh sách chương trình" để xem các chương trình KSTN theo khoa/ngành.',
      'Mở chi tiết chương trình để quản lý các lớp học KSTN, sĩ số, xếp lớp sinh viên trúng tuyển và công bố lớp.',
    ],
    summary: 'Quản lý chương trình đào tạo KSTN, lớp học và phân bổ sinh viên.',
    topic: 'manage_program',
  },
  {
    audience: 'STAFF',
    href: '/dashboard/admission-cycles',
    keywords: [
      'dot xet duyet',
      'mo dot',
      'de xuat',
      'trinh duyet',
      'tam dung',
      'ket thuc dot',
      'phe duyet',
      'cong bo ket qua',
    ],
    label: 'Đợt xét duyệt',
    requiredPermission: 'PROGRAM_CYCLE_READ',
    steps: [
      'Vào "Chương trình -> Đợt xét duyệt" để tạo đợt mới (Bản nháp), mở nhận hồ sơ (Đang diễn ra), tạm dừng thu nhận hoặc kết thúc đợt.',
      'Sau khi chấm duyệt xong, lập danh sách đề xuất trúng tuyển và trình qua quy trình: Điều phối viên -> Phòng Đào tạo -> Ban Giám hiệu phê duyệt -> Công bố kết quả.',
    ],
    summary: 'Thiết lập, vận hành đợt xét duyệt và trình phê duyệt danh sách trúng tuyển.',
    topic: 'manage_cycle',
  },
  {
    audience: 'STAFF',
    href: '/dashboard/applications',
    keywords: [
      'xet duyet',
      'cham diem',
      'duyet ho so',
      'tham dinh',
      'minh chung',
      'yeu cau bo sung',
      'ho so sinh vien',
    ],
    label: 'Xét duyệt hồ sơ',
    steps: [
      'Mở mục "Hồ sơ xét tuyển" hoặc vào chi tiết một Đợt xét duyệt -> danh sách hồ sơ.',
      'Kiểm tra minh chứng theo từng tiêu chí, nhập điểm thẩm định hoặc chọn "Yêu cầu bổ sung" kèm ghi chú cụ thể để sinh viên sửa và nộp lại.',
      'Lọc theo trạng thái Chờ duyệt, Yêu cầu bổ sung, Đã duyệt hoặc Từ chối để xử lý nhanh.',
    ],
    summary: 'Thẩm định minh chứng, chấm điểm tiêu chí và phản hồi yêu cầu bổ sung.',
    topic: 'review_application',
  },
  {
    audience: 'STAFF',
    href: '/dashboard/scoring',
    keywords: ['tieu chi', 'barem', 'bo tieu chi', 'thang diem', 'cham diem'],
    label: 'Tiêu chí đánh giá',
    requiredPermission: 'CRITERIA_READ',
    steps: [
      'Vào "Chương trình -> Tiêu chí đánh giá" để tạo hoặc cập nhật bộ tiêu chí (GPA, rèn luyện, ngoại ngữ, NCKH, giải thưởng).',
      'Quản lý phiên bản bộ tiêu chí trước khi gắn vào đợt xét duyệt.',
    ],
    summary: 'Thiết lập bộ tiêu chí, công thức tính điểm và điều kiện sàn cho đợt xét duyệt.',
    topic: 'scoring_criteria',
  },
  {
    audience: 'STAFF',
    href: '/dashboard/templates',
    keywords: ['thu vien mau', 'mau tieu chi', 'template'],
    label: 'Thư viện mẫu',
    requiredPermission: 'CRITERIA_READ',
    steps: ['Vào "Chương trình -> Thư viện mẫu" để tái sử dụng các mẫu tiêu chí đánh giá chuẩn.'],
    summary: 'Quản lý mẫu tiêu chí dùng lại giữa các đợt và chương trình.',
    topic: 'scoring_criteria',
  },
  {
    audience: 'STAFF',
    href: '/dashboard/departments/faculties',
    keywords: ['khoa', 'nganh', 'co cau to chuc', 'don vi'],
    label: 'Quản lý khoa & ngành',
    requiredAnyPermissions: ['PROGRAM_READ', 'FACULTY_READ'],
    steps: ['Vào nhóm "Cơ cấu tổ chức" để xem hoặc cập nhật danh mục Khoa và Ngành đào tạo.'],
    summary: 'Quản lý danh mục Khoa và Ngành áp dụng cho chương trình KSTN.',
    topic: 'departments_staff',
  },
  {
    audience: 'STAFF',
    href: '/dashboard/coordinators',
    keywords: ['nguoi phu trach', 'dieu phoi vien', 'giang vien', 'phan cong'],
    label: 'Người phụ trách & Phân công',
    requiredPermission: 'COORDINATOR_READ',
    steps: [
      'Vào mục Quản lý người phụ trách / Phân công cán bộ để gán giảng viên phụ trách cho từng chương trình KSTN.',
    ],
    summary: 'Phân công điều phối viên KSTN và giảng viên xét duyệt.',
    topic: 'departments_staff',
  },
  {
    audience: 'STAFF',
    href: '/dashboard/system-config',
    keywords: ['cau hinh he thong', 'email', 'cam nang', 'huong dan'],
    label: 'Thông tin hệ thống',
    requiredPermission: 'SYSTEM_CONFIG_READ',
    steps: [
      'Vào "Cấu hình hệ thống -> Thông tin hệ thống" để chỉnh thông tin đơn vị, quy định tệp minh chứng, cấu hình gửi email và cẩm nang hướng dẫn.',
    ],
    summary: 'Cấu hình thông số vận hành toàn hệ thống, gửi email và tài liệu hướng dẫn.',
    topic: 'system_config',
  },
  {
    audience: 'BOTH',
    href: '/dashboard/notifications',
    keywords: ['thong bao', 'chuong', 'tin moi'],
    label: 'Thông báo',
    steps: [
      'Nhấn biểu tượng chuông trên thanh tiêu đề hoặc vào mục Thông báo để xem toàn bộ cập nhật xét duyệt và phân lớp.',
    ],
    summary: 'Theo dõi thông báo thời gian thực từ hệ thống KSTN.',
    topic: 'notifications',
  },
  {
    audience: 'BOTH',
    href: '/dashboard/profile',
    keywords: ['trang ca nhan', 'doi mat khau', 'anh dai dien', 'ho so ca nhan'],
    label: 'Trang cá nhân',
    steps: [
      'Nhấn vào ảnh đại diện ở góc trên bên phải -> chọn "Trang cá nhân" để cập nhật ảnh đại diện hoặc đổi mật khẩu.',
    ],
    summary: 'Xem thông tin tài khoản, phạm vi phụ trách và đổi mật khẩu.',
    topic: 'profile',
  },
  {
    audience: 'BOTH',
    href: '/dashboard/system-config/appearance',
    keywords: ['giao dien', 'mau sac', 'dark mode', 'che do toi', 'font', 'theme'],
    label: 'Tùy chỉnh giao diện',
    steps: ['Mở "Tùy chỉnh giao diện" để đổi bảng màu, cỡ chữ hoặc bật tắt chế độ Sáng/Tối.'],
    summary: 'Cá nhân hóa giao diện sáng/tối và màu sắc hiển thị.',
    topic: 'appearance',
  },
];

export function filterPermittedGuides(user: AuthUser): AppGuideEntry[] {
  const isStudent = user.roleCodes.includes('STUDENT');
  const isSysAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
  const permSet = new Set(user.permissions ?? []);

  return APP_NAVIGATION_GUIDES.filter((entry) => {
    if (entry.audience === 'STUDENT' && !isStudent) {
      return false;
    }
    if (entry.audience === 'STAFF' && isStudent) {
      return false;
    }
    if (isSysAdmin) {
      return true;
    }
    if (entry.requiredPermission && !permSet.has(entry.requiredPermission)) {
      return false;
    }
    if (
      entry.requiredAnyPermissions?.length &&
      !entry.requiredAnyPermissions.some((perm) => permSet.has(perm))
    ) {
      return false;
    }
    return true;
  });
}

export function buildQuickPrompts(user: AuthUser): string[] {
  const isStudent = user.roleCodes.includes('STUDENT');
  if (isStudent) {
    return [
      'Kiểm tra đợt xét tuyển đang mở và trạng thái hồ sơ của tôi',
      'Hướng dẫn nộp hồ sơ KSTN và gắn thành tích cá nhân',
      'Hồ sơ báo Yêu cầu bổ sung minh chứng thì xử lý thế nào?',
      'Tôi xem lớp KSTN và nhắn tin giảng viên phụ trách ở đâu?',
    ];
  }

  const permSet = new Set(user.permissions ?? []);
  const prompts: string[] = [
    'Tóm tắt tình hình chương trình, đợt xét duyệt và hồ sơ trong phạm vi của tôi',
    'Quy trình thẩm định minh chứng, chấm điểm và yêu cầu sinh viên bổ sung hồ sơ',
  ];

  if (
    user.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
    permSet.has('PROGRAM_CYCLE_CREATE') ||
    permSet.has('PROGRAM_CYCLE_READ')
  ) {
    prompts.push('Cách tạo đợt xét duyệt mới và trình phê duyệt danh sách trúng tuyển');
  } else {
    prompts.push('Hướng dẫn các thao tác chính thuộc vai trò của tôi trong hệ thống KSTN');
  }

  if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR') || permSet.has('PROGRAM_READ')) {
    prompts.push('Hướng dẫn xếp lớp và công bố lớp KSTN cho sinh viên trúng tuyển');
  }

  return prompts;
}

export function normalizeVietnameseText(text: string): string {
  return text
    .replaceAll(/[Đđ]/g, 'd')
    .normalize('NFD')
    .replaceAll(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function isGreetingOrIdentityQuery(message: string): boolean {
  const clean = normalizeVietnameseText(message)
    .replaceAll(/[?!.,]+$/g, '')
    .trim();

  const directPhrases = [
    'xin chao',
    'chao',
    'hello',
    'hi',
    'hey',
    'bat dau',
    'ban la ai',
    'ban ten gi',
    'ban ten la gi',
    'ten gi',
    'gioi thieu',
  ];
  if (directPhrases.some((phrase) => clean === phrase || clean.startsWith(`${phrase} `))) {
    return true;
  }
  return ['la ai', 'lam duoc gi', 'giup duoc gi', 'ho tro gi', 'giup gi'].some((kw) =>
    clean.includes(kw),
  );
}

const GUIDE_MATCH_STOP_WORDS = new Set([
  'ban',
  'la',
  'ai',
  'toi',
  'em',
  'xin',
  'chao',
  'gi',
  'nao',
  'o',
]);

export function matchGuidesByTopic(guides: AppGuideEntry[], topic?: string): AppGuideEntry[] {
  if (!topic?.trim()) {
    return [];
  }
  const normalized = normalizeVietnameseText(topic);
  const tokens = normalized
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2 && !GUIDE_MATCH_STOP_WORDS.has(token));

  if (tokens.length === 0) {
    return [];
  }

  return guides
    .map((entry) => {
      const haystack = normalizeVietnameseText(
        `${entry.topic} ${entry.label} ${entry.summary} ${entry.keywords.join(' ')}`,
      );
      const hayWords = new Set(haystack.split(/[^a-z0-9]+/).filter(Boolean));
      const phraseMatch = entry.keywords.reduce(
        (acc, kw) => acc + (normalized.includes(kw) ? kw.split(' ').length * 3 : 0),
        0,
      );
      const tokenMatches = tokens.reduce((acc, token) => acc + (hayWords.has(token) ? 1 : 0), 0);
      return { entry, score: phraseMatch + tokenMatches };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.entry);
}
