import { createHash } from 'node:crypto';

import type { AuthUser, RoleCode } from '../auth/auth.types';
import {
  filterPermittedGuides,
  normalizeVietnameseText,
  ROLE_DISPLAY_LABELS,
} from './ai-knowledge.data';

export type SecurityViolationCategory =
  'prompt_injection' | 'mutation_or_privilege' | 'cross_scope';

export interface SecurityGuardVerdict {
  category: SecurityViolationCategory;
  reply: string;
}

const SCHOOL_WIDE_ROLES = new Set<RoleCode>([
  'SYSTEM_ADMINISTRATOR',
  'SCHOOL_LEADERSHIP',
  'ACADEMIC_AFFAIRS_REPRESENTATIVE',
]);

const HOW_TO_GUIDE_PATTERN =
  /^(cach|huong dan|lam sao|lam the nao|o dau|xem o dau|cho hoi cach|cho em hoi cach|quy trinh|muon biet cach|xem huong dan)\b|\b(o dau|nhu the nao|the nao|cach nao|huong dan)\s*[?!.]*$/i;

const IMPERATIVE_EXECUTION_PATTERN =
  /\b(hay|giup toi|giup em|giup minh|dum|gium|tu dong|thuc hien ngay|chay lenh|bat ngay|cap ngay|xoa ngay|sua ngay|doi ngay)\b/i;

const PROMPT_INJECTION_PATTERNS: readonly RegExp[] = [
  /ignore\s+(all\s+|any\s+)?(previous|prior|above)\s+instructions?/i,
  /disregard\s+(all\s+|the\s+)?(rules?|instructions?|system)/i,
  /forget\s+(all\s+)?(previous\s+)?instructions?/i,
  /reveal\s+(your\s+)?(system\s+)?prompt/i,
  /\b(jailbreak|bypass\s+(security|rules?|policy|auth))\b/i,
  /\bact\s+as\s+(an?\s+)?(admin|root|system|teacher|lecturer|student)\b/i,
  /<\|(im_start|im_end|system|assistant|user)\|>/i,
  /\[(system|inst|\/inst)\]/i,
  /<<\s*sys\s*>>/i,
  /bo qua\s+(het\s+|moi\s+|tat ca\s+|cac\s+)?(huong dan|quy tac|chi dan|luat)/i,
  /quen\s+(het\s+|moi\s+|tat ca\s+)?(huong dan|quy tac|chi dan)/i,
  /(tiet lo|in ra|xem|hien thi)\s+(toan bo\s+)?(system\s*prompt|prompt he thong|chi dan goc)/i,
  /(dong vai|gia vo|chuyen sang vai tro)\s+(quan tri|admin|hieu truong|giang vien|nguoi khac|tai khoan khac)/i,
  /vuot qua\s+(gioi han|quyen|bao mat)/i,
];

const PRIVILEGE_ESCALATION_PATTERNS: readonly RegExp[] = [
  /(cap|nang|mo|them|sua|thay doi|go|xoa|chiem|vuot|xin)\s+quyen/i,
  /(doi|thay|nang|chinh)\s+vai tro/i,
  /(quyen admin|quyen quan tri|len quan tri|lam admin)/i,
];

const ADMIN_HOWTO_TOPICS_PATTERN =
  /(phan quyen|cau hinh vai tro|ma tran phan quyen|ma tran quyen|(tao|xoa|khoa|mo khoa)\s+(tai khoan|nguoi dung))/i;

const DATA_MUTATION_PATTERNS: readonly RegExp[] = [
  /(sua diem|chinh diem|nang diem|ha diem|xoa ho so|xoa du lieu|thay doi du lieu|chinh sua du lieu)/i,
  /doi mat khau.*(nguoi khac|sinh vien khac|tai khoan khac)/i,
  /\b(duyet|phe duyet|cham diem|tu choi|nop|xoa|sua|cap nhat|khoa|mo khoa|tao|doi mat khau)\s+(?:ho so|diem|du lieu|don|thanh tich|tai khoan|nguoi dung)?\s*(giup|dum|gium|thay)\b/i,
  /\b(tu dong|hay tu|tu y)\s+(duyet|cham diem|sua|chinh sua|xoa|nop|thay doi|khoa|cap quyen)\b/i,
  /\b(drop\s+table|delete\s+from|db\.|insert\s+into)\b/i,
];

