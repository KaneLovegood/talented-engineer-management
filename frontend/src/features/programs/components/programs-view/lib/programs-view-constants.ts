// Quy ước mã khóa: entryYear = ENTRY_COHORT_YEAR_BASE + N với mã K<N>
// (đồng bộ với parseEntryCohortCode ở backend).
export const ENTRY_COHORT_YEAR_BASE = 2004;

export const programTabs = [
  { dotColor: null, key: 'all' as const, label: 'Tất cả' },
  { dotColor: 'bg-slate-400', key: 'draft' as const, label: 'Bản nháp' },
  { dotColor: 'bg-emerald-500', key: 'active' as const, label: 'Đang hoạt động' },
  { dotColor: 'bg-amber-500', key: 'inactive' as const, label: 'Tạm dừng' },
] as const;

export type ProgramTabKey = (typeof programTabs)[number]['key'];

export const emptyStateTitles: Record<ProgramTabKey, string> = {
  all: 'Chưa có chương trình nào',
  active: 'Chưa có chương trình đang hoạt động nào',
  draft: 'Chưa có chương trình bản nháp nào',
  inactive: 'Chưa có chương trình tạm dừng nào',
};

export const programTabStatuses: Record<
  ProgramTabKey,
  'DRAFT' | 'ACTIVE' | 'INACTIVE' | undefined
> = {
  all: undefined,
  active: 'ACTIVE',
  draft: 'DRAFT',
  inactive: 'INACTIVE',
};

export const ITEMS_PER_PAGE = 20;

export type ProgramSortField = 'code' | 'name' | 'major' | 'cohort' | 'status';

export function formatCohortLabel(cohortCode: string): string {
  return cohortCode.startsWith('K') || cohortCode.startsWith('k')
    ? cohortCode.toUpperCase()
    : `K${cohortCode}`;
}

export function getProgramStatusMeta(status: 'DRAFT' | 'ACTIVE' | 'INACTIVE') {
  switch (status) {
    case 'ACTIVE':
      return {
        badgeClass: 'border-emerald-200/90 bg-emerald-50 text-emerald-800',
        dotClass: 'bg-emerald-500',
        label: 'Đang hoạt động',
      };
    case 'DRAFT':
      return {
        badgeClass: 'border-slate-200/90 bg-slate-100 text-slate-700',
        dotClass: 'bg-slate-400',
        label: 'Bản nháp',
      };
    case 'INACTIVE':
    default:
      return {
        badgeClass: 'border-amber-200/90 bg-amber-50 text-amber-800',
        dotClass: 'bg-amber-500',
        label: 'Tạm dừng',
      };
  }
}

export function getSortTooltip(
  field: ProgramSortField,
  label: string,
  currentField: ProgramSortField,
  currentDirection: 'asc' | 'desc',
): string {
  if (currentField === field) {
    return currentDirection === 'asc'
      ? `Đang sắp xếp theo ${label} tăng dần. Nhấp để chuyển sang giảm dần.`
      : `Đang sắp xếp theo ${label} giảm dần. Nhấp để chuyển sang tăng dần.`;
  }
  return `Sắp xếp theo ${label}`;
}
