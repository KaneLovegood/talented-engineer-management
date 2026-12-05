import {
  Award,
  Bell,
  BookOpen,
  Bot,
  Building2,
  CalendarDays,
  CalendarPlus,
  ClipboardList,
  FileText,
  Globe,
  GraduationCap,
  Info,
  LayoutGrid,
  Lock,
  type LucideIcon,
  Palette,
  Plus,
  User,
  UserCheck,
  Users,
  UsersRound,
} from 'lucide-react';

import type { AdmissionCycle } from '@/features/admission-cycles/types/admission-cycle.types';

export interface StartHubItem {
  id: string;
  title: string;
  shortTitle?: string;
  description: string;
  href: string;
  icon: LucideIcon;
  keywords: string;
  requiredCreateResource?: string;
  requiredUpdateResource?: string;
}

export const QUICK_ACTIONS: StartHubItem[] = [
  {
    id: 'create-program',
    title: 'Tạo chương trình',
    shortTitle: 'Chương trình',
    description: 'Mở chương trình đào tạo KSTN mới',
    href: '/dashboard/programs/new',
    icon: Plus,
    keywords: 'tao chuong trinh moi mo khoa lop kstn them chuong trinh',
    requiredCreateResource: 'PROGRAM',
  },
  {
    id: 'create-cycle',
    title: 'Tạo đợt xét tuyển',
    shortTitle: 'Đợt xét tuyển',
    description: 'Mở đợt tuyển sinh, xét lên lớp hoặc tốt nghiệp',
    href: '/dashboard/admission-cycles/new',
    icon: CalendarPlus,
    keywords: 'tao dot xet tuyen mo dot tuyen sinh xet len lop chuyen tiep tot nghiep hoan thanh',
    requiredCreateResource: 'PROGRAM_CYCLE',
  },
  {
    id: 'create-scoring',
    title: 'Tạo bộ tiêu chí',
    shortTitle: 'Bộ tiêu chí',
    description: 'Thiết lập thang điểm và điều kiện đánh giá hồ sơ',
    href: '/dashboard/scoring?action=create&templateKind=ADMISSION',
    icon: ClipboardList,
    keywords: 'tao bo tieu chi thang diem cham diem dieu kien danh gia rubric',
    requiredCreateResource: 'CRITERIA',
  },
  {
    id: 'create-template',
    title: 'Tạo mẫu biểu',
    shortTitle: 'Mẫu biểu',
    description: 'Soạn mẫu đơn đăng ký hoặc kế hoạch học tập',
    href: '/dashboard/templates/new?type=ADMISSION_FORM',
    icon: FileText,
    keywords: 'tao mau bieu mau don dang ky xet tuyen form',
    requiredCreateResource: 'CRITERIA',
    requiredUpdateResource: 'CRITERIA',
  },
];

export const EXTRA_SEARCH_ACTIONS: StartHubItem[] = [
  {
    id: 'create-study-plan-template',
    title: 'Tạo mẫu kế hoạch học tập',
    description: 'Soạn biểu mẫu kế hoạch học tập cho sinh viên',
    href: '/dashboard/templates/new?type=STUDENT_DECLARATION',
    icon: FileText,
    keywords: 'tao mau ke hoach hoc tap khht khai bao sinh vien',
    requiredCreateResource: 'CRITERIA',
    requiredUpdateResource: 'CRITERIA',
  },
  {
    id: 'create-criteria-template',
    title: 'Tạo mẫu tiêu chí',
    description: 'Đóng gói mẫu tiêu chí dùng chung trong thư viện',
    href: '/dashboard/templates/new?type=CRITERIA',
    icon: ClipboardList,
    keywords: 'tao mau tieu chi chuan thu vien',
    requiredCreateResource: 'CRITERIA',
    requiredUpdateResource: 'CRITERIA',
  },
];

