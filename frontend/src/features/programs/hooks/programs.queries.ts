import { queryOptions } from "@tanstack/react-query";

import {
  getCriteriaProfile,
  getCriteriaProfiles,
  getProgramCreationOptions,
  getPrograms,
} from "@/features/programs/api/programs.api";

export const programQueryKeys = {
  all: ["programs"] as const,
  creationOptions: () => ["programs", "creation-options"] as const,
  criteriaProfiles: () => ["programs", "criteria-profiles"] as const,
  detail: (programId: string) => ["programs", "detail", programId] as const,
  list: () => ["programs", "list"] as const,
  profile: (profileId: string) =>
    ["programs", "criteria-profile", profileId] as const,
};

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

export const criteriaProfileQueryOptions = (profileId: string) =>
  queryOptions({
    enabled: Boolean(profileId),
    queryFn: () => getCriteriaProfile(profileId),
    queryKey: programQueryKeys.profile(profileId),
  });

export const criteriaProfilesQueryOptions = (enabled = true) =>
  queryOptions({
    enabled,
    queryFn: getCriteriaProfiles,
    queryKey: programQueryKeys.criteriaProfiles(),
    staleTime: 5 * 60_000,
  });
