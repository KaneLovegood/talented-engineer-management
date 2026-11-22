'use client';

import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';

import { admissionCycleErrorMessage } from '@/features/admission-cycles/api/admission-cycles.api';
import { cycleCreationProgramsQueryOptions } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import type { CycleCreationProgramItem } from '@/features/admission-cycles/types/admission-cycle.types';

const PAGE_LIMIT = 8;
const SEARCH_DEBOUNCE_MS = 250;

/**
 * Server-side searchable & paginated Program Picker state for Cycle Creation Step 1.
 * Debounces search input, filters by cohort on MongoDB, caches cohorts across pages,
 * and exposes inline error + retry controls if the lookup fails.
 */
export function useCycleProgramPicker(enabled: boolean) {
  const [searchInput, setSearchInputRaw] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCohort, setSelectedCohortRaw] = useState('');
  const [page, setPage] = useState(1);
  const [accumulatedItems, setAccumulatedItems] = useState<CycleCreationProgramItem[]>([]);
  const [stickyCohorts, setStickyCohorts] = useState<string[]>([]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const query = useQuery(
    cycleCreationProgramsQueryOptions(
      {
        cohort: selectedCohort || undefined,
        limit: PAGE_LIMIT,
        page,
        q: debouncedSearch || undefined,
      },
      enabled,
    ),
  );

  useEffect(() => {
    if (!query.data || query.isPlaceholderData) {
      return;
    }
    if (query.data.availableCohorts.length > 0) {
      setStickyCohorts(query.data.availableCohorts);
    }
    const pageItems = query.data.items;
    setAccumulatedItems((prev) => {
      if (page === 1) {
        return pageItems;
      }
      const seen = new Set(prev.map((item) => item.id));
      const merged = [...prev];
      for (const item of pageItems) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          merged.push(item);
        }
      }
      return merged;
    });
  }, [page, query.data, query.isPlaceholderData]);

  const setSearchInput = useCallback((value: string) => {
    setSearchInputRaw(value);
  }, []);

  const setSelectedCohort = useCallback((cohort: string) => {
    setSelectedCohortRaw(cohort);
    setPage(1);
  }, []);

  const loadMore = useCallback(() => {
    if (query.data?.pagination.hasNextPage && !query.isFetching) {
      setPage((prev) => prev + 1);
    }
  }, [query.data?.pagination.hasNextPage, query.isFetching]);

  const retry = useCallback(() => {
    void query.refetch();
  }, [query]);

  const items =
    page === 1 && query.data && !query.isPlaceholderData ? query.data.items : accumulatedItems;

  return {
    availableCohorts: query.data?.availableCohorts.length
      ? query.data.availableCohorts
      : stickyCohorts,
    debouncedSearch,
    errorMessage: query.isError ? admissionCycleErrorMessage(query.error) : null,
    hasNextPage: Boolean(query.data?.pagination.hasNextPage),
    isError: query.isError,
    isFetching: query.isFetching,
    isLoading: query.isLoading,
    items,
    loadMore,
    retry,
    searchInput,
    selectedCohort,
    setSearchInput,
    setSelectedCohort,
    total: query.data?.pagination.total ?? items.length,
  };
}

export type CycleProgramPickerState = ReturnType<typeof useCycleProgramPicker>;
