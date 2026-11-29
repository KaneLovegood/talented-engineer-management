import axios from 'axios';

import { apiClient } from '@/features/auth/api/auth.api';
import type {
  CreateCriterionTemplateInput,
  CreateRuleSetInput,
  CriterionInput,
  CriterionTemplateResponse,
  DeleteBlockedResponsePayload,
  EvaluationCriterion,
  ListReusableCriteriaParams,
  ListReusableSourcesParams,
  ReusableCriteriaListResponse,
  ReusableSourceListResponse,
  ReusableSourceVersionsResponse,
  RuleSetFormTemplateResponse,
  RuleSetListParams,
  RuleSetVersion,
  ScoringRuleSet,
  ScoringRuleSetListResponse,
  SystemScoringTemplate,
  UpdateCriterionTemplateInput,
  UpdateRuleSetInput,
  VersionUsageDetailsResponse,
} from '@/features/scoring/types/scoring.types';
import { getApiErrorMessage } from '@/lib/api-error';

export async function listCriterionTemplates(): Promise<CriterionTemplateResponse[]> {
  return (await apiClient.get<CriterionTemplateResponse[]>('/scoring/criterion-templates')).data;
}

export async function getCriterionTemplate(id: string): Promise<CriterionTemplateResponse> {
  return (await apiClient.get<CriterionTemplateResponse>(`/scoring/criterion-templates/${id}`))
    .data;
}

export async function createCriterionTemplate(
  input: CreateCriterionTemplateInput,
): Promise<CriterionTemplateResponse> {
  return (await apiClient.post<CriterionTemplateResponse>('/scoring/criterion-templates', input))
    .data;
}

export async function updateCriterionTemplate(
  id: string,
  input: UpdateCriterionTemplateInput,
): Promise<CriterionTemplateResponse> {
  return (
    await apiClient.put<CriterionTemplateResponse>(`/scoring/criterion-templates/${id}`, input)
  ).data;
}

export async function deleteCriterionTemplate(id: string): Promise<void> {
  await apiClient.delete(`/scoring/criterion-templates/${id}`);
}

export async function listRuleSets(
  params: RuleSetListParams = {},
): Promise<ScoringRuleSetListResponse> {
  return (
    await apiClient.get<ScoringRuleSetListResponse>('/scoring/rule-sets', {
      params: {
        lifecycle: params.lifecycle ?? 'ACTIVE',
        cohort: params.cohort,
        page: params.page ?? 1,
        limit: params.limit ?? 20,
        q: params.q,
        status: params.status,
        templateKind: params.templateKind,
        publicationScope: params.publicationScope,
      },
    })
  ).data;
}

export async function getRuleSet(ruleSetId: string): Promise<ScoringRuleSet> {
  return (await apiClient.get<ScoringRuleSet>(`/scoring/rule-sets/${ruleSetId}`)).data;
}

export async function createRuleSet(
  input: CreateRuleSetInput & {
    systemCriteriaProfileId?: string;
    systemCriterionCodes?: string[];
  },
): Promise<ScoringRuleSet> {
  return (await apiClient.post<ScoringRuleSet>('/scoring/rule-sets', input)).data;
}

export async function updateRuleSet(
  ruleSetId: string,
  input: UpdateRuleSetInput,
): Promise<ScoringRuleSet> {
  return (await apiClient.put<ScoringRuleSet>(`/scoring/rule-sets/${ruleSetId}`, input)).data;
}

export async function getRuleSetFormTemplate(
  ruleSetId: string,
  versionId?: string,
): Promise<RuleSetFormTemplateResponse> {
  return (
    await apiClient.get<RuleSetFormTemplateResponse>(
      `/scoring/rule-sets/${ruleSetId}/form-template`,
      { params: versionId ? { versionId } : undefined },
    )
  ).data;
}

export async function updateRuleSetFormTemplate(
  ruleSetId: string,
  template: RuleSetFormTemplateResponse['applicationFormTemplate'],
): Promise<RuleSetFormTemplateResponse> {
  return (
    await apiClient.put<RuleSetFormTemplateResponse>(
      `/scoring/rule-sets/${ruleSetId}/form-template`,
      { applicationFormTemplate: template ?? { blocks: [] } },
    )
  ).data;
}

export async function getVersionFormTemplate(
  versionId: string,
): Promise<RuleSetFormTemplateResponse> {
  return (
    await apiClient.get<RuleSetFormTemplateResponse>(`/scoring/versions/${versionId}/form-template`)
  ).data;
}

