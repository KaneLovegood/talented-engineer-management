import type { AuthUser } from '../auth/auth.types';
import { APP_NAVIGATION_GUIDES, type AppGuideEntry } from './ai-navigation-guides.data';

export { APP_NAVIGATION_GUIDES, type AppGuideEntry };

export const ROLE_DISPLAY_LABELS: Record<string, string> = {
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 'Đại diện Phòng Đào tạo',
  FACULTY_ADMINISTRATOR: 'Quản trị Khoa',
  FACULTY_LEADERSHIP_REPRESENTATIVE: 'Lãnh đạo Khoa',
  KSTN_PROGRAM_COORDINATOR: 'Điều phối viên / Giảng viên phụ trách KSTN',
  MAJOR_HEAD: 'Trưởng ngành',
  SCHOOL_LEADERSHIP: 'Ban Giám hiệu',
  STUDENT: 'Sinh viên',
  SYSTEM_ADMINISTRATOR: 'Quản trị hệ thống',
};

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

export function buildQuickPrompts(user: AuthUser, currentPath?: string): string[] {
  const isStudent = user.roleCodes.includes('STUDENT');
  const path = currentPath ?? '';

  if (isStudent) {
    if (path.startsWith('/dashboard/achievements')) {
      return [
        'Kho thành tích cá nhân của tôi còn bao nhiêu chỗ và quy định tệp minh chứng?',
        'Xóa thành tích trong kho có làm mất minh chứng đã nộp không?',
        'Hướng dẫn khai báo thành tích mới và gắn vào hồ sơ xét tuyển',
        'Kiểm tra đợt xét tuyển đang mở phù hợp với tôi',
      ];
    }
    if (path.startsWith('/dashboard/applications')) {
      return [
        'Kiểm tra chi tiết hồ sơ của tôi: tiêu chí nào cần bổ sung hoặc có nhận xét?',
        'Hồ sơ báo Yêu cầu bổ sung minh chứng thì xử lý thế nào?',
        'Lưu nháp sửa hồ sơ nhưng chưa bấm Nộp lại thì giảng viên có thấy không?',
        'Tuần này tôi có hạn nộp hồ sơ hoặc thông báo nào chưa đọc?',
      ];
    }
    if (path.startsWith('/dashboard/cycles')) {
      return [
        'Đợt xét tuyển đang mở yêu cầu những tiêu chí và thang điểm nào?',
        'Ước tính điểm xét tuyển của tôi nếu nộp hồ sơ đợt này',
        'Hướng dẫn từng bước nộp hồ sơ KSTN và gắn thành tích cá nhân',
        'Tuần này tôi có hạn nộp hồ sơ nào sắp tới?',
      ];
    }
    return [
      'Kiểm tra đợt xét tuyển đang mở và trạng thái hồ sơ của tôi',
      'Đợt xét tuyển hiện tại cần những tiêu chí gì và tính điểm ra sao?',
      'Tuần này tôi có hạn chót, nhiệm vụ hay thông báo nào chưa đọc?',
      'Tôi xem lớp KSTN và nhắn tin giảng viên phụ trách ở đâu?',
    ];
  }

  const permSet = new Set(user.permissions ?? []);
  const isSysAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');

  if (path.startsWith('/dashboard/scoring') || path.startsWith('/dashboard/templates')) {
    return [
      'Hệ thống hỗ trợ 3 phương pháp tính điểm (theo bậc, tuyến tính, ma trận) như thế nào?',
      'Sửa bộ tiêu chí có làm thay đổi điểm các đợt xét duyệt cũ không?',
      'Hướng dẫn dùng Thư viện mẫu và chia sẻ bộ tiêu chí',
      'Tóm tắt tình hình đợt xét duyệt và hồ sơ trong phạm vi của tôi',
    ];
  }
  if (
    path.startsWith('/dashboard/admission-cycles') ||
    path.startsWith('/dashboard/applications')
  ) {
    return [
      'Liệt kê các hồ sơ đang chờ duyệt hoặc sinh viên vừa nộp lại trong phạm vi của tôi',
      'Quy trình thẩm định minh chứng, chấm điểm và yêu cầu sinh viên bổ sung hồ sơ',
      'Cách tạm dừng nhận hồ sơ giữa chừng mà vẫn chấm tiếp hồ sơ đã nộp',
      'Quy trình 4 bước trình phê duyệt danh sách trúng tuyển và công bố kết quả',
    ];
  }
  if (path.startsWith('/dashboard/programs')) {
    return [
      'Hướng dẫn tạo lớp, xếp sinh viên trúng tuyển và công bố danh sách lớp KSTN',
      'Tóm tắt tình hình chương trình và đợt xét duyệt trong phạm vi của tôi',
      'Làm sao chuyển sinh viên giữa các lớp trong cùng chương trình KSTN?',
      'Tuần này tôi có lịch xét duyệt hay thông báo nào chưa đọc?',
    ];
  }

  const prompts: string[] = [
    'Tóm tắt tình hình chương trình, đợt xét duyệt và hồ sơ trong phạm vi của tôi',
    'Liệt kê các hồ sơ chờ duyệt / vừa nộp lại cần xử lý ưu tiên',
  ];

  if (isSysAdmin || permSet.has('PROGRAM_CYCLE_CREATE') || permSet.has('PROGRAM_CYCLE_READ')) {
    prompts.push('Cách tạo đợt xét duyệt mới và trình phê duyệt danh sách trúng tuyển');
  } else {
    prompts.push('Quy trình thẩm định minh chứng, chấm điểm và yêu cầu sinh viên bổ sung hồ sơ');
  }

  if (isSysAdmin || permSet.has('PROGRAM_READ')) {
    prompts.push('Tuần này tôi có hạn chót, lịch xét duyệt hay thông báo nào chưa đọc?');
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
    .replaceAll(/[^a-z0-9\s]+/g, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim();

  if (!clean) {
    return false;
  }

  // Spotlight tour step questions and multi-clause prompts are never pure greetings
  if (clean.startsWith('ve buoc ') || clean.startsWith('giai thich chi tiet ')) {
    return false;
  }

  const words = clean.split(' ');
  if (words.length > 11) {
    return false;
  }

  const pureGreetings = new Set([
    'xin chao',
    'xin chao ban',
    'xin chao tro ly',
    'chao',
    'chao ban',
    'chao tro ly',
    'chao tro ly ao',
    'hello',
    'hello there',
    'hi',
    'hi there',
    'hey',
    'good morning',
    'good afternoon',
    'good evening',
    'bat dau',
  ]);
  if (pureGreetings.has(clean)) {
    return true;
  }

  const identityPatterns = [
    /\b(ban|tro ly|tro ly ao|bot|ai)\s+(la ai|ten gi|ten la gi)\b/,
    /\b(ban|tro ly|tro ly ao|bot)\s+(co the\s+)?(lam duoc gi|giup duoc gi|ho tro duoc gi|ho tro gi|giup gi)\b/,
    /\bgioi thieu\s+(ve\s+)?(ban|ban than|tro ly)\b/,
    /^(he\s+thong\s+nay\s+la\s+gi|kstn\s+la\s+gi|gioi\s+thieu\s+(ve\s+)?he\s+thong(\s+nay)?)$/,
    /^(who|what)\s+are\s+you$/,
    /^(what\s+(can|do)\s+you\s+(do|help)(\s+with)?|how\s+can\s+you\s+help)$/,
    /^(introduce\s+yourself|tell\s+me\s+about\s+(yourself|you))$/,
    /^(what\s+is\s+(this\s+)?(the\s+)?system|tell\s+me\s+about\s+(this\s+)?system|what\s+is\s+kstn)$/,
  ];
  return identityPatterns.some((pattern) => pattern.test(clean));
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
        `${entry.topic} ${entry.label} ${entry.keywords.join(' ')}`,
      );
      const hayWords = new Set(haystack.split(/[^a-z0-9]+/).filter(Boolean));
      const phraseMatch = entry.keywords.reduce(
        (acc, kw) => acc + (normalized.includes(kw) ? kw.split(' ').length * 3 : 0),
        0,
      );
      const tokenMatches = tokens.reduce((acc, token) => acc + (hayWords.has(token) ? 1 : 0), 0);
      return {
        entry,
        matched: phraseMatch > 0 || tokenMatches >= 2,
        score: phraseMatch + tokenMatches,
      };
    })
    .filter((item) => item.matched && item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.entry);
}
