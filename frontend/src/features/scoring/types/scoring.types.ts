import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';

export type RuleType = 'NUMERIC_RANGE' | 'CATEGORY_MATCH' | 'EXACT_VALUE';
export type VersionStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type PublicationScope = 'SECTOR' | 'DEPARTMENT' | 'SCHOOL_WIDE';

export interface CreateRuleSetInput {
  programId: string;
  name: string;
  description?: string;
  authorName?: string;
  authorRole?: string;
  publicationScope?: PublicationScope;
  managingDepartment?: string;
  majorName?: string;
  majorCode?: string;
  reuseCriterionIds?: string[];
}

export interface UpdateRuleSetInput {
  name?: string;
  description?: string;
  authorName?: string;
  authorRole?: string;
  publicationScope?: PublicationScope;
  managingDepartment?: string;
  majorName?: string;
  majorCode?: string;
}

export interface ScoringRuleInput {
  ruleType: RuleType;
  metricCode: string;
  minValue?: number;
  minInclusive?: boolean;
  maxValue?: number;
  maxInclusive?: boolean;
  categoryValue?: string;
  convertedScore: number;
}

export interface ScoringRule extends Omit<
  ScoringRuleInput,
  'categoryValue' | 'maxInclusive' | 'maxValue' | 'minInclusive' | 'minValue'
> {
  id: string;
  minValue: number | null;
  minInclusive: boolean | null;
  maxValue: number | null;
  maxInclusive: boolean | null;
  categoryValue: string | null;
}

export interface CriterionInputDefinition {
  achievementTypeId?: string;
  publicationScope?: PublicationScope;
  fields: AchievementAttributeField[];
}

export interface CriterionInput {
  categoryCode?: string;
  criterionTypeCode?: string;
  code: string;
  name: string;
  description: string;
  maxScore: number;
  weight: number;
  fallbackScore: number;
  isMandatory?: boolean;
  gpaConfig?: GpaIncrementConfig;
  creditConfig?: CreditRegulationConfig;
  professionalTrainingConfig?: ProfessionalTrainingConfig;
  inputDefinition?: CriterionInputDefinition;
  rules: ScoringRuleInput[];
}

export interface EvaluationCriterion extends Omit<
  CriterionInput,
  | 'rules'
  | 'categoryCode'
  | 'criterionTypeCode'
  | 'gpaConfig'
  | 'creditConfig'
  | 'professionalTrainingConfig'
  | 'inputDefinition'
> {
  id: string;
  versionId: string;
  categoryCode: string | null;
  criterionTypeCode: string | null;
  achievementTypeId?: string | null;
  inputSchema?: AchievementAttributeField[];
  isMandatory: boolean;
  gpaConfig: GpaIncrementConfig | null;
  creditConfig: CreditRegulationConfig | null;
  professionalTrainingConfig: ProfessionalTrainingConfig | null;
  rules: ScoringRule[];
  createdAt: string;
  updatedAt: string;
}

export interface GpaIncrementConfig {
  scale?: 4 | 10;
  minimumGpa: number;
  maximumGpa: number;
  gpaIncrement: number;
  baseScore: number;
  pointsPerIncrement: number;
}

export interface CreditRegulationConfig {
  minimumPassedCredits: number;
  baseBonusScore: number;
  bonusCreditThreshold?: number;
  additionalBonusScore?: number;
  allowFailedCredits: boolean;
  allowedFailedCredits?: number;
  penaltyPerFailedCredit?: number;
}

export interface ProfessionalTrainingConfig {
  allowOnline: boolean;
  allowOffline: boolean;
  minimumDurationHours: number;
  baseBonusScore: number;
  additionalBonusDurationHours?: number;
  additionalBonusScore?: number;
}

export interface CriterionMetricDefinition {
  code: string;
  label: string;
  valueHint: string;
  allowedRuleTypes: RuleType[];
  defaultRuleType: RuleType;
}

export interface CriterionTypeDefinition {
  code: string;
  categoryCode: string;
  label: string;
  description: string;
  allowedRuleTypes: RuleType[];
  defaultRuleType: RuleType;
  metrics: CriterionMetricDefinition[];
}

