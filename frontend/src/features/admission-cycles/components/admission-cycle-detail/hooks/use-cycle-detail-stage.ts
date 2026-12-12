'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { hasCycleApplicationsReturn } from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-helpers';
import { replaceWorkspaceUrl } from '@/features/workspace-tabs/lib/sync-route-query';

export type CycleDetailStage = 'overview' | 'applications';

interface SearchParamsLike {
  get(name: string): string | null;
}

export function hasApplicationsDeepLink(searchParams: SearchParamsLike): boolean {
  return Boolean(
    searchParams.get('id') ??
    searchParams.get('appId') ??
    searchParams.get('appTab') ??
    (searchParams.get('tab') === 'criteria' || searchParams.get('view') === 'applications'
      ? '1'
      : null),
  );
}

export function resolveCycleDetailStage(
  searchParams: SearchParamsLike,
  initialStage: CycleDetailStage,
  hasSavedReturn: boolean,
  isEditing: boolean,
): CycleDetailStage {
  if (isEditing || searchParams.get('view') === 'overview') {
    return 'overview';
  }
  if (hasApplicationsDeepLink(searchParams) || hasSavedReturn || initialStage === 'applications') {
    return 'applications';
  }
  return 'overview';
}

export function buildCycleStageUrl(
  currentHref: string,
  cycleId: string,
  nextStage: CycleDetailStage,
): string {
  const url = new URL(currentHref, 'http://localhost');
  if (nextStage === 'applications') {
    url.searchParams.set('view', 'applications');
  } else {
    url.searchParams.delete('view');
    url.searchParams.delete('appTab');
    if (url.searchParams.get('tab') === 'criteria') {
      url.searchParams.delete('tab');
    }
    if (cycleId && url.pathname.endsWith(`/${cycleId}/applications`)) {
      url.pathname = url.pathname.slice(0, -'/applications'.length);
    }
  }
  return `${url.pathname}${url.search}`;
}

/**
 * Manages tab stage (`overview` <-> `applications`) for an admission cycle detail workspace
 * via direct tab controls, URL deep links, and return state restoration without scroll hijacking.
 */
export function useCycleDetailStage(
  cycleId: string,
  isEditing: boolean,
  initialStage: CycleDetailStage = 'overview',
) {
  const searchParams = useSearchParams();
  const searchKey = searchParams.toString();

  const [stage, setStage] = useState<CycleDetailStage>(() =>
    resolveCycleDetailStage(
      searchParams,
      initialStage,
      Boolean(cycleId) && hasCycleApplicationsReturn(cycleId),
      isEditing,
    ),
  );
  const [hasVisitedApplications, setHasVisitedApplications] = useState<boolean>(
    () => stage === 'applications',
  );

  const overviewScrollRef = useRef<HTMLDivElement | null>(null);
  const tableScrollRef = useRef<HTMLDivElement | null>(null);
  const savedSheetScrollByStageRef = useRef<Record<CycleDetailStage, number>>({
    overview: 0,
    applications: 0,
  });
  const savedTableScrollTopRef = useRef(0);
  const savedMobileWindowScrollRef = useRef<Record<CycleDetailStage, number>>({
    overview: 0,
    applications: 0,
  });
  const expectedOwnSearchRef = useRef<string | null>(null);
  const prevCycleIdRef = useRef(cycleId);
  const prevSearchKeyRef = useRef(searchKey);

  // Sync stage when cycleId changes or an external URL update occurs (e.g. notification click).
  useEffect(() => {
    const cycleChanged = prevCycleIdRef.current !== cycleId;
    const searchChanged = prevSearchKeyRef.current !== searchKey;
    prevCycleIdRef.current = cycleId;
    prevSearchKeyRef.current = searchKey;

    if (!cycleChanged && searchChanged && expectedOwnSearchRef.current !== null) {
      if (searchKey === expectedOwnSearchRef.current) {
        expectedOwnSearchRef.current = null;
        return;
      }
      expectedOwnSearchRef.current = null;
    }

    if (!cycleChanged && !searchChanged) {
      return;
    }

    const nextStage = resolveCycleDetailStage(
      searchParams,
      initialStage,
      Boolean(cycleId) && hasCycleApplicationsReturn(cycleId),
      isEditing,
    );
    setStage(nextStage);
    if (nextStage === 'applications') {
      setHasVisitedApplications(true);
    }
  }, [cycleId, initialStage, isEditing, searchKey, searchParams]);

  const effectiveStage: CycleDetailStage = isEditing ? 'overview' : stage;

  const switchStage = useCallback(
    (nextStage: CycleDetailStage) => {
      if (isEditing && nextStage === 'applications') {
        return;
      }

      if (effectiveStage === nextStage) {
        return;
      }

      const isMobile = typeof window !== 'undefined' && window.innerWidth < 1024;
      const sheetScroll =
        typeof document !== 'undefined'
          ? (overviewScrollRef.current?.closest<HTMLElement>('.drive-sheet-scroll') ?? null)
          : null;

      if (isMobile) {
        savedMobileWindowScrollRef.current[effectiveStage] = window.scrollY;
      } else {
        savedSheetScrollByStageRef.current[effectiveStage] = sheetScroll?.scrollTop ?? 0;
        if (effectiveStage === 'applications') {
          savedTableScrollTopRef.current = tableScrollRef.current?.scrollTop ?? 0;
        }
      }

      setStage(nextStage);
      if (nextStage === 'applications') {
        setHasVisitedApplications(true);
      }

      if (typeof window !== 'undefined') {
        const nextRelativeUrl = buildCycleStageUrl(window.location.href, cycleId, nextStage);
        const queryIndex = nextRelativeUrl.indexOf('?');
        const nextSearch = queryIndex >= 0 ? nextRelativeUrl.slice(queryIndex + 1) : '';
        expectedOwnSearchRef.current = nextSearch;
        replaceWorkspaceUrl(nextRelativeUrl);

        window.requestAnimationFrame(() => {
          if (isMobile) {
            window.scrollTo({ top: savedMobileWindowScrollRef.current[nextStage] ?? 0 });
            return;
          }
          if (sheetScroll) {
            sheetScroll.scrollTop = savedSheetScrollByStageRef.current[nextStage] ?? 0;
          }
          if (
            nextStage === 'applications' &&
            tableScrollRef.current &&
            savedTableScrollTopRef.current > 0
          ) {
            tableScrollRef.current.scrollTop = savedTableScrollTopRef.current;
          }
        });
      }
    },
    [cycleId, effectiveStage, isEditing],
  );

  return {
    effectiveStage,
    hasVisitedApplications: hasVisitedApplications || effectiveStage === 'applications',
    overviewScrollRef,
    switchStage,
    tableScrollRef,
  };
}
