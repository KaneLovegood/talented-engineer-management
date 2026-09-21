import type { AdmissionCycleStatus } from '@/features/admission-cycles/types/admission-cycle.types';

export const ADMISSION_CYCLE_STATUS_LABELS: Record<AdmissionCycleStatus, string> = {
  DRAFT: 'Nháp',
  IN_PROGRESS: 'Đang diễn ra',
  PUBLISHED: 'Đã công bố',
};

const TRANSITIONS: Record<AdmissionCycleStatus, readonly AdmissionCycleStatus[]> = {
  DRAFT: ['IN_PROGRESS'],
  IN_PROGRESS: ['PUBLISHED'],
  PUBLISHED: [],
};

export function getAdmissionCycleStatusOptions(status: AdmissionCycleStatus) {
  return [status, ...TRANSITIONS[status]].map((value) => ({
    label: ADMISSION_CYCLE_STATUS_LABELS[value],
    value,
  }));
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
  const colors = {
    DRAFT: ['border-amber-200/80 bg-amber-50 text-amber-700', 'bg-amber-500'],
    IN_PROGRESS: ['border-emerald-200/80 bg-emerald-50 text-emerald-700', 'bg-emerald-500'],
    PUBLISHED: ['border-purple-200/80 bg-purple-50 text-purple-700', 'bg-purple-500'],
  }[status];

  return (
    <span
      className={
        variant === 'dot'
          ? `inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap text-slate-700 ${className}`
          : `inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${colors[0]} ${className}`
      }
    >
      <span
        className={`size-1.5 rounded-full ${colors[1]} ${status === 'IN_PROGRESS' ? 'animate-pulse' : ''}`}
      />
      {ADMISSION_CYCLE_STATUS_LABELS[status]}
    </span>
  );
}