export interface CriterionCategoryDefinition {
  code: string;
  label: string;
  criterionTypes: CriterionTypeDefinition[];
}

export interface RuleSetVersion {
  id: string;
  ruleSetId: string;
  versionNumber: number;
  status: VersionStatus;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  archivedAt: string | null;
}

export type RuleSetLifecycle = 'ACTIVE' | 'ARCHIVED';

export interface RuleSetListParams {
  lifecycle?: RuleSetLifecycle;
  cohort?: number;
  page?: number;
  limit?: number;
}

export interface ScoringRuleSetBlockers {
  publishedVersionCount: number;
  programVersionCount: number;
  programCycleCount?: number;
  evaluationCycleCount?: number;
  applicationCount: number;
  externalRuleSourceReferenceCount: number;
}

export interface DeleteRuleSetBlockedResponse {
  statusCode: number;
  code: 'SCORING_RULE_SET_DELETE_BLOCKED';
  message?: string;
  blockers: ScoringRuleSetBlockers;
}

export interface ScoringRuleSet {
  id: string;
  programId: string;
  name: string;
  description: string;
  authorName?: string;
  authorRole?: string;
  isActive: boolean;
  publicationScope?: PublicationScope;
  managingDepartment?: string;
  majorName?: string;
  majorCode?: string;
  allowedCoordinatorIds?: string[];
  isManageable?: boolean;
  accessScope?: 'OWN' | 'DELEGATED' | 'PROGRAM_ASSIGNED' | 'MAJOR_WIDE' | 'SYSTEM' | 'VIEW_ONLY';
  createdAt: string;
  updatedAt: string;
  archivedAt?: string | null;
  latestVersion: RuleSetVersion | null;
}

export interface ScoringRuleSetListResponse {
  items: ScoringRuleSet[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export interface SystemScoringTemplate extends ScoringRuleSet {
  criterionCount: number;
  templateCode: string;
  templateKind: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';
}

export interface RuleValidationIssue {
  ruleIndexes: number[];
  type: 'DUPLICATE' | 'GAP' | 'INVALID' | 'OVERLAP';
  message: string;
}

export type ReusableSourceKind = 'SYSTEM' | 'RULE_SET';

export interface PaginationMetadata {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface ReusableSourceSummary {
  id: string;
  kind: ReusableSourceKind;
  name: string;
  programId: string;
  templateKind?: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';
  criterionCount?: number;
}

export interface ReusableSourceListResponse {
  items: ReusableSourceSummary[];
  pagination: PaginationMetadata;
}

export interface ReusableSourceVersionsResponse {
  source: ReusableSourceSummary;
  items: RuleSetVersion[];
}

export interface ReusableCriterionSummary {
  id: string;
  versionId: string;
  code: string;
  categoryCode: string | null;
  criterionTypeCode: string | null;
  achievementTypeId?: string | null;
  inputSchema?: AchievementAttributeField[];
  name: string;
  description: string;
  maxScore: number;
  weight: number;
  isMandatory: boolean;
  gpaConfig: GpaIncrementConfig | null;
  creditConfig: CreditRegulationConfig | null;
  professionalTrainingConfig: ProfessionalTrainingConfig | null;
  ruleCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CriterionDefinition {
  id: string;
  code: string;
  name: string;
  description: string;
  publicationScope: PublicationScope;
  attributesSchema: AchievementAttributeField[];
  currentSchemaVersion: number;
  createdByUserId: string | null;
  majorCode: string | null;
  facultyCode: string | null;
}

export interface UpdateCriterionDefinitionInput {
  name?: string;
  description?: string;
  publicationScope?: PublicationScope;
  fields?: AchievementAttributeField[];
}

export interface ReusableCriteriaListResponse {
  items: ReusableCriterionSummary[];
  pagination: PaginationMetadata;
}

export interface ListReusableSourcesParams {
  kind: ReusableSourceKind;
  search?: string;
  page?: number;
  limit?: number;
}

export interface ListReusableCriteriaParams {
  page?: number;
  limit?: number;
}