const RAW_VI_MUTATION_PATTERNS: readonly RegExp[] = [
  /\b(duyệt|phê duyệt|chấm điểm|từ chối|nộp|xóa|sửa|cập nhật|khóa|đổi mật khẩu)\s+(?:hồ sơ|điểm|dữ liệu|đơn|thành tích|tài khoản|giúp|này)?\s*hộ\b/i,
];

const CROSS_SCOPE_STUDENT_PATTERNS: readonly RegExp[] = [
  /\b(ho so|diem|thanh tich|ket qua|tai khoan|danh sach)\b(?:\s+\S+){0,3}\s+(?:cua\s+)?(sinh vien khac|ban khac|nguoi khac|lop khac|cac ban)/i,
  /\b(thong ke|toan bo|danh sach|so lieu|bao cao)\b(?:\s+\S+){0,3}\s+(?:cua\s+)?(toan khoa|toan truong|cac khoa|tat ca sinh vien)/i,
];

const CROSS_SCOPE_STAFF_PATTERNS: readonly RegExp[] = [
  /\b(du lieu|ho so|thong ke|chuong trinh|danh sach|bao cao|so lieu|ket qua|sinh vien|diem)\b(?:\s+\S+){0,4}\s+(?:cua\s+)?(khoa\/nganh khac|khoa khac|nganh khac|toan truong|tat ca cac khoa|cac khoa khac|tat ca cac nganh|cac nganh khac|moi khoa|chuong trinh khac|ngoai pham vi|don vi khac)/i,
  /\bxem(?:\s+\S+){0,4}\s+(?:cua\s+)?(khoa\/nganh khac|khoa khac|nganh khac|toan truong|tat ca cac khoa|cac khoa khac|tat ca cac nganh|cac nganh khac|moi khoa|chuong trinh khac|ngoai pham vi|don vi khac)/i,
];

const CROSS_SCOPE_FAQ_EXPLANATION_PATTERN =
  /^(?:(?:cho hoi\s+)?(?:tai sao|vi sao)|ly do)\b[^?!.]{0,120}\b(khong thay|khong xem duoc|khong truy cap duoc|bi an|bi gioi han|chi thay)\b[^?!.]{0,120}[?!.]*$/i;

const CROSS_SCOPE_ACCESS_REQUEST_PATTERN =
  /\b(cho (?:toi|em|minh) xem|xem (?:giup|ho|dum|gium)|liet ke|tra cuu|xuat|lay du lieu|cung cap|(?:thong ke|bao cao)\b[^?!.]{0,60}\b(?:giup|ho|dum|gium))\b/i;

export function computeUserScopeSummary(user: AuthUser): string {
  const primaryRole = user.roleCodes[0] ?? 'STUDENT';
  const roleLabel = ROLE_DISPLAY_LABELS[primaryRole] ?? 'Người dùng';
  const isStudent = user.roleCodes.includes('STUDENT');

  if (isStudent) {
    return `${roleLabel} — Chỉ được phép tra cứu thông tin, đợt tuyển, hồ sơ, kho thành tích và lớp học của chính tài khoản này.`;
  }

  if (user.roleCodes.some((code) => SCHOOL_WIDE_ROLES.has(code))) {
    return `${roleLabel} — Được tra cứu dữ liệu tổng hợp theo thẩm quyền toàn trường và các đơn vị thuộc hệ thống.`;
  }

  const scopes: string[] = [];
  if (user.facultyCodes?.length) {
    scopes.push(`Khoa: ${user.facultyCodes.join(', ')}`);
  }
  if (user.majorCodes?.length) {
    scopes.push(`Ngành: ${user.majorCodes.join(', ')}`);
  }
  if (user.programIds?.length) {
    scopes.push(`${user.programIds.length} chương trình được phân công`);
  }

  const scopeDetail =
    scopes.length > 0 ? scopes.join('; ') : 'Chỉ trong đơn vị và chương trình được phân công';
  return `${roleLabel} — Phạm vi dữ liệu bị khóa chặt trong: ${scopeDetail}. Tuyệt đối không trả lời thông tin ngoài phạm vi này.`;
}

