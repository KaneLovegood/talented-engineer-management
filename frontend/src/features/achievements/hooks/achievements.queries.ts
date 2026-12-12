import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import {
  getAchievement,
  getAchievementType,
  getAchievementTypes,
  getAdmissionCycle,
  getAdmissionCycles,
  getApplicationFormPrefill,
  getMyAchievements,
  getMyApplication,
  getMyApplicationById,
  getMyApplications,
} from '@/features/achievements/api/achievements.api';
import { normalizeApiError } from '@/lib/api-error';

/**
 * `applications()` is the attempt list and the prefix that invalidates every
 * application query. The current attempt of a cycle and one exact historical
 * attempt sit under distinct child keys, so refreshing one can never overwrite
 * the other in the cache.
 */
export const achievementQueryKeys = {
  all: ['achievements'] as const,
  applicationById: (applicationId: string) =>
    ['achievements', 'applications', 'by-id', applicationId] as const,
  applications: () => ['achievements', 'applications'] as const,
  currentApplication: (cycleId: string) =>
    ['achievements', 'applications', 'current', cycleId] as const,
  cycles: () => ['achievements', 'cycles'] as const,
  cycle: (cycleId: string) => ['achievements', 'cycles', cycleId] as const,
  formPrefill: (cycleId: string) => ['achievements', 'cycles', cycleId, 'prefill'] as const,
  mine: () => ['achievements', 'mine'] as const,
  types: () => ['achievements', 'types'] as const,
};

export const achievementTypesQueryOptions = (enabled = true) =>
  queryOptions({
    enabled,
    placeholderData: keepPreviousData,
    queryFn: getAchievementTypes,
    queryKey: achievementQueryKeys.types(),
    staleTime: 5 * 60_000,
  });

export const myAchievementsQueryOptions = (enabled = true) =>
  queryOptions({
    enabled,
    placeholderData: keepPreviousData,
    queryFn: getMyAchievements,
    queryKey: achievementQueryKeys.mine(),
    staleTime: 30_000,
  });

export const admissionCyclesQueryOptions = (enabled = true) =>
  queryOptions({
    enabled,
    placeholderData: keepPreviousData,
    queryFn: getAdmissionCycles,
    queryKey: achievementQueryKeys.cycles(),
    staleTime: 30_000,
  });

export const admissionCycleQueryOptions = (cycleId: string, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(cycleId),
    queryFn: () => getAdmissionCycle(cycleId),
    queryKey: achievementQueryKeys.cycle(cycleId),
    retry: (count, error) => count < 1 && normalizeApiError(error).status !== 404,
    staleTime: 30_000,
  });

export const achievementByIdQueryOptions = (id: string, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(id),
    placeholderData: keepPreviousData,
    queryFn: () => getAchievement(id),
    queryKey: ['achievements', 'by-id', id] as const,
    staleTime: 60_000,
  });

export const achievementTypeQueryOptions = (id: string, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(id),
    placeholderData: keepPreviousData,
    queryFn: () => getAchievementType(id),
    queryKey: ['achievements', 'types', id] as const,
  });
export const myApplicationsQueryOptions = (enabled = true) =>
  queryOptions({
    enabled,
    placeholderData: keepPreviousData,
    queryFn: getMyApplications,
    queryKey: achievementQueryKeys.applications(),
    staleTime: 15_000,
  });

export const myApplicationQueryOptions = (cycleId: string, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(cycleId),
    queryFn: () => getMyApplication(cycleId),
    queryKey: achievementQueryKeys.currentApplication(cycleId),
    staleTime: 15_000,
  });

export const myApplicationByIdQueryOptions = (applicationId: string, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(applicationId),
    queryFn: () => getMyApplicationById(applicationId),
    queryKey: achievementQueryKeys.applicationById(applicationId),
    staleTime: 15_000,
  });

export const applicationFormPrefillQueryOptions = (cycleId: string, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(cycleId),
    queryFn: () => getApplicationFormPrefill(cycleId),
    queryKey: achievementQueryKeys.formPrefill(cycleId),
    staleTime: 5 * 60_000,
  });
