'use client';

import { FileText, type LucideIcon, PanelsTopLeft } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useRef } from 'react';

import type { CycleDetailStage } from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-cycle-detail-stage';
import { cn } from '@/lib/utils';

export interface CycleDetailTabsProps {
  activeStage: CycleDetailStage;
  onSelectStage: (stage: CycleDetailStage) => void;
  applicationCount?: number | null;
  overviewTabId?: string;
  applicationsTabId?: string;
  overviewPanelId?: string;
  applicationsPanelId?: string;
  rightSlot?: ReactNode;
}

const TAB_ORDER: readonly CycleDetailStage[] = ['overview', 'applications'];

/**
 * Resolves the target tab stage for horizontal/home/end roving keyboard navigation.
 */
export function resolveNextTabStageFromKey(
  key: string,
  currentStage: CycleDetailStage,
): CycleDetailStage | null {
  const currentIndex = TAB_ORDER.indexOf(currentStage);
  if (currentIndex < 0) {
    return null;
  }

  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return TAB_ORDER[(currentIndex + 1) % TAB_ORDER.length];
    case 'ArrowLeft':
    case 'ArrowUp':
      return TAB_ORDER[(currentIndex - 1 + TAB_ORDER.length) % TAB_ORDER.length];
    case 'Home':
      return TAB_ORDER[0];
    case 'End':
      return TAB_ORDER[TAB_ORDER.length - 1];
    default:
      return null;
  }
}

/**
 * Primary two-tab navigation directly beneath the cycle title bar (`Thông tin đợt` & `Duyệt hồ sơ`).
 */
export function CycleDetailTabs({
  activeStage,
  onSelectStage,
  applicationCount = null,
  overviewTabId = 'cycle-detail-tab-overview',
  applicationsTabId = 'cycle-detail-tab-applications',
  overviewPanelId = 'cycle-detail-panel-overview',
  applicationsPanelId = 'cycle-detail-panel-applications',
  rightSlot,
}: CycleDetailTabsProps) {
  const tabRefs = useRef<Record<CycleDetailStage, HTMLButtonElement | null>>({
    overview: null,
    applications: null,
  });

  const showCountBadge = typeof applicationCount === 'number' && Number.isFinite(applicationCount);

  const tabs: Array<{
    stage: CycleDetailStage;
    id: string;
    controls: string;
    icon: LucideIcon;
    label: string;
    badgeCount: number | null;
  }> = [
    {
      stage: 'overview',
      id: overviewTabId,
      controls: overviewPanelId,
      icon: PanelsTopLeft,
      label: 'Thông tin đợt',
      badgeCount: null,
    },
    {
      stage: 'applications',
      id: applicationsTabId,
      controls: applicationsPanelId,
      icon: FileText,
      label: 'Duyệt hồ sơ',
      badgeCount: showCountBadge ? applicationCount : null,
    },
  ];

  const handleKeyDown = (
    currentStage: CycleDetailStage,
    event: KeyboardEvent<HTMLButtonElement>,
  ) => {
    const nextStage = resolveNextTabStageFromKey(event.key, currentStage);
    if (!nextStage) {
      return;
    }
    event.preventDefault();
    onSelectStage(nextStage);
    tabRefs.current[nextStage]?.focus();
  };

  return (
    <div className="border-line/80 flex w-full shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b dark:border-neutral-800">
      <div
        role="tablist"
        aria-label="Điều hướng chi tiết đợt xét tuyển"
        className="no-scrollbar flex min-w-0 items-center gap-1.5 overflow-x-auto overflow-y-hidden sm:gap-2"
      >
        {tabs.map((tab) => {
          const isActive = activeStage === tab.stage;
          const Icon = tab.icon;
          return (
            <button
              key={tab.stage}
              ref={(el) => {
                tabRefs.current[tab.stage] = el;
              }}
              id={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={tab.controls}
              tabIndex={isActive ? 0 : -1}
              onClick={() => onSelectStage(tab.stage)}
              onKeyDown={(event) => handleKeyDown(tab.stage, event)}
              className={cn(
                'focus-visible:outline-accent relative inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-t-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors after:pointer-events-none after:absolute after:inset-x-2.5 after:bottom-0 after:h-[3px] after:rounded-t-full after:transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2',
                isActive
                  ? 'bg-accent-soft/55 text-accent after:bg-accent dark:bg-blue-950/45 dark:text-blue-300 dark:after:bg-blue-400'
                  : 'hover:bg-drive-card/70 text-slate-600 after:bg-transparent hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-800/60 dark:hover:text-neutral-100',
              )}
            >
              <Icon
                aria-hidden="true"
                className={cn(
                  'size-4 shrink-0 transition-colors',
                  isActive
                    ? 'text-accent dark:text-blue-300'
                    : 'text-slate-500 dark:text-neutral-400',
                )}
              />
              <span>{tab.label}</span>
              {tab.badgeCount !== null && (
                <span
                  className={cn(
                    'inline-flex h-5 min-w-5.5 items-center justify-center rounded-full px-1.5 text-xs font-bold tabular-nums transition-colors',
                    isActive
                      ? 'bg-accent text-white dark:bg-blue-400 dark:text-slate-950'
                      : 'bg-drive-blue-container text-drive-blue-on-container dark:bg-blue-950/70 dark:text-blue-200',
                  )}
                >
                  {tab.badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {rightSlot ? <div className="flex shrink-0 items-center pb-1.5">{rightSlot}</div> : null}
    </div>
  );
}
