import { queryOptions } from '@tanstack/react-query';

import {
  getAchievementType,
  getAchievementTypes,
  getAdmissionCycle,
  getAdmissionCycles,
  getApplicationFormPrefill,
  getMyApplication,
  getMyAchievements,
  getMyApplications,
} from '@/features/achievements/api/achievements.api';

export const achievementQueryKeys = {
  all: ['achievements'] as const,
  application: (cycleId: string) => ['achievements', 'applications', cycleId] as const,
  applications: () => ['achievements', 'applications'] as const,
  cycle: (cycleId: string) => ['achievements', 'cycles', cycleId] as const,
  cycles: () => ['achievements', 'cycles'] as const,
  formPrefill: (cycleId: string) => ['achievements', 'cycles', cycleId, 'prefill'] as const,
  mine: () => ['achievements', 'mine'] as const,
  types: () => ['achievements', 'types'] as const,
};

export const achievementTypesQueryOptions = (enabled = true) =>
  queryOptions({
    enabled,
    queryFn: getAchievementTypes,
    queryKey: achievementQueryKeys.types(),
    staleTime: 5 * 60_000,
  });

export const myAchievementsQueryOptions = (enabled = true) =>
  queryOptions({
    enabled,
    queryFn: getMyAchievements,
    queryKey: achievementQueryKeys.mine(),
  });

export const admissionCyclesQueryOptions = (enabled = true) =>
  queryOptions({
    enabled,
    queryFn: getAdmissionCycles,
    queryKey: achievementQueryKeys.cycles(),
    staleTime: 30_000,
  });

export const admissionCycleQueryOptions = (cycleId: string, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(cycleId),
    queryFn: () => getAdmissionCycle(cycleId),
    queryKey: achievementQueryKeys.cycle(cycleId),
    staleTime: 30_000,
  });

export const achievementTypeQueryOptions = (id: string, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(id),
    queryFn: () => getAchievementType(id),
    queryKey: ['achievements', 'types', id] as const,
  });
export const myApplicationsQueryOptions = (enabled = true) =>
  queryOptions({
    enabled,
    queryFn: getMyApplications,
    queryKey: achievementQueryKeys.applications(),
    staleTime: 15_000,
  });

export const myApplicationQueryOptions = (cycleId: string, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(cycleId),
    queryFn: () => getMyApplication(cycleId),
    queryKey: achievementQueryKeys.application(cycleId),
    staleTime: 15_000,
  });

export const applicationFormPrefillQueryOptions = (cycleId: string, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(cycleId),
    queryFn: () => getApplicationFormPrefill(cycleId),
    queryKey: achievementQueryKeys.formPrefill(cycleId),
    staleTime: 5 * 60_000,
  });

