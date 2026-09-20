import type { AdmissionCycleStatus } from '@/features/admission-cycles/types/admission-cycle.types';

export const ADMISSION_CYCLE_STATUS_LABELS: Record<AdmissionCycleStatus, string> = {
  CANCELLED: 'Đã hủy',
  CLOSED: 'Đã kết thúc nhận hồ sơ',
  DRAFT: 'Bản nháp',
  OPEN: 'Đang nhận hồ sơ',
  PUBLISHED: 'Đã công bố kết quả',
  RESULT_READY: 'Đã có kết quả',
  SCHEDULED: 'Đã lên lịch',
  UNDER_REVIEW: 'Đang xét duyệt',
};

const ADMISSION_CYCLE_STATUS_TRANSITIONS: Record<
  AdmissionCycleStatus,
  readonly AdmissionCycleStatus[]
> = {
  CANCELLED: [],
  CLOSED: ['OPEN', 'UNDER_REVIEW'],
  DRAFT: ['SCHEDULED', 'OPEN', 'CANCELLED'],
  OPEN: ['CLOSED', 'CANCELLED'],
  PUBLISHED: [],
  RESULT_READY: ['PUBLISHED'],
  SCHEDULED: ['OPEN', 'CANCELLED'],
  UNDER_REVIEW: ['RESULT_READY'],
};

export function getAdmissionCycleStatusOptions(status: AdmissionCycleStatus) {
  return [status, ...ADMISSION_CYCLE_STATUS_TRANSITIONS[status]].map((value) => ({
    label: ADMISSION_CYCLE_STATUS_LABELS[value],
    value,
  }));
}

export function getAdmissionCycleStatusTheme(status: AdmissionCycleStatus) {
  switch (status) {
    case 'OPEN':
      return {
        badgeClass: 'border border-emerald-200/80 bg-emerald-50 text-emerald-700',
        dotColor: 'bg-emerald-500',
        label: ADMISSION_CYCLE_STATUS_LABELS.OPEN,
      };
    case 'SCHEDULED':
      return {
        badgeClass: 'border border-sky-200/80 bg-sky-50 text-sky-700',
        dotColor: 'bg-sky-500',
        label: ADMISSION_CYCLE_STATUS_LABELS.SCHEDULED,
      };
    case 'DRAFT':
      return {
        badgeClass: 'border border-amber-200/80 bg-amber-50 text-amber-700',
        dotColor: 'bg-amber-500',
        label: ADMISSION_CYCLE_STATUS_LABELS.DRAFT,
      };
    case 'CLOSED':
      return {
        badgeClass: 'border border-slate-200/80 bg-slate-100 text-slate-700',
        dotColor: 'bg-slate-500',
        label: ADMISSION_CYCLE_STATUS_LABELS.CLOSED,
      };
    case 'UNDER_REVIEW':
      return {
        badgeClass: 'border border-indigo-200/80 bg-indigo-50 text-indigo-700',
        dotColor: 'bg-indigo-500',
        label: ADMISSION_CYCLE_STATUS_LABELS.UNDER_REVIEW,
      };
    case 'RESULT_READY':
      return {
        badgeClass: 'border border-teal-200/80 bg-teal-50 text-teal-700',
        dotColor: 'bg-teal-500',
        label: ADMISSION_CYCLE_STATUS_LABELS.RESULT_READY,
      };
    case 'PUBLISHED':
      return {
        badgeClass: 'border border-purple-200/80 bg-purple-50 text-purple-700',
        dotColor: 'bg-purple-500',
        label: ADMISSION_CYCLE_STATUS_LABELS.PUBLISHED,
      };
    case 'CANCELLED':
      return {
        badgeClass: 'border border-rose-200/80 bg-rose-50 text-rose-700',
        dotColor: 'bg-rose-500',
        label: ADMISSION_CYCLE_STATUS_LABELS.CANCELLED,
      };
  }
}

export function AdmissionCycleStatusBadge({
  status,
  variant = 'pill',
  className = '',
}: {
  className?: string;
  status: AdmissionCycleStatus;
  variant?: 'pill' | 'dot';
}) {
  const theme = getAdmissionCycleStatusTheme(status);

  if (variant === 'dot') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap text-slate-700 ${className}`}
      >
        <span
          className={`size-1.5 rounded-full ${theme.dotColor} ${status === 'OPEN' ? 'animate-pulse' : ''}`}
        />
        {theme.label}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${theme.badgeClass} ${className}`}
    >
      <span
        className={`size-1.5 rounded-full ${theme.dotColor} ${status === 'OPEN' ? 'animate-pulse' : ''}`}
      />
      {theme.label}
    </span>
  );
}