export const MODULE_ITEMS: StartHubItem[] = [
  {
    id: 'programs',
    title: 'Danh sách chương trình',
    shortTitle: 'Chương trình',
    description: 'Chương trình, lớp học và danh sách sinh viên KSTN',
    href: '/dashboard/programs',
    icon: LayoutGrid,
    keywords: 'chuong trinh lop hoc sinh vien kstn danh sach',
  },
  {
    id: 'admission-cycles',
    title: 'Đợt xét duyệt',
    shortTitle: 'Đợt xét duyệt',
    description: 'Theo dõi hồ sơ ứng viên và kết quả các đợt xét',
    href: '/dashboard/admission-cycles',
    icon: CalendarDays,
    keywords: 'dot xet duyet tuyen sinh ho so ung vien ket qua',
  },
  {
    id: 'scoring',
    title: 'Tiêu chí đánh giá',
    shortTitle: 'Tiêu chí',
    description: 'Thang điểm chấm hồ sơ và điều kiện xét duyệt',
    href: '/dashboard/scoring',
    icon: ClipboardList,
    keywords: 'tieu chi danh gia cham diem thang diem rubric',
  },
  {
    id: 'reviewer-assignments',
    title: 'Phân công chấm duyệt',
    shortTitle: 'Phân công chấm',
    description: 'Sắp xếp giảng viên tham gia chấm và thẩm định hồ sơ',
    href: '/dashboard/reviewer-assignments',
    icon: UserCheck,
    keywords: 'phan cong cham duyet giang vien can bo giam khao review',
  },
  {
    id: 'templates',
    title: 'Thư viện mẫu',
    shortTitle: 'Thư viện mẫu',
    description: 'Mẫu đơn đăng ký, kế hoạch học tập và tiêu chí mẫu',
    href: '/dashboard/templates',
    icon: BookOpen,
    keywords: 'thu vien mau bieu don ke hoach hoc tap khht form template',
  },
  {
    id: 'users',
    title: 'Tài khoản',
    shortTitle: 'Tài khoản',
    description: 'Danh sách người dùng, giảng viên, sinh viên và cấp quyền',
    href: '/dashboard/users',
    icon: Users,
    keywords: 'tai khoan nguoi dung sinh vien giang vien can bo',
  },
  {
    id: 'final-results',
    title: 'Phê duyệt',
    shortTitle: 'Phê duyệt',
    description: 'Danh sách trúng tuyển, phê duyệt và công bố kết quả',
    href: '/dashboard/final-results',
    icon: Award,
    keywords: 'ket qua xet tuyen trung tuyen dau to trinh phe duyet cong bo',
  },
  {
    id: 'faculties',
    title: 'Quản lý khoa',
    shortTitle: 'Khoa',
    description: 'Thông tin các khoa và nhân sự phụ trách',
    href: '/dashboard/departments/faculties',
    icon: Building2,
    keywords: 'khoa don vi co cau to chuc nhan su',
  },
  {
    id: 'majors',
    title: 'Quản lý ngành',
    shortTitle: 'Ngành đào tạo',
    description: 'Danh sách ngành đào tạo và giảng viên theo ngành',
    href: '/dashboard/departments/majors',
    icon: GraduationCap,
    keywords: 'nganh dao tao chuyen nganh giang vien',
  },
  {
    id: 'students',
    title: 'Quản lý sinh viên',
    shortTitle: 'Sinh viên',
    description: 'Danh sách sinh viên theo khoa, ngành và nhập xuất Excel',
    href: '/dashboard/departments/students',
    icon: UsersRound,
    keywords: 'sinh vien mssv danh sach sinh vien nhap xuat excel theo nganh',
  },
  {
    id: 'coordinators',
    title: 'Điều phối viên',
    shortTitle: 'Điều phối viên',
    description: 'Cán bộ điều phối phụ trách chương trình KSTN',
    href: '/dashboard/coordinators',
    icon: UserCheck,
    keywords: 'dieu phoi vien can bo phu trach chuong trinh',
  },
  {
    id: 'permissions',
    title: 'Vai trò & quyền',
    shortTitle: 'Vai trò & quyền',
    description: 'Thiết lập quyền truy cập cho từng nhóm vai trò',
    href: '/dashboard/permissions',
    icon: Lock,
    keywords: 'vai tro phan quyen rbac nhom quyen',
  },
  {
    id: 'calendar',
    title: 'Lịch công việc',
    shortTitle: 'Lịch',
    description: 'Xem lịch các đợt xét tuyển và nhắc việc cá nhân',
    href: '/dashboard/calendar',
    icon: CalendarDays,
    keywords: 'lich cong viec moc thoi gian han nop nhac viec',
  },
  {
    id: 'system-config',
    title: 'Thông tin hệ thống',
    shortTitle: 'Thông tin chung',
    description: 'Thông tin cổng, thông báo chung và cài đặt vận hành',
    href: '/dashboard/system-config',
    icon: Info,
    keywords: 'thong tin he thong cau hinh van hanh thong bao chung',
  },
  {
    id: 'assistant-config',
    title: 'Trợ lý ảo',
    shortTitle: 'Trợ lý ảo',
    description: 'Tài liệu hướng dẫn và cấu hình trợ lý AI',
    href: '/dashboard/system-config/assistant',
    icon: Bot,
    keywords: 'tro ly ao ai chatbot huong dan bot',
  },
  {
    id: 'appearance',
    title: 'Giao diện & màu sắc',
    shortTitle: 'Giao diện',
    description: 'Đổi màu chủ đạo, phông chữ và chế độ sáng tối',
    href: '/dashboard/system-config/appearance',
    icon: Palette,
    keywords: 'giao dien mau sac phong chu che do sang toi dark light theme',
  },
  {
    id: 'seo-config',
    title: 'Cấu hình SEO',
    shortTitle: 'Cấu hình SEO',
    description: 'Tiêu đề, mô tả và hình ảnh khi chia sẻ liên kết',
    href: '/dashboard/seo-config',
    icon: Globe,
    keywords: 'seo metadata tieu de mo ta chia se lien ket',
  },
];