export async function updateVersionFormTemplate(
  versionId: string,
  template: RuleSetFormTemplateResponse['applicationFormTemplate'],
): Promise<RuleSetFormTemplateResponse> {
  return (
    await apiClient.put<RuleSetFormTemplateResponse>(
      `/scoring/versions/${versionId}/form-template`,
      { applicationFormTemplate: template ?? { blocks: [] } },
    )
  ).data;
}

export async function listSystemTemplates(): Promise<SystemScoringTemplate[]> {
  return (await apiClient.get<SystemScoringTemplate[]>('/scoring/system-templates')).data;
}

export async function listSystemTemplatesForManagement(): Promise<SystemScoringTemplate[]> {
  return (await apiClient.get<SystemScoringTemplate[]>('/scoring/system-templates/manage')).data;
}

export async function createSystemTemplate(input: {
  templateKind: SystemScoringTemplate['templateKind'];
  name: string;
  description: string;
  authorName?: string;
  authorRole?: string;
}): Promise<SystemScoringTemplate> {
  return (await apiClient.post<SystemScoringTemplate>('/scoring/system-templates', input)).data;
}

export async function listSystemTemplateCriteria(
  templateId: string,
): Promise<EvaluationCriterion[]> {
  return (
    await apiClient.get<EvaluationCriterion[]>(`/scoring/system-templates/${templateId}/criteria`)
  ).data;
}

export async function deactivateRuleSet(ruleSetId: string): Promise<ScoringRuleSet> {
  return (await apiClient.post<ScoringRuleSet>(`/scoring/rule-sets/${ruleSetId}/deactivate`)).data;
}

export async function activateRuleSet(ruleSetId: string): Promise<ScoringRuleSet> {
  return (await apiClient.post<ScoringRuleSet>(`/scoring/rule-sets/${ruleSetId}/activate`)).data;
}

export async function archiveRuleSet(ruleSetId: string): Promise<ScoringRuleSet> {
  return (await apiClient.post<ScoringRuleSet>(`/scoring/rule-sets/${ruleSetId}/archive`)).data;
}

export async function deleteRuleSet(ruleSetId: string): Promise<void> {
  await apiClient.delete(`/scoring/rule-sets/${ruleSetId}`);
}

export async function getRuleSetUsageDetails(
  ruleSetId: string,
): Promise<VersionUsageDetailsResponse> {
  return (await apiClient.get<VersionUsageDetailsResponse>(`/scoring/rule-sets/${ruleSetId}/usage`))
    .data;
}

export async function listVersions(ruleSetId: string): Promise<RuleSetVersion[]> {
  return (await apiClient.get<RuleSetVersion[]>(`/scoring/rule-sets/${ruleSetId}/versions`)).data;
}

export async function cloneVersion(
  ruleSetId: string,
  sourceVersionId?: string,
): Promise<RuleSetVersion> {
  return (
    await apiClient.post<RuleSetVersion>(`/scoring/rule-sets/${ruleSetId}/versions`, {
      sourceVersionId,
    })
  ).data;
}

export async function deactivateVersion(versionId: string): Promise<RuleSetVersion> {
  return (await apiClient.post<RuleSetVersion>(`/scoring/versions/${versionId}/deactivate`)).data;
}

export async function activateVersion(versionId: string): Promise<RuleSetVersion> {
  return (await apiClient.post<RuleSetVersion>(`/scoring/versions/${versionId}/activate`)).data;
}

export async function listCriteria(versionId: string): Promise<EvaluationCriterion[]> {
  return (await apiClient.get<EvaluationCriterion[]>(`/scoring/versions/${versionId}/criteria`))
    .data;
}

export async function archiveVersion(versionId: string): Promise<RuleSetVersion> {
  return (await apiClient.post<RuleSetVersion>(`/scoring/versions/${versionId}/archive`)).data;
}

export async function deleteVersion(versionId: string): Promise<void> {
  await apiClient.delete(`/scoring/versions/${versionId}`);
}

export async function getVersionUsageDetails(
  versionId: string,
): Promise<VersionUsageDetailsResponse> {
  return (await apiClient.get<VersionUsageDetailsResponse>(`/scoring/versions/${versionId}/usage`))
    .data;
}

export function extractDeleteBlockedPayload(error: unknown): DeleteBlockedResponsePayload | null {
  if (!axios.isAxiosError(error)) {
    return null;
  }
  const data = error.response?.data as Partial<DeleteBlockedResponsePayload> | undefined;
  if (
    !data ||
    (data.code !== 'SCORING_RULE_SET_DELETE_BLOCKED' &&
      data.code !== 'SCORING_RULE_SET_VERSION_DELETE_BLOCKED')
  ) {
    return null;
  }
  return data as DeleteBlockedResponsePayload;
}

