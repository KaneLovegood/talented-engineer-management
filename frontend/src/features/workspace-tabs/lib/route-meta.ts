import {
  Award,
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  CalendarPlus,
  CalendarRange,
  ClipboardList,
  FileBadge,
  FileCheck,
  FileText,
  FileUser,
  Globe,
  GraduationCap,
  House,
  Info,
  LayoutGrid,
  Lock,
  type LucideIcon,
  Palette,
  User,
  UserCheck,
  Users,
  UsersRound,
} from 'lucide-react';

import type { WorkspaceFormKey, WorkspacePersistedState, WorkspaceTab } from '../types';

export interface WorkspaceRouteMeta {
  title: string;
  iconKey: string;
  formKey: WorkspaceFormKey | null;
}

const ICON_MAP: Record<string, LucideIcon> = {
  award: Award,
  bell: Bell,
  'book-open': BookOpen,
  'building-2': Building2,
  'calendar-days': CalendarDays,
  'calendar-plus': CalendarPlus,
  'calendar-range': CalendarRange,
  'clipboard-list': ClipboardList,
  'file-badge': FileBadge,
  'file-check': FileCheck,
  'file-text': FileText,
  'file-user': FileUser,
  globe: Globe,
  'graduation-cap': GraduationCap,
  house: House,
  info: Info,
  'layout-grid': LayoutGrid,
  lock: Lock,
  palette: Palette,
  user: User,
  'user-check': UserCheck,
  users: Users,
  'users-round': UsersRound,
};

const EXACT_ROUTE_META: Record<string, WorkspaceRouteMeta> = {
  '/dashboard': { title: 'Trang chủ', iconKey: 'house', formKey: null },
  '/dashboard/programs': { title: 'Danh sách chương trình', iconKey: 'layout-grid', formKey: null },
  '/dashboard/programs/new': {
    title: 'Tạo chương trình',
    iconKey: 'graduation-cap',
    formKey: 'program-create',
  },
  '/dashboard/admission-cycles': {
    title: 'Đợt xét duyệt',
    iconKey: 'calendar-days',
    formKey: null,
  },
  '/dashboard/admission-cycles/new': {
    title: 'Tạo đợt xét tuyển',
    iconKey: 'calendar-plus',
    formKey: 'admission-cycle-create',
  },
  '/dashboard/final-results': {
    title: 'Phê duyệt',
    iconKey: 'file-check',
    formKey: null,
  },
  '/dashboard/scoring': { title: 'Tiêu chí đánh giá', iconKey: 'clipboard-list', formKey: null },
  '/dashboard/templates': { title: 'Thư viện mẫu', iconKey: 'book-open', formKey: null },
  '/dashboard/templates/new': {
    title: 'Tạo mẫu mới',
    iconKey: 'file-text',
    formKey: 'template-create',
  },
  '/dashboard/departments/faculties': {
    title: 'Quản lý khoa',
    iconKey: 'building-2',
    formKey: null,
  },
  '/dashboard/departments/majors': {
    title: 'Quản lý ngành',
    iconKey: 'graduation-cap',
    formKey: null,
  },
  '/dashboard/departments/students': {
    title: 'Quản lý sinh viên',
    iconKey: 'users-round',
    formKey: null,
  },
  '/dashboard/departments': { title: 'Cơ cấu tổ chức', iconKey: 'building-2', formKey: null },
  '/dashboard/system-config/appearance': {
    title: 'Tùy chỉnh giao diện',
    iconKey: 'palette',
    formKey: null,
  },
  '/dashboard/system-config/assistant': {
    title: 'Cấu hình Trợ lý ảo',
    iconKey: 'info',
    formKey: 'assistant-config-edit',
  },
  '/dashboard/system-config': {
    title: 'Thông tin hệ thống',
    iconKey: 'info',
    formKey: 'system-config-edit',
  },
  '/dashboard/seo-config': {
    title: 'Quản lý SEO',
    iconKey: 'globe',
    formKey: 'seo-config-edit',
  },
  '/dashboard/users': { title: 'Tài khoản', iconKey: 'users', formKey: null },
  '/dashboard/permissions': {
    title: 'Cấu hình vai trò',
    iconKey: 'lock',
    formKey: 'permissions-edit',
  },
  '/dashboard/cycles': { title: 'Đợt xét tuyển', iconKey: 'calendar-range', formKey: null },
  '/dashboard/applications': { title: 'Hồ sơ xét tuyển', iconKey: 'file-user', formKey: null },
  '/dashboard/achievements/declare': {
    title: 'Khai báo thành tích',
    iconKey: 'file-badge',
    formKey: null,
  },
  '/dashboard/achievements': { title: 'Thành tích cá nhân', iconKey: 'file-badge', formKey: null },
  '/dashboard/my-class/members': {
    title: 'Thành viên lớp',
    iconKey: 'users-round',
    formKey: null,
  },
  '/dashboard/my-class': { title: 'Lớp của tôi', iconKey: 'users-round', formKey: null },
  '/dashboard/profile': { title: 'Trang cá nhân', iconKey: 'user', formKey: null },
  '/dashboard/settings': { title: 'Trang cá nhân', iconKey: 'user', formKey: null },
  '/dashboard/notifications': { title: 'Thông báo', iconKey: 'bell', formKey: null },
  '/dashboard/calendar': { title: 'Lịch', iconKey: 'calendar-days', formKey: null },
  '/dashboard/coordinators': { title: 'Điều phối viên', iconKey: 'user-check', formKey: null },
  '/dashboard/reviewer-assignments': {
    title: 'Phân công chấm duyệt',
    iconKey: 'user-check',
    formKey: null,
  },
};

