'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';

import { listPaginatedAdmissionCycles } from '@/features/admission-cycles/api/admission-cycles.api';
import {
  type AdmissionCycle,
  getReviewCycleTypeLabel,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { canAccessDashboardPath } from '@/features/auth/authorization';
import { getPaginatedPrograms } from '@/features/programs/api/programs.api';
import { listRuleSets } from '@/features/scoring/api/scoring.api';

import { normalizeForSearch, type SearchCandidate } from '../lib/start-hub-search';

interface UseStartHubLiveSearchOptions {
  query: string;
  userId: string | null;
  roleCodes: readonly string[];
  permissions?: readonly string[];
  activeCycles: readonly AdmissionCycle[];
}

const LIVE_SEARCH_DEBOUNCE_MS = 220;

export function useStartHubLiveSearch({
  query,
  userId,
  roleCodes,
  permissions,
  activeCycles,
}: UseStartHubLiveSearchOptions) {
  const trimmedQuery = query.trim();
  const [debouncedQuery, setDebouncedQuery] = useState(trimmedQuery);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(trimmedQuery);
    }, LIVE_SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [trimmedQuery]);

  const canReadPrograms = useMemo(
    () => canAccessDashboardPath(roleCodes, '/dashboard/programs', permissions),
    [permissions, roleCodes],
  );
  const canReadCycles = useMemo(
    () => canAccessDashboardPath(roleCodes, '/dashboard/admission-cycles', permissions),
    [permissions, roleCodes],
  );
  const canReadScoring = useMemo(
    () => canAccessDashboardPath(roleCodes, '/dashboard/scoring', permissions),
    [permissions, roleCodes],
  );

  const normalizedCurrent = normalizeForSearch(trimmedQuery);
  const normalizedDebounced = normalizeForSearch(debouncedQuery);
  const shouldFetchRemote = Boolean(userId) && normalizedDebounced.length >= 2;

  const programsQuery = useQuery({
    queryKey: ['staff-start-hub', 'search-programs', debouncedQuery],
    queryFn: () => getPaginatedPrograms({ q: debouncedQuery, limit: 4, page: 1 }),
    enabled: shouldFetchRemote && canReadPrograms,
    staleTime: 30_000,
    retry: false,
  });

  const cyclesQuery = useQuery({
    queryKey: ['staff-start-hub', 'search-cycles', debouncedQuery],
    queryFn: () => listPaginatedAdmissionCycles({ q: debouncedQuery, limit: 4, page: 1 }),
    enabled: shouldFetchRemote && canReadCycles,
    staleTime: 30_000,
    retry: false,
  });

  const ruleSetsQuery = useQuery({
    queryKey: ['staff-start-hub', 'search-rulesets', debouncedQuery],
    queryFn: () => listRuleSets({ q: debouncedQuery, limit: 4, page: 1 }),
    enabled: shouldFetchRemote && canReadScoring,
    staleTime: 30_000,
    retry: false,
  });

  const liveCandidates = useMemo<SearchCandidate[]>(() => {
    const items: SearchCandidate[] = [];
    const seenCycleIds = new Set<string>();

    for (const cycle of activeCycles) {
      seenCycleIds.add(cycle.id);
      const typeLabel = getReviewCycleTypeLabel(cycle.type);
      items.push({
        id: `cycle:${cycle.id}`,
        kind: 'cycle',
        title: cycle.name,
        subtitle: [typeLabel, `Năm học ${cycle.academicYear}`].filter(Boolean).join(' · '),
        tag: 'Đang diễn ra',
        tagTone: 'ok',
        href: `/dashboard/admission-cycles/${encodeURIComponent(cycle.id)}`,
        keywords: `dot xet tuyen ${cycle.academicYear} ${typeLabel}`,
      });
    }

    for (const cycle of cyclesQuery.data?.items ?? []) {
      if (seenCycleIds.has(cycle.id)) {
        continue;
      }
      const typeLabel = getReviewCycleTypeLabel(cycle.type);
      items.push({
        id: `cycle:${cycle.id}`,
        kind: 'cycle',
        title: cycle.name,
        subtitle: [typeLabel, `Năm học ${cycle.academicYear}`].filter(Boolean).join(' · '),
        tag: cycle.status === 'IN_PROGRESS' ? 'Đang diễn ra' : 'Đợt xét',
        tagTone: cycle.status === 'IN_PROGRESS' ? 'ok' : 'neutral',
        href: `/dashboard/admission-cycles/${encodeURIComponent(cycle.id)}`,
        keywords: `dot xet tuyen ${cycle.academicYear} ${typeLabel}`,
      });
    }

    for (const program of programsQuery.data?.items ?? []) {
      const subtitle = [
        program.code,
        program.majorName || program.facultyName,
        program.entryCohortCode ? `Khóa ${program.entryCohortCode}` : null,
      ]
        .filter(Boolean)
        .join(' · ');

      items.push({
        id: `program:${program.id}`,
        kind: 'program',
        title: program.name,
        subtitle,
        tag: 'Chương trình',
        tagTone: 'neutral',
        href: `/dashboard/programs/${encodeURIComponent(program.id)}`,
        keywords: `${program.code} ${program.facultyCode} ${program.facultyName} ${program.majorCode} ${program.majorName} ${program.entryCohortCode}`,
      });
    }

    for (const rs of ruleSetsQuery.data?.items ?? []) {
      const subtitle =
        [
          rs.majorName || rs.managingDepartment,
          rs.entryCohortCode ? `Khóa ${rs.entryCohortCode}` : null,
        ]
          .filter(Boolean)
          .join(' · ') || 'Bộ tiêu chí đánh giá';
      const versionParam = rs.latestVersion?.id
        ? `&versionId=${encodeURIComponent(rs.latestVersion.id)}`
        : '';

      items.push({
        id: `ruleset:${rs.id}`,
        kind: 'ruleset',
        title: rs.name,
        subtitle,
        tag: 'Bộ tiêu chí',
        tagTone: 'neutral',
        href: `/dashboard/scoring?action=manage&ruleSetId=${encodeURIComponent(rs.id)}${versionParam}`,
        keywords: `tieu chi cham diem ${rs.majorCode ?? ''} ${rs.majorName ?? ''} ${rs.managingDepartment ?? ''} ${rs.entryCohortCode ?? ''}`,
      });
    }

    return items;
  }, [activeCycles, cyclesQuery.data?.items, programsQuery.data?.items, ruleSetsQuery.data?.items]);

  const hasRemotePermission = canReadPrograms || canReadCycles || canReadScoring;
  const isDebouncing = normalizedCurrent.length >= 2 && debouncedQuery !== trimmedQuery;
  const isFetchingAny =
    programsQuery.isFetching || cyclesQuery.isFetching || ruleSetsQuery.isFetching;
  const isSearchingRemote =
    Boolean(userId) &&
    hasRemotePermission &&
    normalizedCurrent.length >= 2 &&
    (isDebouncing || isFetchingAny);

  return {
    liveCandidates,
    isSearchingRemote,
  };
}
