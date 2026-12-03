'use client';

import { type RefObject, useCallback, useEffect, useRef } from 'react';

import type { useCycleApplicationsFilters } from '@/features/admission-cycles/components/cycle-applications/hooks/use-cycle-applications-filters';
import type { AppListTab } from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-constants';
import {
  clearCycleApplicationsReturnState,
  type CycleApplicationsReturnState,
  peekCycleApplicationsReturnState,
  saveCycleApplicationsReturnState,
} from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-helpers';
import type { CycleTab } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-applications-header';

export const APP_TAB_BY_PARAM: Record<string, AppListTab> = {
  all: 'ALL',
  approved: 'DECIDED',
  confirmed: 'DECIDED',
  decided: 'DECIDED',
  enrolled: 'DECIDED',
  pending: 'PENDING',
  rejected: 'DECIDED',
  supplement: 'DECIDED',
  unsubmitted: 'UNSUBMITTED',
  valid: 'DECIDED',
};

export interface PendingApplicationsScrollRestore {
  tableScrollTop: number;
  windowScrollY: number;
}

export interface InitialApplicationsEntryState {
  initialActiveCycleTab: CycleTab;
  initialFilterState: CycleApplicationsReturnState | null;
  initialScrollRestore: PendingApplicationsScrollRestore | null;
}

export function resolveInitialApplicationsEntryState(
  cycleId: string,
  appTabParam: string | null,
  tabParam: string | null,
): InitialApplicationsEntryState {
  const saved = peekCycleApplicationsReturnState(cycleId);
  const explicitAppTab = appTabParam ? APP_TAB_BY_PARAM[appTabParam] : undefined;

  const initialFilterState: CycleApplicationsReturnState | null =
    saved || explicitAppTab
      ? {
          ...(saved ?? {}),
          ...(explicitAppTab
            ? {
                appListTab: explicitAppTab,
                ...(saved?.appListTab && saved.appListTab !== explicitAppTab ? { page: 1 } : {}),
              }
            : {}),
        }
      : null;

  const initialActiveCycleTab: CycleTab =
    tabParam === 'criteria' ? 'CRITERIA_APPRAISAL' : (saved?.activeCycleTab ?? 'APPLICATIONS');

  const initialScrollRestore: PendingApplicationsScrollRestore | null =
    saved && (typeof saved.tableScrollTop === 'number' || typeof saved.windowScrollY === 'number')
      ? {
          tableScrollTop: saved.tableScrollTop ?? 0,
          windowScrollY: saved.windowScrollY ?? 0,
        }
      : null;

  return {
    initialActiveCycleTab,
    initialFilterState,
    initialScrollRestore,
  };
}

interface UseCycleApplicationsReturnArgs {
  cycleId: string;
  activeCycleTab: CycleTab;
  filters: ReturnType<typeof useCycleApplicationsFilters>;
  initialScrollRestore: PendingApplicationsScrollRestore | null;
  isPageLoading: boolean;
  visibleAppsLength: number;
  tableScrollRef?: RefObject<HTMLDivElement | null>;
}

/**
 * Handles clearing consumed return state safely under StrictMode, restoring scroll positions once
 * table rows finish loading, and persisting table/filter/scroll state before navigating into an app.
 */
export function useCycleApplicationsReturn({
  cycleId,
  activeCycleTab,
  filters,
  initialScrollRestore,
  isPageLoading,
  visibleAppsLength,
  tableScrollRef,
}: UseCycleApplicationsReturnArgs) {
  const pendingScrollRestoreRef = useRef<PendingApplicationsScrollRestore | null>(
    initialScrollRestore,
  );

  useEffect(() => {
    if (!cycleId) {
      return;
    }
    const timerId = window.setTimeout(() => {
      clearCycleApplicationsReturnState(cycleId);
    }, 0);
    return () => window.clearTimeout(timerId);
  }, [cycleId]);

  useEffect(() => {
    const pending = pendingScrollRestoreRef.current;
    if (!pending || activeCycleTab !== 'APPLICATIONS' || isPageLoading) {
      return;
    }
    const rafId = window.requestAnimationFrame(() => {
      const tableEl = tableScrollRef?.current ?? null;
      const sheetScroll = tableEl?.closest<HTMLElement>('.drive-sheet-scroll') ?? null;
      const hasDedicatedTableScroll = Boolean(
        tableEl && tableEl.scrollHeight > tableEl.clientHeight + 1,
      );

      if (pending.tableScrollTop > 0) {
        if (hasDedicatedTableScroll && tableEl) {
          tableEl.scrollTop = pending.tableScrollTop;
        } else if (sheetScroll && window.innerWidth >= 1024) {
          sheetScroll.scrollTop = pending.tableScrollTop;
        } else if (tableEl) {
          tableEl.scrollTop = pending.tableScrollTop;
        }
      }
      if (pending.windowScrollY > 0 && window.innerWidth < 1024) {
        window.scrollTo({ top: pending.windowScrollY });
      }
      pendingScrollRestoreRef.current = null;
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [activeCycleTab, isPageLoading, visibleAppsLength, tableScrollRef]);

  return useCallback(() => {
    const tableEl = tableScrollRef?.current ?? null;
    const sheetScroll = tableEl?.closest<HTMLElement>('.drive-sheet-scroll') ?? null;
    const hasDedicatedTableScroll = Boolean(
      tableEl && tableEl.scrollHeight > tableEl.clientHeight + 1,
    );
    const desktopScrollTop = hasDedicatedTableScroll
      ? (tableEl?.scrollTop ?? 0)
      : (sheetScroll?.scrollTop ?? tableEl?.scrollTop ?? 0);

    saveCycleApplicationsReturnState(cycleId, {
      activeCycleTab,
      appListTab: filters.appListTab,
      criterionFilterCode: filters.criterionFilterCode,
      methodFilter: filters.methodFilter,
      page: filters.page,
      pageSize: filters.pageSize,
      searchQuery: filters.searchQuery,
      sortAttrKey: filters.sortAttrKey,
      sortDimension: filters.sortDimension,
      sortDirection: filters.sortDirection,
      tableScrollTop: desktopScrollTop,
      windowScrollY: typeof window !== 'undefined' ? window.scrollY : 0,
    });
  }, [
    activeCycleTab,
    cycleId,
    filters.appListTab,
    filters.criterionFilterCode,
    filters.methodFilter,
    filters.page,
    filters.pageSize,
    filters.searchQuery,
    filters.sortAttrKey,
    filters.sortDimension,
    filters.sortDirection,
    tableScrollRef,
  ]);
}
