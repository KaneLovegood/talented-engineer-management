import type { EmbeddedScoringRule } from '../schemas/scoring-set-version.schema';
import type {
  CriterionDefinitionResponse,
  EvaluationCriterionResponse,
  ReusableCriterionSummary,
  ReusableSourceKind,
  ReusableSourceListResponse,
  ReusableSourceSummary,
  RuleSetVersionResponse,
  RuleSetVersionUsage,
  ScoringRuleResponse,
} from '../scoring.types';

/** Map entity sang response (pure), tách từ scoring.service.ts (không đổi logic). */
export function mapVersion(
  version: Record<string, any>,
  usage?: RuleSetVersionUsage,
): RuleSetVersionResponse {
  return {
    id: version._id,
    ruleSetId: version.scoringRuleSetId,
    versionNumber: version.versionNumber,
    status: version.status,
    createdAt: new Date(version.createdAt).toISOString(),
    updatedAt: new Date(version.updatedAt).toISOString(),
    publishedAt: version.publishedAt ? new Date(version.publishedAt).toISOString() : null,
    archivedAt: version.archivedAt ? new Date(version.archivedAt).toISOString() : null,
    isActive: version.isActive !== false,
    editingForActiveCycles: version.editingForActiveCycles === true,
    scoringPolicy: version.scoringPolicy ?? 'LEGACY',
    ...(usage ? { usage } : {}),
  };
}

export function paginateReusableSources(
  sources: ReusableSourceSummary[],
  page: number,
  limit: number,
): ReusableSourceListResponse {
  return {
    items: sources.slice((page - 1) * limit, page * limit),
    pagination: pagination(page, limit, sources.length),
  };
}

export function pagination(page: number, limit: number, total: number) {
  const totalPages = Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
}

export function mapReusableSource(
  source: Record<string, any>,
  criterionCount?: number,
  hasFormTemplate?: boolean,
): ReusableSourceSummary {
  const kind: ReusableSourceKind = source.isSystemTemplate ? 'SYSTEM' : 'RULE_SET';
  return {
    id: source._id,
    kind,
    sourceOrigin: source.isSystemTemplate ? 'SYSTEM_RULE_SET' : 'RULE_SET',
    name: source.name,
    entryCohortCode: source.entryCohortCode,
    ...(source.templateKind ? { templateKind: source.templateKind } : {}),
    ...(criterionCount !== undefined ? { criterionCount } : {}),
    ...(source.publicationScope ? { publicationScope: source.publicationScope } : {}),
    ...(source.majorCode !== undefined ? { majorCode: source.majorCode ?? null } : {}),
    ...(source.majorName !== undefined ? { majorName: source.majorName ?? null } : {}),
    ...(source.managingDepartment !== undefined
      ? { managingDepartment: source.managingDepartment ?? null }
      : {}),
    ...(typeof source.description === 'string' ? { description: source.description } : {}),
    ...(hasFormTemplate !== undefined ? { hasFormTemplate } : {}),
  };
}

export function mapReusableCriterion(
  criterion: Record<string, any>,
  ruleCount: number,
  versionId?: string,
): ReusableCriterionSummary {
  const { rules: _, ...summary } = mapCriterion(criterion, [], versionId);
  return { ...summary, ruleCount };
}

export function mapCriterionDefinition(
  definition: Record<string, any>,
): CriterionDefinitionResponse {
  return {
    id: String(definition._id),
    code: definition.code,
    name: definition.name,
    description: definition.description ?? '',
    configurationType: definition.configurationType ?? 'STANDARD',
    attributesSchema: definition.attributesSchema ?? [],
    schemas: definition.schemas ?? [],
    currentSchemaVersion: definition.currentSchemaVersion ?? 1,
    createdByUserId: definition.createdByUserId ?? null,
    facultyCode: definition.facultyCode ?? null,
    isCriterionDefinition: true,
    majorCode: definition.majorCode ?? null,
    publicationScope: definition.publicationScope,
  };
}

export function mapGpaConfigForResponse(
  config: Record<string, any> | null,
): Record<string, any> | null {
  if (!config) {
    return null;
  }
  const perIncrement = config.scorePerIncrement ?? config.pointsPerIncrement;
  if (perIncrement === undefined) {
    return config;
  }
  return {
    ...config,
    pointsPerIncrement: Number(perIncrement),
    scorePerIncrement: Number(perIncrement),
  };
}

export function mapCreditConfigForResponse(
  config: Record<string, any> | null,
): Record<string, any> | null {
  if (!config) {
    return null;
  }
  const perUnit = config.scorePerUnit ?? config.pointsPerUnit;
  if (perUnit === undefined) {
    return config;
  }
  return { ...config, pointsPerUnit: Number(perUnit), scorePerUnit: Number(perUnit) };
}

export function mapCriterion(
  criterion: Record<string, any>,
  rules: ScoringRuleResponse[],
  versionId?: string,
): EvaluationCriterionResponse {
  return {
    id: criterion._id,
    versionId: versionId ?? criterion.scoringRuleSetVersionId,
    code: criterion.code,
    categoryCode: criterion.categoryCode ?? null,
    criterionTypeCode: criterion.criterionTypeCode ?? null,
    achievementTypeId: criterion.achievementTypeId ?? null,
    inputSchema: criterion.inputSchema ?? [],
    scoring: criterion.scoring ?? { groups: [] },
    formLayout: criterion.formLayout ?? null,
    templateCode: criterion.templateCode ?? null,
    name: criterion.name,
    description: criterion.description,
    maxScore: Number(criterion.maxScore.toString()),
    weight: Number(criterion.weight.toString()),
    isMandatory: criterion.isMandatory ?? false,
    allowMultipleEvidence: criterion.allowMultipleEvidence ?? false,
    gpaConfig: mapGpaConfigForResponse(criterion.gpaConfig ?? null) as never,
    creditConfig: mapCreditConfigForResponse(criterion.creditConfig ?? null) as never,
    professionalTrainingConfig: criterion.professionalTrainingConfig ?? null,
    rules,
    createdAt: new Date(criterion.createdAt).toISOString(),
    updatedAt: new Date(criterion.updatedAt).toISOString(),
  };
}

export function mapRule(
  rule: EmbeddedScoringRule | (Record<string, unknown> & { _id?: unknown }),
): ScoringRuleResponse {
  const raw = rule as Record<string, unknown>;
  return {
    id: String(raw._id),
    ruleType: raw.ruleType as ScoringRuleResponse['ruleType'],
    metricCode: raw.metricCode as string,
    minValue:
      raw.minValue !== undefined && raw.minValue !== null ? Number(String(raw.minValue)) : null,
    minInclusive: typeof raw.minInclusive === 'boolean' ? raw.minInclusive : null,
    maxValue:
      raw.maxValue !== undefined && raw.maxValue !== null ? Number(String(raw.maxValue)) : null,
    maxInclusive: typeof raw.maxInclusive === 'boolean' ? raw.maxInclusive : null,
    categoryValue: typeof raw.categoryValue === 'string' ? raw.categoryValue : null,
    convertedScore: Number(String(raw.convertedScore ?? 0)),
  };
}
