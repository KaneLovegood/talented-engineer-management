import { Bell, CalendarDays, FileCheck2, History, type LucideIcon, Plus } from 'lucide-react';

import type { AdmissionCycle } from '@/features/admission-cycles/types/admission-cycle.types';
import type { ProposalQueueItem } from '@/features/final-results/types/proposal-queue.types';
import type { NotificationResponse } from '@/features/notifications/types/notifications.types';

import type { ActiveCyclesSummary, StartHubItem } from './start-hub-catalog';
import type { StartHubResumeItem } from './start-hub-navigation';
import { resolveStaffNotificationHref } from './start-hub-notification-link';

export type HighlightTone = 'ok' | 'warn' | 'accent' | 'neutral';

export interface StartHubHighlightCard {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  icon: LucideIcon;
  tone: HighlightTone;
  tabId?: string;
  actionId?: string;
  notificationId?: string;
}

interface BuildHighlightCardsInput {
  activeCycles: readonly AdmissionCycle[];
  activeCyclesSummary: ActiveCyclesSummary | null;
  pendingProposalCount: number;
  pendingProposalItems: readonly ProposalQueueItem[];
  resumeEntries: readonly StartHubResumeItem[];
  unreadCount: number;
  latestUnreadNotification: NotificationResponse | null;
  quickActions: readonly StartHubItem[];
  prioritizeApprovals: boolean;
}

/**
 * Selects up to 2 high-signal, real operational cards directly beneath the Chrome search bar.
 * Prioritizes active cycles, pending approvals, open drafts/recents, unread alerts, or quick create.
 */
export function buildHighlightCards({
  activeCycles,
  activeCyclesSummary,
  pendingProposalCount,
  pendingProposalItems,
  resumeEntries,
  unreadCount,
  latestUnreadNotification,
  quickActions,
  prioritizeApprovals,
}: BuildHighlightCardsInput): StartHubHighlightCard[] {
  const candidates: StartHubHighlightCard[] = [];

  const approvalCard: StartHubHighlightCard | null =
    pendingProposalCount > 0
      ? (() => {
          const topPending = pendingProposalItems.find((item) => item.requiresMyAction);
          const subtitle = topPending
            ? `${topPending.cycleName} · ${topPending.programCode}`
            : 'Mở hàng đợi phê duyệt kết quả';
          return {
            id: 'highlight-approvals',
            title: `${pendingProposalCount} tờ trình chờ phê duyệt`,
            subtitle,
            href: topPending
              ? `/dashboard/final-results/${encodeURIComponent(topPending.cycleId)}`
              : '/dashboard/final-results',
            icon: FileCheck2,
            tone: 'warn' as const,
          };
        })()
      : null;

  const activeCycleCard: StartHubHighlightCard | null = activeCyclesSummary
    ? (() => {
        const leadCycle = activeCycles[0];
        const subtitle =
          activeCyclesSummary.count === 1 && leadCycle ? leadCycle.name : activeCyclesSummary.label;
        const title =
          activeCyclesSummary.count === 1
            ? activeCyclesSummary.label.replace(/^1 đợt đang diễn ra\s*·?\s*/i, '') ||
              '1 đợt đang diễn ra'
            : `${activeCyclesSummary.count} đợt đang diễn ra`;
        return {
          id: 'highlight-cycles',
          title: title.charAt(0).toUpperCase() + title.slice(1),
          subtitle,
          href: activeCyclesSummary.href,
          icon: CalendarDays,
          tone: 'ok' as const,
        };
      })()
    : null;

  if (prioritizeApprovals) {
    if (approvalCard) {
      candidates.push(approvalCard);
    }
    if (activeCycleCard) {
      candidates.push(activeCycleCard);
    }
  } else {
    if (activeCycleCard) {
      candidates.push(activeCycleCard);
    }
    if (approvalCard) {
      candidates.push(approvalCard);
    }
  }

  const topResume = resumeEntries[0];
  if (topResume && candidates.length < 2) {
    candidates.push({
      id: `highlight-resume:${topResume.id}`,
      title: topResume.badgeTone === 'warn' ? `Tiếp tục: ${topResume.title}` : topResume.title,
      subtitle: `${topResume.badge} · ${topResume.subtitle}`,
      href: topResume.href,
      icon: History,
      tone: topResume.badgeTone === 'warn' ? 'warn' : 'accent',
      tabId: topResume.tabId,
      actionId: topResume.actionId,
    });
  }

  if (unreadCount > 0 && latestUnreadNotification && candidates.length < 2) {
    candidates.push({
      id: `highlight-notif:${latestUnreadNotification.id}`,
      title: `${unreadCount} thông báo chưa đọc`,
      subtitle: latestUnreadNotification.title,
      href: resolveStaffNotificationHref(latestUnreadNotification),
      icon: Bell,
      tone: 'accent',
      notificationId: latestUnreadNotification.id,
    });
  }

  for (const action of quickActions) {
    if (candidates.length >= 2) {
      break;
    }
    const alreadyHref = candidates.some((card) => card.href === action.href);
    if (alreadyHref) {
      continue;
    }
    candidates.push({
      id: `highlight-action:${action.id}`,
      title: action.title,
      subtitle: action.description,
      href: action.href,
      icon: action.icon ?? Plus,
      tone: 'neutral',
      actionId: action.id,
    });
  }

  return candidates.slice(0, 2);
}
