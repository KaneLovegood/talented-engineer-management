import { keepPreviousData, queryOptions } from '@tanstack/react-query';

import {
  getCriterionTemplate,
  getReusableCriterion,
  getRuleSet,
  getRuleSetCoordinators,
  getRuleSetFormTemplate,
  getRuleSetUsageDetails,
  getVersionFormTemplate,
  getVersionUsageDetails,
  listCriteria,
  listCriterionTemplates,
  listReusableCriteria,
  listReusableSources,
  listReusableSourceVersions,
  listRuleSets,
  listSystemTemplateCriteria,
  listSystemTemplates,
  listSystemTemplatesForManagement,
  listVersions,
} from '@/features/scoring/api/scoring.api';
import type {
  ListReusableCriteriaParams,
  ListReusableSourcesParams,
  RuleSetListParams,
} from '@/features/scoring/types/scoring.types';

export const scoringQueryKeys = {
  all: ['scoring'] as const,
  criterionTemplates: () => ['scoring', 'criterion-templates'] as const,
  criterionTemplate: (id: string) => ['scoring', 'criterion-templates', id] as const,
  criteria: (versionId: string) => ['scoring', 'criteria', versionId] as const,
  ruleSetsRoot: () => ['scoring', 'rule-sets'] as const,
  ruleSet: (ruleSetId: string) => ['scoring', 'rule-set', ruleSetId] as const,
  ruleSetUsage: (ruleSetId: string) => ['scoring', 'rule-set', ruleSetId, 'usage'] as const,
  ruleSetFormTemplate: (ruleSetId: string, versionId?: string) =>
    versionId
      ? (['scoring', 'rule-set', ruleSetId, 'form-template', versionId] as const)
      : (['scoring', 'rule-set', ruleSetId, 'form-template'] as const),
  versionFormTemplate: (versionId: string) =>
    ['scoring', 'version', versionId, 'form-template'] as const,
  versionUsage: (versionId: string) => ['scoring', 'version', versionId, 'usage'] as const,
  ruleSetCoordinators: (ruleSetId: string) =>
    ['scoring', 'rule-set', ruleSetId, 'coordinators'] as const,
  ruleSets: (params: RuleSetListParams = {}) =>
    [
      ...scoringQueryKeys.ruleSetsRoot(),
      {
        lifecycle: params.lifecycle ?? 'ACTIVE',
        cohort: params.cohort ?? null,
        page: params.page ?? 1,
        limit: params.limit ?? 20,
      },
    ] as const,
  systemTemplateCriteria: (templateId: string) =>
    ['scoring', 'system-templates', templateId, 'criteria'] as const,
  systemTemplates: () => ['scoring', 'system-templates'] as const,
  systemTemplatesManagement: () => ['scoring', 'system-templates', 'manage'] as const,
  versions: (ruleSetId: string) => ['scoring', 'versions', ruleSetId] as const,
  reusableSourcesRoot: () => ['scoring', 'reuse', 'sources'] as const,
  reusableSources: (params: ListReusableSourcesParams) =>
    [
      'scoring',
      'reuse',
      'sources',
      {
        kind: params.kind,
        search: params.search ?? '',
        page: params.page ?? 1,
        limit: params.limit ?? 20,
      },
    ] as const,
  reusableSourceVersions: (sourceId: string, excludeVersionId?: string) =>
    [
      'scoring',
      'reuse',
      'sources',
      sourceId,
      'versions',
      { excludeVersionId: excludeVersionId ?? null },
    ] as const,
  reusableCriteria: (versionId: string, params: ListReusableCriteriaParams = {}) =>
    [
      'scoring',
      'reuse',
      'versions',
      versionId,
      'criteria',
      { page: params.page ?? 1, limit: params.limit ?? 10 },
    ] as const,
  reusableCriterion: (criterionId: string) =>
    ['scoring', 'reuse', 'criteria', criterionId] as const,
};

export const criterionTemplatesQueryOptions = (enabled = true) =>
  queryOptions({
    enabled,
    queryFn: listCriterionTemplates,
    queryKey: scoringQueryKeys.criterionTemplates(),
    staleTime: 30_000,
  });

export const criterionTemplateQueryOptions = (id: string, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(id),
    queryFn: () => getCriterionTemplate(id),
    queryKey: scoringQueryKeys.criterionTemplate(id),
    staleTime: 30_000,
  });

export const ruleSetsQueryOptions = (params: RuleSetListParams = {}, enabled = true) =>
  queryOptions({
    enabled,
    placeholderData: keepPreviousData,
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

export const ruleSetCoordinatorsQueryOptions = (ruleSetId: string, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(ruleSetId),
    queryFn: () => getRuleSetCoordinators(ruleSetId),
    queryKey: scoringQueryKeys.ruleSetCoordinators(ruleSetId),
    staleTime: 30_000,
  });

export const ruleSetFormTemplateQueryOptions = (
  ruleSetId: string,
  enabled = true,
  versionId?: string,
) =>
  queryOptions({
    enabled: enabled && Boolean(ruleSetId),
    queryFn: () => getRuleSetFormTemplate(ruleSetId, versionId),
    queryKey: scoringQueryKeys.ruleSetFormTemplate(ruleSetId, versionId),
    staleTime: 30_000,
  });

export const versionFormTemplateQueryOptions = (versionId: string, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(versionId),
    queryFn: () => getVersionFormTemplate(versionId),
    queryKey: scoringQueryKeys.versionFormTemplate(versionId),
    staleTime: 30_000,
  });

export const versionUsageQueryOptions = (versionId: string, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(versionId),
    queryFn: () => getVersionUsageDetails(versionId),
    queryKey: scoringQueryKeys.versionUsage(versionId),
    staleTime: 0,
  });

export const ruleSetUsageQueryOptions = (ruleSetId: string, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(ruleSetId),
    queryFn: () => getRuleSetUsageDetails(ruleSetId),
    queryKey: scoringQueryKeys.ruleSetUsage(ruleSetId),
    staleTime: 0,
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

export const systemTemplateCriteriaQueryOptions = (templateId: string, enabled = true) =>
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

export const reusableSourcesQueryOptions = (params: ListReusableSourcesParams, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(params.kind),
    placeholderData: keepPreviousData,
    queryFn: () => listReusableSources(params),
    queryKey: scoringQueryKeys.reusableSources(params),
    staleTime: 30_000,
  });

export const reusableSourceVersionsQueryOptions = (
  sourceId: string,
  excludeVersionId?: string,
  enabled = true,
) =>
  queryOptions({
    enabled: enabled && Boolean(sourceId),
    queryFn: () => listReusableSourceVersions(sourceId, excludeVersionId),
    queryKey: scoringQueryKeys.reusableSourceVersions(sourceId, excludeVersionId),
    staleTime: 30_000,
  });

export const reusableCriteriaQueryOptions = (
  versionId: string,
  params: ListReusableCriteriaParams = {},
  enabled = true,
) =>
  queryOptions({
    enabled: enabled && Boolean(versionId),
    placeholderData: keepPreviousData,
    queryFn: () => listReusableCriteria(versionId, params),
    queryKey: scoringQueryKeys.reusableCriteria(versionId, params),
    staleTime: 30_000,
  });

export const reusableCriterionQueryOptions = (criterionId: string, enabled = true) =>
  queryOptions({
    enabled: enabled && Boolean(criterionId),
    queryFn: () => getReusableCriterion(criterionId),
    queryKey: scoringQueryKeys.reusableCriterion(criterionId),
    staleTime: 5 * 60_000,
  });
