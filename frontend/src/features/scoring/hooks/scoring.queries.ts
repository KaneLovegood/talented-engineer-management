import { queryOptions } from "@tanstack/react-query";

import {
  getCriterionCatalog,
  getRuleSet,
  listCriteria,
  listRuleSets,
  listSystemTemplateCriteria,
  listSystemTemplates,
  listSystemTemplatesForManagement,
  listVersions,
} from "@/features/scoring/api/scoring.api";
import type { RuleSetListParams } from "@/features/scoring/types/scoring.types";

export const scoringQueryKeys = {
  all: ["scoring"] as const,
  criterionCatalog: () => ["scoring", "criterion-catalog"] as const,
  criteria: (versionId: string) =>
    ["scoring", "criteria", versionId] as const,
  ruleSetsRoot: () => ["scoring", "rule-sets"] as const,
  ruleSet: (ruleSetId: string) =>
    ["scoring", "rule-set", ruleSetId] as const,
  ruleSets: (params: RuleSetListParams = {}) =>
    [
      ...scoringQueryKeys.ruleSetsRoot(),
      {
        lifecycle: params.lifecycle ?? "ACTIVE",
        cohort: params.cohort ?? null,
        page: params.page ?? 1,
        limit: params.limit ?? 20,
      },
    ] as const,
  systemTemplateCriteria: (templateId: string) =>
    ["scoring", "system-templates", templateId, "criteria"] as const,
  systemTemplates: () => ["scoring", "system-templates"] as const,
  systemTemplatesManagement: () => ["scoring", "system-templates", "manage"] as const,
  versions: (ruleSetId: string) =>
    ["scoring", "versions", ruleSetId] as const,
};

export const criterionCatalogQueryOptions = () =>
  queryOptions({
    queryFn: getCriterionCatalog,
    queryKey: scoringQueryKeys.criterionCatalog(),
    staleTime: Number.POSITIVE_INFINITY,
  });

export const ruleSetsQueryOptions = (
  params: RuleSetListParams = {},
  enabled = true,
) =>
  queryOptions({
    enabled,
    queryFn: () => listRuleSets(params),
    queryKey: scoringQueryKeys.ruleSets(params),
    staleTime: 30_000,
  });

export const ruleSetQueryOptions = (ruleSetId: string, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(ruleSetId),
    queryFn: () => getRuleSet(ruleSetId),
    queryKey: scoringQueryKeys.ruleSet(ruleSetId),
    staleTime: 30_000,
  });



export const systemTemplatesQueryOptions = (enabled = true) =>
  queryOptions({
    enabled,
    queryFn: listSystemTemplates,
    queryKey: scoringQueryKeys.systemTemplates(),
    staleTime: 5 * 60_000,
  });

export const systemTemplatesManagementQueryOptions = (enabled = true) =>
  queryOptions({
    enabled,
    queryFn: listSystemTemplatesForManagement,
    queryKey: scoringQueryKeys.systemTemplatesManagement(),
  });

export const systemTemplateCriteriaQueryOptions = (
  templateId: string,
  enabled = true,
) =>
  queryOptions({
    enabled: enabled && Boolean(templateId),
    queryFn: () => listSystemTemplateCriteria(templateId),
    queryKey: scoringQueryKeys.systemTemplateCriteria(templateId),
    staleTime: 5 * 60_000,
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