const DYNAMIC_ROUTE_META: Array<{ pattern: RegExp; meta: WorkspaceRouteMeta }> = [
  {
    pattern: /^\/dashboard\/final-results\/[^/]+$/,
    meta: { title: 'Chi tiết phê duyệt', iconKey: 'file-check', formKey: null },
  },
  {
    pattern: /^\/dashboard\/programs\/[^/]+\/classes\/[^/]+\/students\/[^/]+$/,
    meta: { title: 'Hồ sơ sinh viên', iconKey: 'user', formKey: null },
  },
  {
    pattern: /^\/dashboard\/programs\/[^/]+\/classes\/[^/]+$/,
    meta: { title: 'Chi tiết lớp học', iconKey: 'users-round', formKey: null },
  },
  {
    pattern: /^\/dashboard\/programs\/[^/]+$/,
    meta: { title: 'Chi tiết chương trình', iconKey: 'graduation-cap', formKey: 'program-edit' },
  },
  {
    pattern: /^\/dashboard\/admission-cycles\/[^/]+\/edit$/,
    meta: {
      title: 'Chỉnh sửa đợt xét tuyển',
      iconKey: 'calendar-days',
      formKey: 'admission-cycle-edit',
    },
  },
  {
    pattern: /^\/dashboard\/admission-cycles\/[^/]+\/applications\/[^/]+$/,
    meta: { title: 'Chi tiết hồ sơ xét tuyển', iconKey: 'file-user', formKey: null },
  },
  {
    pattern: /^\/dashboard\/admission-cycles\/[^/]+\/applications$/,
    meta: { title: 'Hồ sơ trong đợt', iconKey: 'file-user', formKey: null },
  },
  {
    pattern: /^\/dashboard\/admission-cycles\/[^/]+$/,
    meta: {
      title: 'Chi tiết đợt xét duyệt',
      iconKey: 'calendar-days',
      formKey: 'admission-cycle-edit',
    },
  },
  {
    pattern: /^\/dashboard\/achievements\/[^/]+\/edit$/,
    meta: { title: 'Chỉnh sửa thành tích', iconKey: 'file-badge', formKey: null },
  },
  {
    pattern: /^\/dashboard\/achievements\/[^/]+$/,
    meta: { title: 'Chi tiết thành tích', iconKey: 'file-badge', formKey: null },
  },
];

const TEMPLATE_TYPE_TITLES: Record<string, string> = {
  ADMISSION_FORM: 'Tạo mẫu đơn xét tuyển',
  STUDENT_DECLARATION: 'Tạo mẫu kế hoạch học tập',
  CRITERIA: 'Tạo mẫu tiêu chí',
};

function parseHref(href: string): { pathname: string; params: URLSearchParams } {
  const safeHref = href?.trim() || '/dashboard';
  const [rawPath, rawQuery = ''] = safeHref.split('?');
  const pathname = rawPath.length > 1 && rawPath.endsWith('/') ? rawPath.slice(0, -1) : rawPath;
  return { pathname, params: new URLSearchParams(rawQuery) };
}

/** Resolves Vietnamese title, sidebar icon key, and form draft key for a dashboard href. */
export function resolveWorkspaceRouteMeta(href: string): WorkspaceRouteMeta {
  const { pathname, params } = parseHref(href);

  if (pathname === '/dashboard/scoring') {
    const action = params.get('action');
    if (action === 'create') {
      return {
        title: 'Tạo bộ tiêu chí',
        iconKey: 'clipboard-list',
        formKey: 'scoring-ruleset-create',
      };
    }
    if (action === 'manage') {
      return {
        title: 'Chi tiết bộ tiêu chí',
        iconKey: 'clipboard-list',
        formKey: 'scoring-ruleset-edit',
      };
    }
    if (action === 'reuse') {
      return { title: 'Tái sử dụng tiêu chí', iconKey: 'clipboard-list', formKey: null };
    }
  }

  if (pathname === '/dashboard/templates' && params.get('editId')) {
    return {
      title: params.get('mode') === 'edit' ? 'Chỉnh sửa mẫu' : 'Chi tiết mẫu',
      iconKey: 'file-text',
      formKey: 'template-edit',
    };
  }

  if (pathname === '/dashboard/templates/new') {
    const templateType = params.get('type') ?? '';
    return {
      title: TEMPLATE_TYPE_TITLES[templateType] ?? 'Tạo mẫu mới',
      iconKey: 'file-text',
      formKey: 'template-create',
    };
  }

  const exactMatch = EXACT_ROUTE_META[pathname];
  if (exactMatch) {
    return exactMatch;
  }

  for (const entry of DYNAMIC_ROUTE_META) {
    if (entry.pattern.test(pathname)) {
      return entry.meta;
    }
  }

  return { title: 'Bảng điều khiển', iconKey: 'layout-grid', formKey: null };
}

/** Returns the active draft formKey associated with the given href, or null if not a draft form. */
export function resolveFormKeyFromHref(href: string): WorkspaceFormKey | null {
  return resolveWorkspaceRouteMeta(href).formKey;
}

/** Returns true only when the tab's current route has a saved draft for that form. */
export function hasActiveDraftForTab(
  tab: WorkspaceTab,
  drafts: WorkspacePersistedState['drafts'],
): boolean {
  const formKey = resolveFormKeyFromHref(tab.href);
  if (!formKey) {
    return false;
  }
  return drafts[tab.id]?.[formKey] !== undefined;
}

/** Resolves a Lucide icon component from a stored iconKey. */
export function getWorkspaceIcon(iconKey: string): LucideIcon {
  return ICON_MAP[iconKey] ?? LayoutGrid;
}
