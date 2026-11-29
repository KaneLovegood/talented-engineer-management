import type { DrivePillTab } from '@/components/ui/drive-toolbar';
import type { RoleCode } from '@/features/auth/types/auth.types';
import type { User, UserStatus } from '@/features/users/types/users.types';

export const ORDERED_ROLES: RoleCode[] = [
  'SYSTEM_ADMINISTRATOR',
  'SCHOOL_LEADERSHIP',
  'ACADEMIC_AFFAIRS_REPRESENTATIVE',
  'FACULTY_ADMINISTRATOR',
  'FACULTY_LEADERSHIP_REPRESENTATIVE',
  'KSTN_PROGRAM_COORDINATOR',
  'MAJOR_HEAD',
  'STUDENT',
];

export type UserStatusTab = UserStatus | 'ALL';

export type UserSortField = 'code' | 'name' | 'role' | 'status';

export const USER_STATUS_TABS: ReadonlyArray<DrivePillTab<UserStatusTab>> = [
  { dotColor: null, key: 'ALL', label: 'Tất cả' },
  { dotColor: 'bg-emerald-500', key: 'ACTIVE', label: 'Đang hoạt động' },
  { dotColor: 'bg-slate-400', key: 'DISABLED', label: 'Đã khóa' },
];

export const USER_EMPTY_STATE_TITLES: Record<UserStatusTab, string> = {
  ACTIVE: 'Chưa có tài khoản đang hoạt động nào',
  ALL: 'Chưa có tài khoản nào',
  BUSY: 'Chưa có tài khoản đang bận nào',
  DISABLED: 'Chưa có tài khoản bị khóa nào',
};

export function getUserStatusMeta(status: UserStatus) {
  switch (status) {
    case 'ACTIVE':
      return {
        badgeClass: 'border-emerald-200/90 bg-emerald-50 text-emerald-800',
        dotClass: 'bg-emerald-500',
        label: 'Đang hoạt động',
      };
    case 'BUSY':
      return {
        badgeClass: 'border-amber-200/90 bg-amber-50 text-amber-800',
        dotClass: 'bg-amber-500',
        label: 'Đang bận',
      };
    case 'DISABLED':
    default:
      return {
        badgeClass: 'border-slate-200/90 bg-slate-100 text-slate-700',
        dotClass: 'bg-slate-400',
        label: 'Đã khóa',
      };
  }
}

export function getUserSortTooltip(
  field: UserSortField,
  label: string,
  currentField: UserSortField,
  currentDirection: 'asc' | 'desc',
): string {
  if (currentField === field) {
    return currentDirection === 'asc'
      ? `Đang sắp xếp theo ${label} tăng dần. Nhấp để chuyển sang giảm dần.`
      : `Đang sắp xếp theo ${label} giảm dần. Nhấp để chuyển sang tăng dần.`;
  }
  return `Sắp xếp theo ${label}`;
}

export interface UserScopeDisplay {
  isUniversityWide: boolean;
  primary: string;
  secondary: string | null;
  summary: string;
  tooltipItems: string[];
}

export function formatUserScopeDisplay(
  user: User,
  facultyNameMap: Map<string, string>,
  majorNameMap: Map<string, string>,
): UserScopeDisplay {
  const faculties = (user.facultyCodes ?? []).map((code) => {
    const name = facultyNameMap.get(code);
    if (!name) {
      return `Khoa ${code}`;
    }
    return name.startsWith('Khoa') ? name : `Khoa ${name}`;
  });

  const majors = (user.majorCodes ?? []).map((code) => {
    const name = majorNameMap.get(code);
    return name ?? `Ngành ${code}`;
  });

  const programLabel = user.programIds?.length ? `${user.programIds.length} CT KSTN` : null;
  const tooltipItems = [...faculties, ...majors, ...(programLabel ? [programLabel] : [])];

  if (faculties.length === 0 && majors.length === 0 && !programLabel) {
    return {
      isUniversityWide: true,
      primary: 'Toàn trường',
      secondary: null,
      summary: 'Toàn trường',
      tooltipItems: ['Toàn trường'],
    };
  }

  let primary = 'Toàn trường';
  let secondary: string | null = null;

  if (majors.length > 0) {
    primary = majors.length > 1 ? `${majors[0]} (+${majors.length - 1})` : majors[0];
    let facultySummary: string | null = faculties[0] ?? null;
    if (faculties.length > 1) {
      facultySummary = `${faculties[0]} (+${faculties.length - 1})`;
    }
    const secondaryParts = [facultySummary, programLabel].filter((part): part is string =>
      Boolean(part),
    );
    secondary = secondaryParts.length > 0 ? secondaryParts.join(' · ') : null;
  } else if (faculties.length > 0) {
    primary = faculties.length > 1 ? `${faculties[0]} (+${faculties.length - 1})` : faculties[0];
    secondary = programLabel;
  } else if (programLabel) {
    primary = programLabel;
  }

  return {
    isUniversityWide: false,
    primary,
    secondary,
    summary: secondary ? `${primary} · ${secondary}` : primary,
    tooltipItems,
  };
}
