import { FileText, LayoutGrid, PauseCircle, PlayCircle } from 'lucide-react';

// Quy ước mã khóa: entryYear = ENTRY_COHORT_YEAR_BASE + N với mã K<N>
// (đồng bộ với parseEntryCohortCode ở backend).
export const ENTRY_COHORT_YEAR_BASE = 2004;

export const programTabs = [
  { icon: LayoutGrid, key: 'all', label: 'Tất cả' },
  { icon: FileText, key: 'draft', label: 'Bản nháp' },
  { icon: PlayCircle, key: 'active', label: 'Đang hoạt động' },
  { icon: PauseCircle, key: 'inactive', label: 'Ngừng hoạt động' },
] as const;

export type ProgramTabKey = (typeof programTabs)[number]['key'];

export const emptyStateTitles: Record<ProgramTabKey, string> = {
  all: 'Chưa có chương trình nào',
  active: 'Chưa có chương trình đang hoạt động nào',
  draft: 'Chưa có chương trình bản nháp nào',
  inactive: 'Chưa có chương trình ngừng hoạt động nào',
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

export function buildCohortOptions(programs: Array<{ entryCohortCode?: string }>): string[] {
  const currentYear = new Date().getFullYear();
  const set = new Set<string>();
  for (let y = currentYear + 1; y >= currentYear - 5; y--) {
    const cohortNumber = y - ENTRY_COHORT_YEAR_BASE;
    if (cohortNumber > 0) {
      set.add(`K${cohortNumber}`);
    }
  }
  for (const p of programs) {
    if (p.entryCohortCode) {
      set.add(p.entryCohortCode.trim().toUpperCase());
    }
  }
  return Array.from(set).sort((a, b) => {
    const numA = parseInt(a.replace(/\D/g, ''), 10) || 0;
    const numB = parseInt(b.replace(/\D/g, ''), 10) || 0;
    return numB - numA;
  });
}

export function buildAcademicYearOptions(programs: Array<{ entryYear?: number }>): number[] {
  const currentYear = new Date().getFullYear();
  const set = new Set<number>();
  for (let y = currentYear + 1; y >= currentYear - 5; y--) {
    set.add(y);
  }
  for (const p of programs) {
    if (p.entryYear && p.entryYear > 0) {
      set.add(p.entryYear);
    }
  }
  return Array.from(set).sort((a, b) => b - a);
}

export function formatCohortLabel(cohortCode: string): string {
  return cohortCode.startsWith('K') || cohortCode.startsWith('k')
    ? cohortCode.toUpperCase()
    : `K${cohortCode}`;
}