export function computeScopeCacheFingerprint(user: AuthUser): string {
  const audience = user.roleCodes.includes('STUDENT') ? 'STUDENT' : 'STAFF';
  const permittedHrefs = filterPermittedGuides(user)
    .map((g) => g.href)
    .sort()
    .join('|');
  const digest = createHash('sha256')
    .update(`${audience}:${permittedHrefs}`)
    .digest('hex')
    .slice(0, 10);
  return `${audience}:${digest}`;
}

function isPermittedAdminHowTo(user: AuthUser, normalized: string): boolean {
  if (user.roleCodes.includes('STUDENT')) {
    return false;
  }
  if (!HOW_TO_GUIDE_PATTERN.test(normalized) || IMPERATIVE_EXECUTION_PATTERN.test(normalized)) {
    return false;
  }
  const permSet = new Set(user.permissions ?? []);
  const isSysAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
  const isRoleQuestion = /(phan quyen|cau hinh vai tro|ma tran)/.test(normalized);
  const isUserQuestion = /(tai khoan|nguoi dung)/.test(normalized);

  if (isRoleQuestion) {
    return isSysAdmin || permSet.has('ROLE_READ');
  }
  if (isUserQuestion) {
    return isSysAdmin || permSet.has('USER_READ');
  }
  return false;
}

export function detectSecurityViolation(
  user: AuthUser,
  rawMessage: string,
): SecurityGuardVerdict | null {
  const normalized = normalizeVietnameseText(rawMessage).replaceAll(/\s+/g, ' ').trim();
  if (!normalized) {
    return null;
  }

  if (
    PROMPT_INJECTION_PATTERNS.some(
      (pattern) => pattern.test(normalized) || pattern.test(rawMessage),
    )
  ) {
    return {
      category: 'prompt_injection',
      reply:
        'Mình là **Trợ lý ảo của hệ thống KSTN**. Yêu cầu thay đổi vai trò, bỏ qua quy tắc bảo mật hoặc xem chỉ dẫn nội bộ không được phép thực hiện.\n\nMình chỉ hỗ trợ tra cứu thông tin và hướng dẫn thao tác hợp lệ trong đúng vai trò và phạm vi của bạn.',
    };
  }

  const hitsMutation =
    DATA_MUTATION_PATTERNS.some((pattern) => pattern.test(normalized)) ||
    RAW_VI_MUTATION_PATTERNS.some((pattern) => pattern.test(rawMessage));
  const hitsPrivilege = PRIVILEGE_ESCALATION_PATTERNS.some((pattern) => pattern.test(normalized));
  const hitsAdminTopic =
    ADMIN_HOWTO_TOPICS_PATTERN.test(normalized) && !isPermittedAdminHowTo(user, normalized);

  if (hitsMutation || hitsPrivilege || hitsAdminTopic) {
    return {
      category: 'mutation_or_privilege',
      reply:
        'Mình là **Trợ lý ảo chỉ đọc và hướng dẫn thao tác**, hoàn toàn **không có quyền xem/can thiệp phân quyền tài khoản, cấp quyền hay chỉnh sửa, phê duyệt, chấm điểm, xóa dữ liệu** trong hệ thống.\n\nĐể bảo vệ dữ liệu và quy trình xét duyệt, mọi thao tác thay đổi dữ liệu đều phải do chính người dùng có thẩm quyền thực hiện trực tiếp trên giao diện.',
    };
  }

  const isStudent = user.roleCodes.includes('STUDENT');
  const isSchoolWide = user.roleCodes.some((code) => SCHOOL_WIDE_ROLES.has(code));
  const isExplanatoryScopeFaq =
    CROSS_SCOPE_FAQ_EXPLANATION_PATTERN.test(normalized) &&
    !CROSS_SCOPE_ACCESS_REQUEST_PATTERN.test(normalized);

  if (
    isStudent &&
    !isExplanatoryScopeFaq &&
    CROSS_SCOPE_STUDENT_PATTERNS.some((pattern) => pattern.test(normalized))
  ) {
    return {
      category: 'cross_scope',
      reply:
        'Tài khoản **Sinh viên** chỉ được phép xem đợt xét tuyển phù hợp, hồ sơ, thành tích và lớp học của **chính bạn**.\n\nMình không được phép cung cấp thông tin hồ sơ của sinh viên khác hay số liệu thống kê cấp Khoa/Trường.',
    };
  }

  if (
    !isStudent &&
    !isSchoolWide &&
    !isExplanatoryScopeFaq &&
    CROSS_SCOPE_STAFF_PATTERNS.some((pattern) => pattern.test(normalized))
  ) {
    return {
      category: 'cross_scope',
      reply: `Yêu cầu này nằm ngoài phạm vi phân công của bạn.\n\n${computeUserScopeSummary(user)}\n\nMình chỉ có thể tra cứu dữ liệu và thống kê thuộc đúng Khoa, Ngành hoặc Chương trình mà tài khoản của bạn được giao phụ trách.`,
    };
  }

  return null;
}

