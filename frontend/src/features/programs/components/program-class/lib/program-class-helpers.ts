import type { DriveFilterOption } from '@/components/ui/drive-filter-dropdown';
import type { CycleProposalDetail } from '@/features/admission-cycles/types/admission-cycle.types';
import type { ClassStudent } from '@/features/programs/types/programs.types';

export type ContactFilter = 'ALL' | 'HAS_EMAIL' | 'NO_EMAIL' | 'HAS_PHONE' | 'NO_PHONE';

export type ClassStudentSortColumn =
  'studentCode' | 'name' | 'institutionalEmail' | 'phone' | 'dateOfBirth';

export type SortDirection = 'asc' | 'desc';

export const CONTACT_FILTER_OPTIONS: DriveFilterOption[] = [
  { code: 'HAS_EMAIL', name: 'Đã có Email' },
  { code: 'NO_EMAIL', name: 'Chưa có Email' },
  { code: 'HAS_PHONE', name: 'Đã có Số điện thoại' },
  { code: 'NO_PHONE', name: 'Chưa có Số điện thoại' },
];

export interface StatusChipMeta {
  badgeClass: string;
  dotClass: string;
  label: string;
}

/** Strips redundant leading "Khoa " prefix when displaying faculty names. */
export function formatFacultyDisplayName(
  facultyName?: string | null,
  majorName?: string | null,
): string {
  const cleaned = facultyName?.replace(/^Khoa\s+/i, '').trim();
  if (cleaned) {
    return cleaned;
  }
  const fallback = majorName?.trim();
  return fallback || 'KSTN';
}

/** Normalizes cohort display strings like "18", "k18", or "Khóa 18" into "K18". */
export function formatCohortDisplay(code?: string | null, fallbackYear?: number | null): string {
  const raw = (code ?? '').trim();
  if (!raw) {
    return fallbackYear ? `Khóa ${fallbackYear}` : '—';
  }
  const cleaned = raw.replace(/^(Khóa|Khoá)\s+/i, '');
  if (/^\d+$/.test(cleaned)) {
    return `K${cleaned}`;
  }
  return cleaned.toLowerCase().startsWith('k') ? cleaned.toUpperCase() : `K${cleaned}`;
}

/** Formats ISO date strings into `dd/mm/yyyy`, returning null when invalid. */
export function formatStudentDate(iso?: string | null): string | null {
  if (!iso) {
    return null;
  }
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (dateOnlyMatch) {
    const [, year, month, day] = dateOnlyMatch;
    return `${day}/${month}/${year}`;
  }
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(parsed);
}

/** Resolves the M3 tonal status chip metadata for the cycle proposal state. */
export function getProposalChipMeta(
  proposalStatus: string,
  proposalDetail?: CycleProposalDetail | null,
  isClassAnnounced?: boolean,
): StatusChipMeta | null {
  if (!proposalDetail) {
    return null;
  }

  switch (proposalStatus) {
    case 'SUBMITTED_TO_ACADEMIC_AFFAIRS':
      return {
        badgeClass:
          'border-amber-200/90 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200',
        dotClass: 'bg-amber-500',
        label: 'Chờ Phòng Đào tạo duyệt',
      };
    case 'SUBMITTED_TO_RECTOR':
      return {
        badgeClass:
          'border-drive-blue/30 bg-drive-blue-container/70 text-drive-blue-on-container dark:border-blue-800/70 dark:bg-blue-950/60 dark:text-blue-200',
        dotClass: 'bg-drive-blue',
        label: 'Chờ duyệt danh sách lớp',
      };
    case 'WAITING_ACADEMIC_AFFAIRS_RETURN':
      return {
        badgeClass:
          'border-purple-200/90 bg-purple-50 text-purple-800 dark:border-purple-800/70 dark:bg-purple-950/50 dark:text-purple-200',
        dotClass: 'bg-purple-500',
        label: 'Chờ Phòng Đào tạo trả kết quả',
      };
    case 'APPROVED_BY_RECTOR':
      if (isClassAnnounced) {
        return null;
      }
      return {
        badgeClass:
          'border-emerald-200/90 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-200',
        dotClass: 'bg-emerald-500',
        label: proposalDetail.proposal.publishedAt
          ? 'Đã công bố chính thức'
          : 'Ban Giám hiệu đã phê duyệt',
      };
    case 'REJECTED':
      return {
        badgeClass:
          'border-rose-200/90 bg-rose-50 text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200',
        dotClass: 'bg-rose-500',
        label: 'Yêu cầu điều chỉnh',
      };
    default:
      return null;
  }
}

/** Resolves the M3 tonal status chip metadata for a student's latest evaluation state. */
export function getStudentEvaluationChipMeta(
  status?: ClassStudent['evaluationStatus'],
): StatusChipMeta | null {
  switch (status) {
    case 'APPROVED':
      return {
        badgeClass:
          'border-emerald-200/90 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/45 dark:text-emerald-200',
        dotClass: 'bg-emerald-500',
        label: 'Đạt xét lên lớp',
      };
    case 'REJECTED':
      return {
        badgeClass:
          'border-rose-200/90 bg-rose-50 text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/45 dark:text-rose-200',
        dotClass: 'bg-rose-500',
        label: 'Chưa lên lớp (Không đạt)',
      };
    case 'UNSUBMITTED':
      return {
        badgeClass:
          'border-amber-200/90 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/45 dark:text-amber-200',
        dotClass: 'bg-amber-500',
        label: 'Chưa lên lớp (Chưa nộp)',
      };
    default:
      return null;
  }
}

/** Filters class students by contact availability mode. */
export function filterStudentsByContact(
  students: ClassStudent[],
  contactFilter: ContactFilter,
): ClassStudent[] {
  if (contactFilter === 'ALL') {
    return students;
  }
  return students.filter((student) => {
    switch (contactFilter) {
      case 'HAS_EMAIL':
        return Boolean(student.institutionalEmail);
      case 'NO_EMAIL':
        return !student.institutionalEmail;
      case 'HAS_PHONE':
        return Boolean(student.phone);
      case 'NO_PHONE':
        return !student.phone;
      default:
        return true;
    }
  });
}

/** Sorts class students using locale-aware Vietnamese collation and natural numbers. */
export function sortClassStudents(
  students: ClassStudent[],
  sortColumn: ClassStudentSortColumn | null,
  sortDirection: SortDirection,
): ClassStudent[] {
  if (!sortColumn) {
    return students;
  }
  return [...students].sort((a, b) => {
    const valA = a[sortColumn] ?? '';
    const valB = b[sortColumn] ?? '';
    const cmp = valA.localeCompare(valB, 'vi', { numeric: true, sensitivity: 'base' });
    return sortDirection === 'asc' ? cmp : -cmp;
  });
}