export async function patchCriterion(
  criterionId: string,
  payload: Partial<CriterionInput>,
): Promise<EvaluationCriterion> {
  const { code: _code, ...data } = payload;
  return (await apiClient.patch<EvaluationCriterion>(`/scoring/criteria/${criterionId}`, data))
    .data;
}

export async function saveCriterion(
  versionId: string,
  input: CriterionInput,
  criterionId?: string,
  options?: { isPartial?: boolean; diff?: Partial<CriterionInput> },
): Promise<EvaluationCriterion> {
  if (criterionId && options?.isPartial && options?.diff) {
    return patchCriterion(criterionId, options.diff);
  }
  const { code: _code, ...payload } = input;
  if (criterionId) {
    return (await apiClient.put<EvaluationCriterion>(`/scoring/criteria/${criterionId}`, payload))
      .data;
  }
  return (
    await apiClient.post<EvaluationCriterion>(`/scoring/versions/${versionId}/criteria`, payload)
  ).data;
}

export async function copyCriteria(
  versionId: string,
  criterionIds: string[],
  options: { copyFormTemplate?: boolean; sourceVersionId?: string } = {},
): Promise<EvaluationCriterion[]> {
  return (
    await apiClient.post<EvaluationCriterion[]>(`/scoring/versions/${versionId}/criteria/copy`, {
      criterionIds,
      ...options,
    })
  ).data;
}

export async function deleteCriterion(id: string): Promise<void> {
  await apiClient.delete(`/scoring/criteria/${id}`);
}

export async function publishVersion(version: RuleSetVersion): Promise<RuleSetVersion> {
  return (
    await apiClient.post<RuleSetVersion>(`/scoring/versions/${version.id}/publish`, {
      expectedUpdatedAt: version.updatedAt,
    })
  ).data;
}

export async function getRuleSetCoordinators(
  ruleSetId: string,
): Promise<
  Array<{ code?: string; email: string; id: string; majorCodes: string[]; name: string }>
> {
  return (
    await apiClient.get<
      Array<{ code?: string; email: string; id: string; majorCodes: string[]; name: string }>
    >(`/scoring/rule-sets/${ruleSetId}/coordinators`)
  ).data;
}

export async function listReusableSources(
  params: ListReusableSourcesParams,
): Promise<ReusableSourceListResponse> {
  return (
    await apiClient.get<ReusableSourceListResponse>('/scoring/reuse/sources', {
      params: {
        kind: params.kind,
        search: params.search?.trim() || undefined,
        page: params.page ?? 1,
        limit: params.limit ?? 20,
        excludeRuleSetId: params.excludeRuleSetId?.trim() || undefined,
      },
    })
  ).data;
}

export async function listReusableSourceVersions(
  sourceId: string,
  excludeVersionId?: string,
): Promise<ReusableSourceVersionsResponse> {
  return (
    await apiClient.get<ReusableSourceVersionsResponse>(
      `/scoring/reuse/sources/${sourceId}/versions`,
      {
        params: excludeVersionId ? { excludeVersionId } : undefined,
      },
    )
  ).data;
}

export async function listReusableCriteria(
  versionId: string,
  params: ListReusableCriteriaParams = {},
): Promise<ReusableCriteriaListResponse> {
  return (
    await apiClient.get<ReusableCriteriaListResponse>(
      `/scoring/reuse/versions/${versionId}/criteria`,
      {
        params: {
          page: params.page ?? 1,
          limit: params.limit ?? 10,
        },
      },
    )
  ).data;
}

export async function getReusableCriterion(criterionId: string): Promise<EvaluationCriterion> {
  return (await apiClient.get<EvaluationCriterion>(`/scoring/reuse/criteria/${criterionId}`)).data;
}

export function scoringErrorMessage(error: unknown): string {
  if (!axios.isAxiosError(error)) {
    return 'Đã xảy ra lỗi. Vui lòng thử lại.';
  }
  const body = error.response?.data as
    { message?: string | string[]; issues?: Array<{ message: string }> } | undefined;
  if (body?.issues?.length) {
    return body.issues.map((issue) => issue.message).join(' ');
  }
  if (Array.isArray(body?.message)) {
    return body.message.join(' ');
  }
  return typeof body?.message === 'string' && body.message.trim()
    ? body.message
    : getApiErrorMessage(error);
}
export * from './scoring-active-edit.api';
export * from './scoring-sharing.api';
