import type { ProposalQueueItem } from '@/features/final-results/types/proposal-queue.types';

export type ProposalInboxTab = 'ALL' | 'PENDING' | 'APPROVED';

export interface ProposalStatusMeta {
  badgeClass: string;
  dotClass: string;
  label: string;
}

export interface ProposalAttentionMeta {
  badgeClass: string;
  cardHighlightClass: string;
  iconClass: string;
  label: string;
  rowHighlightClass: string;
  tooltip: string;
}

/**
 * Attention highlight & badge metadata ported from the former Programs approval reminder,
 * spotlighting proposals that currently wait for the signed-in user's action.
 */
export function getProposalAttentionMeta(item: ProposalQueueItem): ProposalAttentionMeta | null {
  if (!item.requiresMyAction) {
    return null;
  }

  const cycleSuffix = item.cycleName ? ` (${item.cycleName})` : '';
  if (item.proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN') {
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

  if (item.proposalStatus === 'SUBMITTED_TO_RECTOR') {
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

  if (item.proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS') {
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

  if (item.proposalStatus === 'REJECTED') {
    return {
      badgeClass: 'bg-rose-100/80 text-rose-900 dark:bg-rose-900/50 dark:text-rose-200',
      cardHighlightClass:
        'bg-rose-50/75 hover:bg-rose-100/60 dark:bg-rose-950/30 dark:hover:bg-rose-950/45',
      iconClass: 'text-rose-600 dark:text-rose-400',
      label: 'Cần điều chỉnh',
      rowHighlightClass:
        'bg-rose-50/45 hover:bg-rose-50/85 dark:bg-rose-950/20 dark:hover:bg-rose-950/35',
      tooltip: `Danh sách${cycleSuffix} có yêu cầu điều chỉnh. Cần cập nhật và gửi lại.`,
    };
  }

  return null;
}

/** Pins proposals requiring the current user's action at the top while keeping original relative order. */
export function sortProposalsWithActionPriority(
  items: readonly ProposalQueueItem[],
): ProposalQueueItem[] {
  return [...items].sort((a, b) => {
    const aNeeds = a.requiresMyAction ? 1 : 0;
    const bNeeds = b.requiresMyAction ? 1 : 0;
    return bNeeds - aNeeds;
  });
}

export function getProposalStatusMeta(
  status: string,
  rectorDecision?: string | null,
): ProposalStatusMeta {
  switch (status) {
    case 'SUBMITTED_TO_ACADEMIC_AFFAIRS':
      return {
        badgeClass: 'bg-amber-100/90 text-amber-900 dark:bg-amber-900/50 dark:text-amber-200',
        dotClass: 'bg-amber-500',
        label: 'Chờ Phòng Đào tạo duyệt',
      };
    case 'SUBMITTED_TO_RECTOR':
      return {
        badgeClass: 'bg-amber-100/90 text-amber-900 dark:bg-amber-900/50 dark:text-amber-200',
        dotClass: 'bg-amber-500',
        label: 'Chờ Ban Giám hiệu duyệt',
      };
    case 'WAITING_ACADEMIC_AFFAIRS_RETURN':
      return {
        badgeClass: 'bg-purple-100/90 text-purple-900 dark:bg-purple-900/50 dark:text-purple-200',
        dotClass: 'bg-purple-600',
        label:
          rectorDecision === 'APPROVED'
            ? 'Đã duyệt · Chờ trả kết quả'
            : 'Cần điều chỉnh · Chờ trả kết quả',
      };
    case 'APPROVED_BY_RECTOR':
      return {
        badgeClass:
          'bg-emerald-100/90 text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-200',
        dotClass: 'bg-emerald-500',
        label: 'Đã duyệt',
      };
    case 'REJECTED':
      return {
        badgeClass: 'bg-rose-100/90 text-rose-900 dark:bg-rose-900/50 dark:text-rose-200',
        dotClass: 'bg-rose-500',
        label: 'Yêu cầu điều chỉnh',
      };
    default:
      return {
        badgeClass: 'bg-slate-100 text-slate-700 dark:bg-neutral-800 dark:text-neutral-300',
        dotClass: 'bg-slate-400',
        label: status,
      };
  }
}

export function getCycleTypeLabel(type: string): string {
  switch (type) {
    case 'PROMOTION':
      return 'Xét chuyển tiếp';
    case 'COMPLETION':
      return 'Công nhận hoàn thành';
    case 'SUPPLEMENTARY_RECRUITMENT':
      return 'Tuyển bổ sung';
    default:
      return 'Xét tuyển đầu vào';
  }
}

/** Human-friendly "Danh sách ..." title tailored to the cycle type and class code. */
export function buildProposalListTitle(item: ProposalQueueItem): string {
  let prefix: string;
  switch (item.cycleType) {
    case 'PROMOTION':
      prefix = 'Danh sách chuyển tiếp';
      break;
    case 'COMPLETION':
      prefix = 'Danh sách hoàn thành';
      break;
    case 'SUPPLEMENTARY_RECRUITMENT':
      prefix = 'Danh sách tuyển bổ sung';
      break;
    default:
      prefix = 'Danh sách trúng tuyển';
      break;
  }

  if (item.primaryClassCode) {
    return `${prefix} lớp ${item.primaryClassCode}`;
  }
  return `${prefix} — ${item.programName}`;
}

/** Opens the dedicated Appendix 2 proposal document & approval view. */
export function resolveProposalInspectHref(item: ProposalQueueItem): string {
  return `/dashboard/final-results/${encodeURIComponent(item.cycleId)}`;
}

export function getProposalActionLabel(item: ProposalQueueItem): string {
  if (!item.requiresMyAction) {
    return 'Xem danh sách';
  }
  if (item.proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN') {
    return 'Trả kết quả';
  }
  if (item.proposalStatus === 'SUBMITTED_TO_RECTOR') {
    return 'Xem & phê duyệt';
  }
  if (item.proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS') {
    return 'Xem & duyệt';
  }
  if (item.proposalStatus === 'REJECTED') {
    return 'Điều chỉnh';
  }
  return 'Xem danh sách';
}

export function getLatestProposalNote(item: ProposalQueueItem): {
  author: string | null;
  text: string | null;
} {
  if (item.proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN' && item.rectorNotes) {
    return { author: 'Ban Giám hiệu', text: item.rectorNotes };
  }
  if (item.proposalStatus === 'SUBMITTED_TO_RECTOR') {
    if (item.academicAffairsNotes) {
      return {
        author: item.academicAffairsReviewedByName
          ? `Phòng Đào tạo (${item.academicAffairsReviewedByName})`
          : 'Phòng Đào tạo',
        text: item.academicAffairsNotes,
      };
    }
    if (item.proposalNotes) {
      return { author: item.proposedByName || 'Đơn vị trình', text: item.proposalNotes };
    }
  }
  if (item.proposalStatus === 'REJECTED') {
    const note =
      item.academicAffairsReturnNotes || item.rectorNotes || item.academicAffairsNotes || null;
    if (note) {
      return { author: 'Ý kiến điều chỉnh', text: note };
    }
  }
  if (item.proposalNotes) {
    return { author: item.proposedByName || 'Đơn vị trình', text: item.proposalNotes };
  }
  return { author: item.proposedByName, text: null };
}

export function formatShortDate(iso: string | null): string {
  if (!iso) {
    return '—';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function matchesProposalTab(item: ProposalQueueItem, tab: ProposalInboxTab): boolean {
  switch (tab) {
    case 'PENDING':
      return (
        item.requiresMyAction ||
        item.proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' ||
        item.proposalStatus === 'SUBMITTED_TO_RECTOR' ||
        item.proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN'
      );
    case 'APPROVED':
      return item.proposalStatus === 'APPROVED_BY_RECTOR';
    default:
      return true;
  }
}
