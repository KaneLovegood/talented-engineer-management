import type { AuthUser, RoleCode } from '../auth/auth.types';
import { APP_NAVIGATION_GUIDES, type AppGuideEntry } from './ai-navigation-guides.data';

export { APP_NAVIGATION_GUIDES, type AppGuideEntry };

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
