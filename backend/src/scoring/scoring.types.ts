import type { AchievementAttributeField, AchievementTypeResponse } from '../achievements/achievement.types';
import type { PublicationScope } from './schemas/scoring-set.schema';

export const RULE_TYPES = ['NUMERIC_RANGE', 'CATEGORY_MATCH', 'EXACT_VALUE'] as const;
export type RuleType = (typeof RULE_TYPES)[number];
export type RuleSetVersionStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export const REUSABLE_SOURCE_KINDS = ['SYSTEM', 'RULE_SET'] as const;
export type ReusableSourceKind = (typeof REUSABLE_SOURCE_KINDS)[number];

export enum RuleSetLifecycle {
  ACTIVE = 'ACTIVE',
  ARCHIVED = 'ARCHIVED',
}

export interface ScoringRuleSetBlockers {
  publishedVersionCount: number;
  programVersionCount: number;
  programCycleCount: number;
  evaluationCycleCount?: number;
  applicationCount: number;
  externalRuleSourceReferenceCount: number;
}

export interface ScoringRuleSetDeleteBlockedResponse {
  statusCode: number;
  code: 'SCORING_RULE_SET_DELETE_BLOCKED';
  message: string;
  blockers: ScoringRuleSetBlockers;
}

export interface ScoringRuleResponse {
  id: string;
  ruleType: RuleType;
  metricCode: string;
  minValue: number | null;
  minInclusive: boolean | null;
  maxValue: number | null;
  maxInclusive: boolean | null;
  categoryValue: string | null;
  convertedScore: number;
}

export interface EvaluationCriterionResponse {
  id: string;
  versionId: string;
  code: string;
  categoryCode: string | null;
  criterionTypeCode: string | null;
  achievementTypeId: string | null;
  inputSchema: AchievementAttributeField[];
  name: string;
  description: string;
  maxScore: number;
  weight: number;
  fallbackScore: number;
  isMandatory: boolean;
  gpaConfig: GpaIncrementConfigResponse | null;
  creditConfig: CreditRegulationConfigResponse | null;
  professionalTrainingConfig: ProfessionalTrainingConfigResponse | null;
  rules: ScoringRuleResponse[];
  createdAt: string;
  updatedAt: string;
}

export interface GpaIncrementConfigResponse {
  scale: 4 | 10;
  minimumGpa: number;
  maximumGpa: number;
  gpaIncrement: number;
  baseScore: number;
  pointsPerIncrement: number;
}

export interface CreditRegulationConfigResponse {
  minimumPassedCredits: number;
  baseBonusScore: number;
  bonusCreditThreshold?: number;
  additionalBonusScore?: number;
  allowFailedCredits: boolean;
  allowedFailedCredits?: number;
  penaltyPerFailedCredit?: number;
}

export interface ProfessionalTrainingConfigResponse {
  allowOnline: boolean;
  allowOffline: boolean;
  minimumDurationHours: number;
  baseBonusScore: number;
  additionalBonusDurationHours?: number;
  additionalBonusScore?: number;
}

export interface CriterionCatalogResponse {
  code: string;
  label: string;
  criterionTypes: Array<{
    code: string;
    categoryCode: string;
    label: string;
    description: string;
    allowedRuleTypes: RuleType[];
    defaultRuleType: RuleType;
    metrics: Array<{
      code: string;
      label: string;
      valueHint: string;
      allowedRuleTypes: RuleType[];
      defaultRuleType: RuleType;
    }>;
  }>;
}

export interface RuleSetVersionResponse {
  id: string;
  ruleSetId: string;
  versionNumber: number;
  status: RuleSetVersionStatus;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  archivedAt: string | null;
}

export interface ScoringRuleSetResponse {
  id: string;
  programId: string;
  name: string;
  description: string;
  authorName?: string;
  authorRole?: string;
  isActive: boolean;
  publicationScope: PublicationScope;
  managingDepartment?: string;
  majorName?: string;
  majorCode?: string;
  allowedCoordinatorIds?: string[];
  isManageable?: boolean;
  accessScope?: 'OWN' | 'DELEGATED' | 'PROGRAM_ASSIGNED' | 'MAJOR_WIDE' | 'SYSTEM' | 'VIEW_ONLY';
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
  latestVersion: RuleSetVersionResponse | null;
}

export interface ScoringRuleSetListResponse {
  items: ScoringRuleSetResponse[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export interface SystemScoringTemplateResponse extends ScoringRuleSetResponse {
  criterionCount: number;
  templateCode: string;
  templateKind: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';
}

export interface ReusableSourceSummary {
  id: string;
  kind: ReusableSourceKind;
  name: string;
  programId: string;
  templateKind?: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';
  criterionCount?: number;
}

export interface PaginationMetadata {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface ReusableSourceListResponse {
  items: ReusableSourceSummary[];
  pagination: PaginationMetadata;
}

export interface ReusableSourceVersionsResponse {
  source: ReusableSourceSummary;
  items: RuleSetVersionResponse[];
}

export interface ReusableCriterionSummary {
  id: string;
  versionId: string;
  code: string;
  categoryCode: string | null;
  criterionTypeCode: string | null;
  achievementTypeId: string | null;
  inputSchema: AchievementAttributeField[];
  name: string;
  description: string;
  maxScore: number;
  weight: number;
  isMandatory: boolean;
  gpaConfig: GpaIncrementConfigResponse | null;
  creditConfig: CreditRegulationConfigResponse | null;
  professionalTrainingConfig: ProfessionalTrainingConfigResponse | null;
  ruleCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ReusableCriteriaListResponse {
  items: ReusableCriterionSummary[];
  pagination: PaginationMetadata;
}

export interface CriterionDefinitionResponse extends AchievementTypeResponse {
  createdByUserId: string | null;
  facultyCode: string | null;
  isCriterionDefinition: true;
  majorCode: string | null;
  publicationScope: PublicationScope;
}