export const SEARCH_ONLY_ITEMS: StartHubItem[] = [
  {
    id: 'notifications-center',
    title: 'Trung tâm thông báo',
    description: 'Xem toàn bộ thông báo và cập nhật mới',
    href: '/dashboard/notifications',
    icon: Bell,
    keywords: 'thong bao tin moi cap nhat chua doc lich su',
  },
  {
    id: 'profile-settings',
    title: 'Hồ sơ cá nhân & mật khẩu',
    description: 'Xem thông tin tài khoản, ảnh đại diện và đổi mật khẩu',
    href: '/dashboard/profile',
    icon: User,
    keywords:
      'ho so ca nhan trang ca nhan tai khoan cua toi doi mat khau mat khau password mk anh dai dien avatar',
  },
];

export const PREFERRED_DOCK_IDS = [
  'programs',
  'admission-cycles',
  'final-results',
  'scoring',
  'reviewer-assignments',
  'templates',
  'students',
  'users',
  'calendar',
] as const;

export const APPROVER_PREFERRED_DOCK_IDS = [
  'final-results',
  'admission-cycles',
  'programs',
  'scoring',
  'reviewer-assignments',
  'templates',
  'students',
  'calendar',
  'users',
] as const;

export function selectDockModules(
  permittedModules: readonly StartHubItem[],
  maxCount = 9,
  prioritizeApprovals = false,
): StartHubItem[] {
  const preferredIds = prioritizeApprovals ? APPROVER_PREFERRED_DOCK_IDS : PREFERRED_DOCK_IDS;
  const byId = new Map(permittedModules.map((item) => [item.id, item]));
  const picked: StartHubItem[] = [];
  for (const id of preferredIds) {
    const found = byId.get(id);
    if (found && picked.length < maxCount) {
      picked.push(found);
    }
  }
  if (picked.length < maxCount) {
    const pickedIds = new Set(picked.map((item) => item.id));
    for (const item of permittedModules) {
      if (!pickedIds.has(item.id) && picked.length < maxCount) {
        picked.push(item);
      }
    }
  }
  return picked;
}

export function filterPermittedStartHubItems(
  items: readonly StartHubItem[],
  canAccessPath: (pathname: string) => boolean,
  canCreate: (resource: string) => boolean,
  canUpdate: (resource: string) => boolean,
): StartHubItem[] {
  return items.filter((item) => {
    const pathname = item.href.split('?')[0];
    if (!canAccessPath(pathname)) {
      return false;
    }
    if (item.requiredCreateResource && !canCreate(item.requiredCreateResource)) {
      return false;
    }
    if (item.requiredUpdateResource && !canUpdate(item.requiredUpdateResource)) {
      return false;
    }
    return true;
  });
}

