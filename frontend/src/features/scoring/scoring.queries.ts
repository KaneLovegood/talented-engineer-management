import { queryOptions } from "@tanstack/react-query";

import { listCriteria, listRuleSets, listVersions } from "./scoring-api";

export const scoringQueryKeys = {
  all: ["scoring"] as const,
  criteria: (versionId: string) =>
    ["scoring", "criteria", versionId] as const,
  ruleSets: () => ["scoring", "rule-sets"] as const,
  versions: (ruleSetId: string) =>
    ["scoring", "versions", ruleSetId] as const,
};

export const ruleSetsQueryOptions = (enabled = true) =>
  queryOptions({
    enabled,
    queryFn: listRuleSets,
    queryKey: scoringQueryKeys.ruleSets(),
  });

export const versionsQueryOptions = (ruleSetId: string) =>
  queryOptions({
    enabled: Boolean(ruleSetId),
    queryFn: () => listVersions(ruleSetId),
    queryKey: scoringQueryKeys.versions(ruleSetId),
  });

export const criteriaQueryOptions = (versionId: string) =>
  queryOptions({
    enabled: Boolean(versionId),
    queryFn: () => listCriteria(versionId),
    queryKey: scoringQueryKeys.criteria(versionId),
  });
