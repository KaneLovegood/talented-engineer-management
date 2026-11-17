import type { AdmissionCycleStatus } from '@/features/admission-cycles/types/admission-cycle.types';

export const cycleTabs = [
  { dotColor: null, key: 'all' as const, label: 'Tất cả' },
  { dotColor: 'bg-amber-500', key: 'draft' as const, label: 'Bản nháp' },
  { dotColor: 'bg-emerald-500', key: 'in_progress' as const, label: 'Đang diễn ra' },
  { dotColor: 'bg-rose-500', key: 'paused' as const, label: 'Tạm dừng' },
  { dotColor: 'bg-slate-400', key: 'ended' as const, label: 'Đã kết thúc' },
] as const;

export type CycleTabKey = (typeof cycleTabs)[number]['key'];

export const emptyStateTitles: Record<CycleTabKey, string> = {
  all: 'Chưa có đợt xét tuyển nào',
  draft: 'Chưa có đợt xét tuyển bản nháp nào',
  ended: 'Chưa có đợt xét tuyển đã kết thúc nào',
  in_progress: 'Chưa có đợt xét tuyển đang diễn ra nào',
  paused: 'Chưa có đợt xét tuyển tạm dừng nào',
};

export const ITEMS_PER_PAGE = 10;

export type CycleSortField = 'code' | 'name' | 'type' | 'cohort' | 'deadline' | 'status';

export function formatCohortLabel(cohortCode?: string | null): string {
  if (!cohortCode) {
    return '—';
  }
  const trimmed = cohortCode.trim();
  return trimmed.startsWith('K') || trimmed.startsWith('k') ? trimmed.toUpperCase() : `K${trimmed}`;
}

export function getCycleStatusMeta(status: AdmissionCycleStatus, intakePaused?: boolean) {
  if (status === 'IN_PROGRESS' && intakePaused) {
    return {
      badgeClass: 'border-rose-200/90 bg-rose-50 text-rose-800',
      dotClass: 'bg-rose-500',
      label: 'Tạm dừng nhận hồ sơ',
    };
  }
  switch (status) {
    case 'DRAFT':
      return {
        badgeClass: 'border-amber-200/90 bg-amber-50 text-amber-800',
        dotClass: 'bg-amber-500',
        label: 'Bản nháp',
      };
    case 'IN_PROGRESS':
      return {
        badgeClass: 'border-emerald-200/90 bg-emerald-50 text-emerald-800',
        dotClass: 'bg-emerald-500',
        label: 'Đang diễn ra',
      };
    case 'ENDED':
    case 'PUBLISHED':
    default:
      return {
        badgeClass: 'border-slate-200/90 bg-slate-100 text-slate-700',
        dotClass: 'bg-slate-400',
        label: 'Đã kết thúc',
      };
  }
}

export function getSortTooltip(
  field: CycleSortField,
  label: string,
  currentField: CycleSortField,
  currentDirection: 'asc' | 'desc',
): string {
  if (currentField === field) {
    return currentDirection === 'asc'
      ? `Đang sắp xếp theo ${label} tăng dần. Nhấp để chuyển sang giảm dần.`
      : `Đang sắp xếp theo ${label} giảm dần. Nhấp để chuyển sang tăng dần.`;
  }
  return `Sắp xếp theo ${label}`;
}