const SYSTEM_ADMIN_TITLES = new Set([
  'he thong',
  'quan tri he thong',
  'admin',
  'administrator',
  'system admin',
  'super admin',
]);

const ROLE_NAME_PREFIXES = ['quan tri', 'ban giam hieu', 'phong ', 'khoa ', 'bo mon '];

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim();
}

export type TimeOfDayPeriod = 'morning' | 'afternoon' | 'evening';

export function getTimePeriod(date: Date): TimeOfDayPeriod {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) {
    return 'morning';
  }
  if (hour >= 12 && hour < 18) {
    return 'afternoon';
  }
  return 'evening';
}

export function getTimeGreeting(date: Date): string {
  const period = getTimePeriod(date);
  if (period === 'morning') {
    return 'Chào buổi sáng';
  }
  if (period === 'afternoon') {
    return 'Chào buổi chiều';
  }
  return 'Chào buổi tối';
}

export function formatGreetingName(fullName?: string | null): string {
  const trimmed = fullName?.trim();
  if (!trimmed) {
    return 'bạn';
  }
  const normalized = normalizeSearchText(trimmed);
  if (SYSTEM_ADMIN_TITLES.has(normalized)) {
    return 'Quản trị viên';
  }
  if (ROLE_NAME_PREFIXES.some((prefix) => normalized.startsWith(prefix))) {
    return trimmed;
  }
  const parts = trimmed.split(/\s+/);
  return parts.length >= 2 ? parts.slice(-2).join(' ') : parts[0];
}

export function formatVietnameseDate(date: Date): string {
  const dayNames = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const dayLabel = dayNames[date.getDay()] ?? '';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dayLabel}, ${dd}/${mm}/${yyyy}`;
}

export function formatClockTime(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${min}`;
}

export interface ActiveCyclesSummary {
  count: number;
  label: string;
  href: string;
}

export function summarizeActiveCycles(
  cycles: AdmissionCycle[],
  now: Date,
): ActiveCyclesSummary | null {
  const active = cycles.filter((cycle) => cycle.status === 'IN_PROGRESS');
  if (active.length === 0) {
    return null;
  }

  const nowMs = now.getTime();
  let nearestAppDays: number | null = null;
  let nearestReviewDays: number | null = null;

  for (const cycle of active) {
    const appEndMs = Date.parse(cycle.applicationEndAt);
    if (!Number.isNaN(appEndMs) && appEndMs >= nowMs && !cycle.intakePaused) {
      const days = Math.ceil((appEndMs - nowMs) / 86_400_000);
      if (nearestAppDays === null || days < nearestAppDays) {
        nearestAppDays = days;
      }
    }
    const reviewEndMs = Date.parse(cycle.reviewEndAt);
    if (!Number.isNaN(reviewEndMs) && reviewEndMs >= nowMs) {
      const days = Math.ceil((reviewEndMs - nowMs) / 86_400_000);
      if (nearestReviewDays === null || days < nearestReviewDays) {
        nearestReviewDays = days;
      }
    }
  }

  const countLabel = `${active.length} đợt đang diễn ra`;
  let suffix = '';
  if (nearestAppDays !== null) {
    suffix =
      nearestAppDays <= 1
        ? ' · hôm nay hết hạn nhận hồ sơ'
        : ` · còn ${nearestAppDays} ngày nhận hồ sơ`;
  } else if (nearestReviewDays !== null) {
    suffix =
      nearestReviewDays <= 1
        ? ' · hôm nay hết hạn chấm duyệt'
        : ` · đang chấm duyệt (còn ${nearestReviewDays} ngày)`;
  }

  const href =
    active.length === 1
      ? `/dashboard/admission-cycles/${encodeURIComponent(active[0].id)}`
      : '/dashboard/admission-cycles';

  return {
    count: active.length,
    label: `${countLabel}${suffix}`,
    href,
  };
}
