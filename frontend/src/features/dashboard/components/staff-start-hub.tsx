'use client';

import {
  BookOpen,
  Building2,
  CalendarDays,
  CalendarPlus,
  ChevronRight,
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
  Search,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';

import { DriveSheetMain, IconTile } from '@/components/ui/drive-surface';
import { clearCycleCreateDraft } from '@/features/admission-cycles/components/admission-cycle-create/hooks/use-cycle-create-draft';
import { canAccessDashboardPath } from '@/features/auth/authorization';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { MAX_WORKSPACE_TABS } from '@/features/workspace-tabs/types';
import { useWorkspaceTabsStore } from '@/features/workspace-tabs/workspace-tabs.store';
import { notification } from '@/lib/notification';

interface StartHubItem {
  id: string;
  title: string;
  description: string;
  href: string;
  icon: LucideIcon;
  keywords: string;
  requiredCreateResource?: string;
  requiredUpdateResource?: string;
}

const QUICK_ACTIONS: StartHubItem[] = [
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

const MODULE_ITEMS: StartHubItem[] = [
  {
    id: 'programs',
    title: 'Danh sách chương trình',
    description: 'Quản lý chương trình, lớp KSTN và danh sách sinh viên',
    href: '/dashboard/programs',
    icon: LayoutGrid,
    keywords: 'chuong trinh lop sinh vien kstn',
  },
  {
    id: 'admission-cycles',
    title: 'Đợt xét duyệt',
    description: 'Theo dõi, thẩm định hồ sơ và kết quả các đợt xét',
    href: '/dashboard/admission-cycles',
    icon: CalendarDays,
    keywords: 'dot xet duyet tuyen sinh ho so ung vien',
  },
  {
    id: 'scoring',
    title: 'Tiêu chí đánh giá',
    description: 'Bộ tiêu chí chấm điểm và điều kiện xét duyệt',
    href: '/dashboard/scoring',
    icon: ClipboardList,
    keywords: 'tieu chi danh gia cham diem thang diem',
  },
  {
    id: 'templates',
    title: 'Thư viện mẫu',
    description: 'Quản lý mẫu đơn, kế hoạch học tập và tiêu chí chuẩn',
    href: '/dashboard/templates',
    icon: BookOpen,
    keywords: 'thu vien mau bieu form template',
  },
  {
    id: 'reviewer-assignments',
    title: 'Phân công chấm duyệt',
    description: 'Điều phối cán bộ tham gia thẩm định hồ sơ',
    href: '/dashboard/reviewer-assignments',
    icon: UserCheck,
    keywords: 'phan cong cham duyet can bo review',
  },
  {
    id: 'faculties',
    title: 'Quản lý khoa',
    description: 'Danh mục đơn vị khoa và điều phối viên phụ trách',
    href: '/dashboard/departments/faculties',
    icon: Building2,
    keywords: 'khoa don vi co cau to chuc',
  },
  {
    id: 'majors',
    title: 'Quản lý ngành',
    description: 'Danh mục ngành đào tạo thuộc các khoa',
    href: '/dashboard/departments/majors',
    icon: GraduationCap,
    keywords: 'nganh dao tao chuyen nganh',
  },
  {
    id: 'users',
    title: 'Tài khoản',
    description: 'Quản lý người dùng và phân quyền truy cập',
    href: '/dashboard/users',
    icon: Users,
    keywords: 'tai khoan nguoi dung sinh vien giang vien',
  },
  {
    id: 'permissions',
    title: 'Cấu hình vai trò',
    description: 'Thiết lập ma trận quyền cho từng vai trò hệ thống',
    href: '/dashboard/permissions',
    icon: Lock,
    keywords: 'vai tro phan quyen rbac',
  },
  {
    id: 'system-config',
    title: 'Thông tin hệ thống',
    description: 'Cài đặt thông số chung và cấu hình vận hành',
    href: '/dashboard/system-config',
    icon: Info,
    keywords: 'thong tin he thong cau hinh',
  },
  {
    id: 'appearance',
    title: 'Tùy chỉnh giao diện',
    description: 'Đổi bảng màu chủ đạo, nền và chế độ hiển thị',
    href: '/dashboard/system-config/appearance',
    icon: Palette,
    keywords: 'giao dien mau sac theme dark light',
  },
  {
    id: 'seo-config',
    title: 'Quản lý SEO',
    description: 'Thiết lập tiêu đề, mô tả và metadata trang',
    href: '/dashboard/seo-config',
    icon: Globe,
    keywords: 'seo metadata tieu de mo ta',
  },
];

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim();
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) {
    return 'Chào buổi sáng';
  }
  if (hour >= 12 && hour < 18) {
    return 'Chào buổi chiều';
  }
  return 'Chào buổi tối';
}

