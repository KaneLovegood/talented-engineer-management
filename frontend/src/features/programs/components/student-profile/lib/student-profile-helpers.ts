import type { ClassStudentApplicationSummary } from '@/features/programs/types/programs.types';

export interface ProfileChipMeta {
  badgeClass: string;
  dotClass: string;
  label: string;
}

/** Formats cycle type codes into concise Vietnamese labels. */
export function getCycleTypeLabel(type: ClassStudentApplicationSummary['cycleType']): string {
  switch (type) {
    case 'PROMOTION':
      return 'Đánh giá lên lớp';
    case 'COMPLETION':
      return 'Xét hoàn thành';
    default:
      return 'Tuyển đầu vào';
  }
}

/** Resolves borderless M3 tonal status metadata for a student's application record. */
export function getApplicationStatusMeta(
  status: string,
  outcomeStatus?: string | null,
): ProfileChipMeta {
  if (outcomeStatus === 'COMPLETED' || status === 'COMPLETED') {
    return {
      badgeClass: 'bg-emerald-100/80 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200',
      dotClass: 'bg-emerald-600 dark:bg-emerald-400',
      label: 'Đã hoàn thành',
    };
  }
  if (outcomeStatus === 'CONTINUED' || status === 'CONTINUED') {
    return {
      badgeClass: 'bg-emerald-100/80 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200',
      dotClass: 'bg-emerald-600 dark:bg-emerald-400',
      label: 'Đạt xét lên lớp',
    };
  }
  if (outcomeStatus === 'CLASS_ASSIGNED' || status === 'CLASS_ASSIGNED') {
    return {
      badgeClass: 'bg-emerald-100/80 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200',
      dotClass: 'bg-emerald-600 dark:bg-emerald-400',
      label: 'Đã xếp lớp',
    };
  }

  switch (status) {
    case 'APPROVED':
      return {
        badgeClass:
          'bg-emerald-100/80 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200',
        dotClass: 'bg-emerald-600 dark:bg-emerald-400',
        label: 'Đã duyệt đạt',
      };
    case 'PENDING':
      return {
        badgeClass: 'bg-amber-100/80 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200',
        dotClass: 'bg-amber-500 dark:bg-amber-400',
        label: 'Chờ xét duyệt',
      };
    case 'NEEDS_SUPPLEMENT':
      return {
        badgeClass: 'bg-amber-100/80 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200',
        dotClass: 'bg-amber-500 dark:bg-amber-400',
        label: 'Cần bổ sung',
      };
    case 'REJECTED':
      return {
        badgeClass: 'bg-rose-100/80 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200',
        dotClass: 'bg-rose-600 dark:bg-rose-400',
        label: 'Không đạt',
      };
    default:
      return {
        badgeClass: 'bg-slate-200/80 text-slate-700 dark:bg-neutral-800 dark:text-neutral-300',
        dotClass: 'bg-slate-400',
        label: 'Bản nháp',
      };
  }
}

/** Formats submission timestamp into a compact Vietnamese date-time string. */
export function formatApplicationDate(iso?: string | null): string | null {
  if (!iso) {
    return null;
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}
