import { queryOptions } from '@tanstack/react-query';

import {
  getAchievementType,
  getAchievementTypes,
  getActiveApplication,
  getActiveCycle,
  getMyAchievements,
} from '@/features/achievements/api/achievements.api';

export const achievementQueryKeys = {
  activeApplication: () => ['achievements', 'active-application'] as const,
  activeCycle: () => ['achievements', 'active-cycle'] as const,
  all: ['achievements'] as const,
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

export const activeCycleQueryOptions = () =>
  queryOptions({
    queryFn: getActiveCycle,
    queryKey: achievementQueryKeys.activeCycle(),
  });

export const activeApplicationQueryOptions = () =>
  queryOptions({
    queryFn: getActiveApplication,
    queryKey: achievementQueryKeys.activeApplication(),
  });

export const achievementTypeQueryOptions = (id: string, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(id),
    queryFn: () => getAchievementType(id),
    queryKey: ['achievements', 'types', id] as const,
  });