function formatDisplayName(fullName?: string | null): string {
  const trimmed = fullName?.trim();
  if (!trimmed) {
    return 'bạn';
  }
  const parts = trimmed.split(/\s+/);
  return parts.length >= 2 ? parts.slice(-2).join(' ') : parts[0];
}

/** Minimalist Chrome-New-Tab style start hub for staff, also used when opening a new workspace tab. */
export function StaffStartHub() {
  const router = useRouter();
  const { user, canCreate, canUpdate } = useRbac();
  const [query, setQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const roleCodes = user?.roleCodes ?? [];
  const permissions = user?.permissions;

  const permittedActions = useMemo(
    () =>
      QUICK_ACTIONS.filter((item) => {
        const pathname = item.href.split('?')[0];
        if (!canAccessDashboardPath(roleCodes, pathname, permissions)) {
          return false;
        }
        if (item.requiredCreateResource && !canCreate(item.requiredCreateResource)) {
          return false;
        }
        if (item.requiredUpdateResource && !canUpdate(item.requiredUpdateResource)) {
          return false;
        }
        return true;
      }),
    [canCreate, canUpdate, permissions, roleCodes],
  );

  const permittedModules = useMemo(
    () =>
      MODULE_ITEMS.filter((item) => {
        const pathname = item.href.split('?')[0];
        return canAccessDashboardPath(roleCodes, pathname, permissions);
      }),
    [permissions, roleCodes],
  );

  const normalizedQuery = normalizeSearchText(query);

  const matchesQuery = (item: StartHubItem) => {
    if (!normalizedQuery) {
      return true;
    }
    const haystack = normalizeSearchText(`${item.title} ${item.description} ${item.keywords}`);
    return haystack.includes(normalizedQuery);
  };

  const filteredActions = permittedActions.filter(matchesQuery);
  const filteredModules = permittedModules.filter(matchesQuery);
  const topMatch = filteredModules[0] ?? filteredActions[0] ?? null;

  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName;
      if (tagName === 'INPUT' || tagName === 'TEXTAREA' || target?.isContentEditable) {
        return;
      }
      event.preventDefault();
      searchInputRef.current?.focus();
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  const handleOpenHref = (href: string, inNewTab: boolean) => {
    if (!inNewTab) {
      router.push(href);
      return;
    }
    const { tabs, activeTabId, openNewTab } = useWorkspaceTabsStore.getState();
    if (tabs.length >= MAX_WORKSPACE_TABS) {
      notification.warning(`Đã đạt tối đa ${MAX_WORKSPACE_TABS} tab đang mở.`);
      return;
    }
    const created = openNewTab(href, {
      activate: true,
      openerTabId: activeTabId || null,
      insertAfterActive: true,
    });
    if (created) {
      router.push(href);
    }
  };

  return (
    <DriveSheetMain>
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-7 px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
        {/* Greeting + Quick Jump Search */}
        <section aria-labelledby="start-hub-heading" className="space-y-5">
          <div>
            <h1
              id="start-hub-heading"
              className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-neutral-100"
            >
              {getTimeGreeting()}, {formatDisplayName(user?.name)}
            </h1>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-neutral-400">
              Chọn nhanh phân hệ làm việc hoặc tác vụ khởi tạo.
            </p>
          </div>

          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-4 size-4.5 -translate-y-1/2 text-slate-400 dark:text-neutral-500"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && query) {
                  event.preventDefault();
                  setQuery('');
                } else if (event.key === 'Enter' && topMatch) {
                  event.preventDefault();
                  handleOpenHref(topMatch.href, event.ctrlKey || event.metaKey);
                }
              }}
              placeholder="Tìm nhanh chức năng, phân hệ hoặc tác vụ..."
              aria-label="Tìm nhanh chức năng"
              className="focus:border-accent focus:ring-accent/15 h-12 w-full rounded-full border border-slate-300/80 bg-white pr-16 pl-11.5 text-sm text-slate-900 shadow-2xs transition-all outline-none placeholder:text-slate-400 focus:ring-2 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 dark:placeholder:text-neutral-500"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Xóa tìm kiếm"
                className="text-fg-muted hover:text-fg absolute top-1/2 right-3.5 grid size-7 -translate-y-1/2 cursor-pointer place-items-center rounded-full transition-colors hover:bg-slate-100 dark:hover:bg-neutral-800"
              >
                <X className="size-4" />
              </button>
            ) : (
              <kbd
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-4 hidden -translate-y-1/2 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs font-medium text-slate-500 sm:inline-block dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-400"
              >
                /
              </kbd>
            )}
          </div>

          {filteredActions.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-xs font-semibold text-slate-500 dark:text-neutral-400">
                Tác vụ nhanh:
              </span>
              {filteredActions.map((action) => {
                const Icon = action.icon;
                return (
                  <Link
                    key={action.id}
                    href={action.href}
                    onClick={action.id === 'create-cycle' ? clearCycleCreateDraft : undefined}
                    className="hover:border-accent/40 hover:bg-accent-soft/40 hover:text-accent focus-visible:outline-accent inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-300/80 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition-colors focus-visible:outline-2 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
                  >
                    <Icon className="text-accent size-3.5 shrink-0" aria-hidden="true" />
                    <span>{action.title}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Module Shortcuts Grid */}
        <section aria-labelledby="start-hub-modules" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2
              id="start-hub-modules"
              className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-neutral-400"
            >
              Phân hệ chức năng
            </h2>
            <span className="hidden text-xs text-slate-400 sm:inline dark:text-neutral-500">
              Ctrl + Click để mở sang tab mới
            </span>
          </div>

          {filteredModules.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredModules.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="group bg-drive-bg/70 focus-visible:outline-accent flex items-center gap-3.5 rounded-2xl border border-slate-200/80 p-4 transition-all hover:border-slate-300 hover:bg-white hover:shadow-xs focus-visible:outline-2 dark:border-neutral-800 dark:bg-neutral-900/60 dark:hover:border-neutral-700 dark:hover:bg-neutral-900"
                  >
                    <IconTile className="size-10 rounded-xl">
                      <Icon className="size-5" />
                    </IconTile>
                    <div className="min-w-0 flex-1">
                      <p className="group-hover:text-accent truncate text-sm font-semibold text-slate-900 transition-colors dark:text-neutral-100">
                        {item.title}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-neutral-400">
                        {item.description}
                      </p>
                    </div>
                    <ChevronRight
                      aria-hidden="true"
                      className="group-hover:text-accent size-4 shrink-0 text-slate-400 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100"
                    />
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300/80 bg-slate-50/50 p-8 text-center dark:border-neutral-700 dark:bg-neutral-900/40">
              <p className="text-sm font-semibold text-slate-700 dark:text-neutral-200">
                Không tìm thấy chức năng phù hợp với &ldquo;{query.trim()}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="text-accent hover:bg-accent-soft/60 mt-3 inline-flex h-8 cursor-pointer items-center rounded-full px-3.5 text-xs font-semibold transition-colors"
              >
                Xóa tìm kiếm
              </button>
            </div>
          )}
        </section>
      </div>
    </DriveSheetMain>
  );
}