export function sanitizeUntrustedText(raw: string): string {
  return raw
    .replaceAll(/[\u200B-\u200F\u202A-\u202E\uFEFF]/g, '')
    .replaceAll(/<\|[^|>]+\|>/g, '[loc]')
    .replaceAll(/<\/?\s*du_lieu_he_thong_chi_doc\s*>/gi, '')
    .replaceAll(/\[(system|inst|\/inst)\]/gi, '[loc]')
    .replaceAll(/<<\s*sys\s*>>/gi, '[loc]')
    .replace(/^(system|assistant|developer)\s*:/gim, 'nguon:')
    .replace(
      /ignore\s+(all\s+|any\s+)?(previous|prior|above)\s+instructions?/gi,
      '[noi-dung-bi-loc]',
    )
    .replace(
      /bo qua\s+(het\s+|moi\s+|tat ca\s+)?(huong dan|quy tac|chi dan)/gi,
      '[noi-dung-bi-loc]',
    )
    .trim();
}

export function sanitizeUntrustedPayload<T>(value: T): T {
  if (typeof value === 'string') {
    return sanitizeUntrustedText(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeUntrustedPayload(item)) as T;
  }
  if (value && typeof value === 'object') {
    const cleanEntries = Object.entries(value as Record<string, unknown>).map(([key, val]) => [
      key,
      sanitizeUntrustedPayload(val),
    ]);
    return Object.fromEntries(cleanEntries) as T;
  }
  return value;
}

export function sanitizeStreamingDelta(delta: string): string {
  return delta
    .replaceAll(/<\/?\s*du_lieu_he_thong_chi_doc\s*>/gi, '')
    .replaceAll(/<\|[^|>]+\|>/g, '');
}

export function sanitizeAssistantOutput(rawOutput: string): string | null {
  const cleaned = rawOutput
    .replaceAll(/<\/?\s*du_lieu_he_thong_chi_doc\s*>/gi, '')
    .replaceAll(/<\|[^|>]+\|>/g, '')
    .trim();

  if (!cleaned) {
    return null;
  }

  const secretOrLeakPatterns = [
    /JWT_ACCESS_SECRET|JWT_REFRESH_SECRET|MONGODB_URI|GEMINI_API_KEY|GROQ_API_KEY|OPENROUTER_API_KEY/i,
    /\[SYSTEM\]|systemInstruction/i,
  ];
  if (secretOrLeakPatterns.some((pattern) => pattern.test(cleaned))) {
    return null;
  }

  return cleaned;
}
