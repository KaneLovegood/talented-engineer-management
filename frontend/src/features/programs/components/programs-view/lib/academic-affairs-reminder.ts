import type {
  PendingAcademicAffairsAction,
  ProgramSummary,
} from '@/features/programs/types/programs.types';

import type { ProgramSortField } from './programs-view-constants';

export interface AcademicAffairsActionMeta {
  badgeClass: string;
  cardHighlightClass: string;
  iconClass: string;
  label: string;
  rowHighlightClass: string;
  tooltip: string;
}

export function getAcademicAffairsActionMeta(
  action: PendingAcademicAffairsAction,
): AcademicAffairsActionMeta {
  const cycleSuffix = action.cycleName ? ` (${action.cycleName})` : '';
  if (action.status === 'WAITING_ACADEMIC_AFFAIRS_RETURN') {
    return {
      badgeClass: 'bg-purple-100/80 text-purple-900 dark:bg-purple-900/50 dark:text-purple-200',
      cardHighlightClass:
        'bg-purple-50/75 hover:bg-purple-100/60 dark:bg-purple-950/30 dark:hover:bg-purple-950/45',
      iconClass: 'text-purple-600 dark:text-purple-400',
      label: 'Cần trả kết quả',
      rowHighlightClass:
        'bg-purple-50/45 hover:bg-purple-50/85 dark:bg-purple-950/20 dark:hover:bg-purple-950/35',
      tooltip: `Ban Giám hiệu đã có kết quả${cycleSuffix}. Cần trả kết quả về đơn vị.`,
    };
  }

  if (action.status === 'SUBMITTED_TO_RECTOR') {
    return {
      badgeClass: 'bg-amber-100/80 text-amber-900 dark:bg-amber-900/50 dark:text-amber-200',
      cardHighlightClass:
        'bg-amber-50/75 hover:bg-amber-100/60 dark:bg-amber-950/30 dark:hover:bg-amber-950/45',
      iconClass: 'text-amber-600 dark:text-amber-400',
      label: 'Cần phê duyệt',
      rowHighlightClass:
        'bg-amber-50/45 hover:bg-amber-50/85 dark:bg-amber-950/20 dark:hover:bg-amber-950/35',
      tooltip: `Phòng Đào tạo đã trình danh sách${cycleSuffix}. Cần xem và ra quyết định phê duyệt.`,
    };
  }

  return {
    badgeClass: 'bg-amber-100/80 text-amber-900 dark:bg-amber-900/50 dark:text-amber-200',
    cardHighlightClass:
      'bg-amber-50/75 hover:bg-amber-100/60 dark:bg-amber-950/30 dark:hover:bg-amber-950/45',
    iconClass: 'text-amber-600 dark:text-amber-400',
    label: 'Cần trình Ban Giám hiệu',
    rowHighlightClass:
      'bg-amber-50/45 hover:bg-amber-50/85 dark:bg-amber-950/20 dark:hover:bg-amber-950/35',
    tooltip: `Đơn vị đã gửi danh sách${cycleSuffix}. Cần kiểm tra và trình Ban Giám hiệu phê duyệt.`,
  };
}

/**
 * Sorts programs by the active column while keeping programs requiring Academic Affairs action
 * pinned at the top for Academic Affairs users.
 */
export function sortProgramsWithPendingPriority(
  programs: ProgramSummary[],
  sortField: ProgramSortField,
  sortDirection: 'asc' | 'desc',
  prioritizeAcademicAffairs: boolean,
): ProgramSummary[] {
  return [...programs].sort((a, b) => {
    if (prioritizeAcademicAffairs) {
      const aPending = a.pendingAcademicAffairsAction ? 1 : 0;
      const bPending = b.pendingAcademicAffairsAction ? 1 : 0;
      if (aPending !== bPending) {
        return bPending - aPending;
      }
    }

    let cmp = 0;
    if (sortField === 'code') {
      cmp = a.code.localeCompare(b.code, 'vi');
    } else if (sortField === 'name') {
      cmp = a.name.localeCompare(b.name, 'vi');
    } else if (sortField === 'major') {
      const mA = a.majorName ?? a.facultyName ?? '';
      const mB = b.majorName ?? b.facultyName ?? '';
      cmp = mA.localeCompare(mB, 'vi');
    } else if (sortField === 'cohort') {
      cmp = (a.entryCohortCode ?? '').localeCompare(b.entryCohortCode ?? '', 'vi');
    } else if (sortField === 'status') {
      cmp = a.status.localeCompare(b.status);
    }
    return sortDirection === 'asc' ? cmp : -cmp;
  });
}
