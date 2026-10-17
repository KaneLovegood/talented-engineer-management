import type { AdmissionCycleStatus } from '@/features/admission-cycles/types/admission-cycle.types';

export const ADMISSION_CYCLE_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Nháp',
  IN_PROGRESS: 'Đang diễn ra',
  ENDED: 'Đã kết thúc',
  PUBLISHED: 'Đã kết thúc',
};

const TRANSITIONS: Record<string, readonly AdmissionCycleStatus[]> = {
  DRAFT: ['IN_PROGRESS'],
  IN_PROGRESS: ['ENDED'],
  ENDED: [],
  PUBLISHED: [],
};

export function getAdmissionCycleStatusOptions(status: AdmissionCycleStatus) {
  return [status, ...(TRANSITIONS[status] ?? [])].map((value) => ({
    label: ADMISSION_CYCLE_STATUS_LABELS[value] ?? value,
    value,
  }));
}

export function IntakePausedBadge({
  variant = 'pill',
  className = '',
}: {
  className?: string;
  variant?: 'pill' | 'dot';
}) {
  return (
    <span
      className={
        variant === 'dot'
          ? `inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap text-amber-700 ${className}`
          : `inline-flex items-center gap-1.5 rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 ${className}`
      }
    >
      <span className="size-1.5 rounded-full bg-amber-500" />
      Tạm dừng nhận hồ sơ
    </span>
  );
}

export function AdmissionCycleStatusBadge({
  status,
  intakePaused,
  variant = 'pill',
  className = '',
}: {
  className?: string;
  status: AdmissionCycleStatus;
  intakePaused?: boolean;
  variant?: 'pill' | 'dot';
}) {
  if (status === 'IN_PROGRESS' && intakePaused) {
    return <IntakePausedBadge variant={variant} className={className} />;
  }

  const colors = (
    {
      DRAFT: ['border-amber-200/80 bg-amber-50 text-amber-700', 'bg-amber-500'],
      IN_PROGRESS: ['border-emerald-200/80 bg-emerald-50 text-emerald-700', 'bg-emerald-500'],
      ENDED: ['border-slate-200/80 bg-slate-100 text-slate-700', 'bg-slate-500'],
      PUBLISHED: ['border-slate-200/80 bg-slate-100 text-slate-700', 'bg-slate-500'],
    } as Record<string, [string, string]>
  )[status] ?? ['border-slate-200/80 bg-slate-100 text-slate-700', 'bg-slate-500'];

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
      {ADMISSION_CYCLE_STATUS_LABELS[status] ?? status}
    </span>
  );
}
