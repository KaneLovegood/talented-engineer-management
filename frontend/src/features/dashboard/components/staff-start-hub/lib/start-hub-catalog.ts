import {
  BookOpen,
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
  UserCheck,
  Users,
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
    description: 'Khởi tạo chương trình đào tạo KSTN mới',
    href: '/dashboard/programs/new',
    icon: Plus,
    keywords: 'tao chuong trinh moi kstn',
    requiredCreateResource: 'PROGRAM',
  },
  {
    id: 'create-cycle',
    title: 'Tạo đợt xét tuyển',
    description: 'Mở đợt tuyển sinh, xét chuyển tiếp hoặc tốt nghiệp',
    href: '/dashboard/admission-cycles/new',
    icon: CalendarPlus,
    keywords: 'tao dot xet tuyen duyet moi',
    requiredCreateResource: 'PROGRAM_CYCLE',
  },
  {
    id: 'create-scoring',
    title: 'Tạo bộ tiêu chí',
    description: 'Thiết lập bộ tiêu chí đánh giá hồ sơ',
    href: '/dashboard/scoring?action=create&templateKind=ADMISSION',
    icon: ClipboardList,
    keywords: 'tao bo tieu chi danh gia cham diem',
    requiredCreateResource: 'CRITERIA',
  },
  {
    id: 'create-template',
    title: 'Tạo mẫu biểu',
    description: 'Soạn mẫu đơn đăng ký hoặc mẫu kế hoạch học tập',
    href: '/dashboard/templates/new?type=ADMISSION_FORM',
    icon: FileText,
    keywords: 'tao mau bieu don ke hoach hoc tap',
    requiredCreateResource: 'CRITERIA',
    requiredUpdateResource: 'CRITERIA',
  },
];

export const MODULE_ITEMS: StartHubItem[] = [
  {
    id: 'programs',
    title: 'Danh sách chương trình',
    shortTitle: 'Chương trình',
    description: 'Quản lý chương trình, lớp KSTN và danh sách sinh viên',
    href: '/dashboard/programs',
    icon: LayoutGrid,
    keywords: 'chuong trinh lop sinh vien kstn',
  },
  {
    id: 'admission-cycles',
    title: 'Đợt xét duyệt',
    shortTitle: 'Đợt xét duyệt',
    description: 'Theo dõi, thẩm định hồ sơ và kết quả các đợt xét',
    href: '/dashboard/admission-cycles',
    icon: CalendarDays,
    keywords: 'dot xet duyet tuyen sinh ho so ung vien',
  },
  {
    id: 'scoring',
    title: 'Tiêu chí đánh giá',
    shortTitle: 'Tiêu chí',
    description: 'Bộ tiêu chí chấm điểm và điều kiện xét duyệt',
    href: '/dashboard/scoring',
    icon: ClipboardList,
    keywords: 'tieu chi danh gia cham diem thang diem',
  },
  {
    id: 'templates',
    title: 'Thư viện mẫu',
    shortTitle: 'Thư viện mẫu',
    description: 'Quản lý mẫu đơn, kế hoạch học tập và tiêu chí chuẩn',
    href: '/dashboard/templates',
    icon: BookOpen,
    keywords: 'thu vien mau bieu form template',
  },
  {
    id: 'reviewer-assignments',
    title: 'Phân công chấm duyệt',
    shortTitle: 'Phân công',
    description: 'Điều phối cán bộ tham gia thẩm định hồ sơ',
    href: '/dashboard/reviewer-assignments',
    icon: UserCheck,
    keywords: 'phan cong cham duyet can bo review',
  },
  {
    id: 'faculties',
    title: 'Quản lý khoa',
    shortTitle: 'Khoa',
    description: 'Danh mục đơn vị khoa và điều phối viên phụ trách',
    href: '/dashboard/departments/faculties',
    icon: Building2,
    keywords: 'khoa don vi co cau to chuc',
  },
  {
    id: 'majors',
    title: 'Quản lý ngành',
    shortTitle: 'Ngành',
    description: 'Danh mục ngành đào tạo thuộc các khoa',
    href: '/dashboard/departments/majors',
    icon: GraduationCap,
    keywords: 'nganh dao tao chuyen nganh',
  },
  {
    id: 'users',
    title: 'Tài khoản',
    shortTitle: 'Tài khoản',
    description: 'Quản lý người dùng và phân quyền truy cập',
    href: '/dashboard/users',
    icon: Users,
    keywords: 'tai khoan nguoi dung sinh vien giang vien',
  },
  {
    id: 'permissions',
    title: 'Cấu hình vai trò',
    shortTitle: 'Vai trò',
    description: 'Thiết lập ma trận quyền cho từng vai trò hệ thống',
    href: '/dashboard/permissions',
    icon: Lock,
    keywords: 'vai tro phan quyen rbac',
  },
  {
    id: 'system-config',
    title: 'Thông tin hệ thống',
    shortTitle: 'Hệ thống',
    description: 'Cài đặt thông số chung và cấu hình vận hành',
    href: '/dashboard/system-config',
    icon: Info,
    keywords: 'thong tin he thong cau hinh',
  },
  {
    id: 'appearance',
    title: 'Tùy chỉnh giao diện',
    shortTitle: 'Giao diện',
    description: 'Đổi bảng màu chủ đạo, nền và chế độ hiển thị',
    href: '/dashboard/system-config/appearance',
    icon: Palette,
    keywords: 'giao dien mau sac theme dark light',
  },
  {
    id: 'seo-config',
    title: 'Quản lý SEO',
    shortTitle: 'SEO',
    description: 'Thiết lập tiêu đề, mô tả và metadata trang',
    href: '/dashboard/seo-config',
    icon: Globe,
    keywords: 'seo metadata tieu de mo ta',
  },
];

export const PREFERRED_DOCK_IDS = [
  'programs',
  'admission-cycles',
  'scoring',
  'reviewer-assignments',
  'templates',
  'users',
] as const;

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

export function getTimeGreeting(date: Date): string {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) {
    return 'Chào buổi sáng';
  }
  if (hour >= 12 && hour < 18) {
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
        ? ' · Hạn nộp kết thúc hôm nay'
        : ` · Hạn nộp gần nhất còn ${nearestAppDays} ngày`;
  } else if (nearestReviewDays !== null) {
    suffix =
      nearestReviewDays <= 1
        ? ' · Đang thẩm định (hạn hôm nay)'
        : ` · Đang thẩm định (còn ${nearestReviewDays} ngày)`;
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
