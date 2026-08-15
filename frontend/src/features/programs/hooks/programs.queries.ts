import { queryOptions } from '@tanstack/react-query';

import {
  getCriteriaProfile,
  getCriteriaProfiles,
  getProgramCreationOptions,
  getPrograms,
} from '@/features/programs/api/programs.api';

export const programQueryKeys = {
  all: ['programs'] as const,
  creationOptions: () => ['programs', 'creation-options'] as const,
  detail: (programId: string) => ['programs', 'detail', programId] as const,
  criteriaProfiles: () => ['programs', 'removed-criteria-profiles'] as const,
  list: () => ['programs', 'list'] as const,
};

export const criteriaProfileQueryOptions = (profileId: string) =>
  queryOptions({
    enabled: false && Boolean(profileId),
    queryFn: () => getCriteriaProfile(profileId),
    queryKey: ['programs', 'removed-criteria-profile', profileId] as const,
  });
export const criteriaProfilesQueryOptions = (enabled = true) =>
  queryOptions({
    enabled,
    queryFn: getCriteriaProfiles,
    queryKey: programQueryKeys.criteriaProfiles(),
  });

export const programsQueryOptions = () =>
  queryOptions({
    queryFn: getPrograms,
    queryKey: programQueryKeys.list(),
  });

export const programCreationOptionsQueryOptions = () =>
  queryOptions({
    queryFn: getProgramCreationOptions,
    queryKey: programQueryKeys.creationOptions(),
  });
