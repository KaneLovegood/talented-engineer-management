import type {
  AchievementAttributeField,
  AchievementTypeResponse,
} from '../achievements/achievement.types';
import type { PublicationScope } from './schemas/scoring-set.schema';

export const SCORING_METHODS = ['TIERS', 'LINEAR', 'MATRIX'] as const;
export type ScoringMethod = (typeof SCORING_METHODS)[number];

export interface TierRule {
  min?: number;
  minInclusive?: boolean;
  max?: number;
  maxInclusive?: boolean;
  optionValue?: string;
  score: number;
  mode?: string;
}

export interface LinearRule {
  threshold: number;
  baseScore: number;
  unitSize: number;
  /** @deprecated Legacy alias, use `scorePerUnit`. */
  pointsPerUnit?: number;
  /** Canonical alias of `pointsPerUnit`. */
  scorePerUnit?: number;
  cap?: number;
  bonusThreshold?: number;
  bonusScore?: number;
}

export interface MatrixAxis {
  optionValue?: string;
  min?: number;
  minInclusive?: boolean;
  max?: number;
  maxInclusive?: boolean;
}

export interface MatrixCell {
  row: MatrixAxis;
  column: MatrixAxis;
  score: number;
}

export interface ScoringGroup {
  id: string;
  label?: string;
  method: ScoringMethod;
  fieldKey: string;
  secondaryFieldKey?: string | null;
  tiers?: TierRule[];
  linear?: LinearRule | null;
  matrix?: MatrixCell[];
  disqualifyIfUnmatched?: boolean;
}

export type CriterionBlockType = 'QUESTION' | 'SECTION' | 'TEXT';
export type QuestionControl = 'default' | 'radio' | 'dropdown' | 'scale';

export interface CriterionQuestionBlock {
  id: string;
  type: 'QUESTION';
  fieldKey: string;
  control?: QuestionControl;
  description?: string;
}

export interface CriterionSectionBlock {
  id: string;
  type: 'SECTION';
  title: string;
  description?: string;
}

export interface CriterionTextBlock {
  id: string;
  type: 'TEXT';
  title?: string;
  description: string;
}

export type CriterionFormBlock =
  CriterionQuestionBlock | CriterionSectionBlock | CriterionTextBlock;

export interface CriterionFormLayout {
  version: 1;
  blocks: CriterionFormBlock[];
}

export interface CriterionScoringConfig {
  groups: ScoringGroup[];
}

export interface CriterionScoreBreakdownRow {
  criterionId: string;
  criterionCode: string;
  criterionName: string;
  rawScore: number;
  weight: number;
  score: number;
  maxScore: number;
  maxWeightedScore: number;
  isAutoScored: boolean;
  fellBack: boolean;
  disqualified: boolean;
  sourceAchievementId: string | null;
  details: Array<Record<string, unknown>>;
}

export interface CriterionTemplateResponse {
  id: string;
  code: string;
  name: string;
  description: string;
  category: 'ACADEMIC' | 'PERSONAL_ACHIEVEMENT' | 'OTHER';
  isSystem: boolean;
  publicationScope: PublicationScope;
  ownerUserId: string | null;
  majorCode: string | null;
  facultyCode: string | null;
  maxScore: number;
  weight: number;
  isMandatory: boolean;
  allowMultipleEvidence?: boolean;
  inputSchema: AchievementAttributeField[];
  scoring: CriterionScoringConfig;
  formLayout?: CriterionFormLayout | null;
  createdAt: string;
  updatedAt: string;
}

export const RULE_TYPES = ['NUMERIC_RANGE', 'CATEGORY_MATCH', 'EXACT_VALUE'] as const;
export type RuleType = (typeof RULE_TYPES)[number];
export type RuleSetVersionStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export const REUSABLE_SOURCE_KINDS = ['SYSTEM', 'RULE_SET'] as const;
export type ReusableSourceKind = (typeof REUSABLE_SOURCE_KINDS)[number];

export enum RuleSetLifecycle {
  ACTIVE = 'ACTIVE',
  ARCHIVED = 'ARCHIVED',
}

export interface RuleSetVersionUsage {
  evaluationCycleCount: number;
  activeCycleCount: number;
  endedCycleCount: number;
  pausedForEditCycleCount: number;
  applicationCount: number;
  externalRuleSourceReferenceCount: number;
  isInUse: boolean;
}

export type VersionCycleLinkType = 'CURRENT' | 'HISTORY';

export interface VersionCycleReference {
  cycleId: string;
  cycleName: string;
  cycleStatus: string;
  cycleType?: 'ADMISSION' | 'PROMOTION' | 'COMPLETION' | 'SUPPLEMENTARY_RECRUITMENT';
  academicYear?: string;
  roundNumber?: number;
  programId: string;
  programName: string;
  programCode?: string;
  entryCohortCode?: string;
  linkType: VersionCycleLinkType;
  isDeleted: boolean;
  applicationCount: number;
  versionId?: string;
  versionNumber?: number;
}

export interface VersionExternalCriterionReference {
  ruleSetId: string;
  ruleSetName: string;
  entryCohortCode: string | null;
  versionId: string;
  versionNumber: number;
  criterionId: string;
  criterionCode: string;
  criterionName: string;
  sourceCriterionId?: string;
  sourceCriterionCode?: string;
  sourceCriterionName?: string;
}

export interface VersionUsageDetailsResponse {
  ruleSetId: string;
  versionId?: string;
  usage: RuleSetVersionUsage;
  references: VersionCycleReference[];
  externalReferences: VersionExternalCriterionReference[];
  unlinkedApplicationCount: number;
}

export interface ScoringRuleSetVersionEditBlockedResponse {
  statusCode: number;
  code: 'SCORING_RULE_SET_VERSION_EDIT_BLOCKED';
  message: string;
  blockers: RuleSetVersionUsage;
}

export interface ScoringRuleSetBlockers {
  programCycleCount: number;
  evaluationCycleCount?: number;
  applicationCount: number;
  externalRuleSourceReferenceCount: number;
}

export interface ScoringRuleSetDeleteBlockedResponse {
  statusCode: number;
  code: 'SCORING_RULE_SET_DELETE_BLOCKED';
  message: string;
  references?: VersionCycleReference[];
  externalReferences?: VersionExternalCriterionReference[];
  unlinkedApplicationCount?: number;
  blockers: ScoringRuleSetBlockers;
}

export interface ScoringRuleSetVersionDeleteBlockedResponse {
  statusCode: number;
  code: 'SCORING_RULE_SET_VERSION_DELETE_BLOCKED';
  message: string;
  references?: VersionCycleReference[];
  externalReferences?: VersionExternalCriterionReference[];
  unlinkedApplicationCount?: number;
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
  scoring: CriterionScoringConfig;
  templateCode: string | null;
  name: string;
  description: string;
  maxScore: number;
  weight: number;
  isMandatory: boolean;
  allowMultipleEvidence?: boolean;
  gpaConfig: GpaIncrementConfigResponse | null;
  creditConfig: CreditRegulationConfigResponse | null;
  professionalTrainingConfig: ProfessionalTrainingConfigResponse | null;
  rules: ScoringRuleResponse[];
  formLayout?: CriterionFormLayout | null;
  createdAt: string;
  updatedAt: string;
}

export interface GpaIncrementConfigResponse {
  scale: 4 | 10;
  minimumGpa: number;
  maximumGpa: number;
  gpaIncrement: number;
  baseScore: number;
  /** @deprecated Legacy alias, use `scorePerIncrement`. */
  pointsPerIncrement?: number;
  /** Canonical alias of `pointsPerIncrement`. */
  scorePerIncrement?: number;
}

export interface CreditRegulationConfigResponse {
  minimumPassedCredits: number;
  baseBonusScore: number;
  bonusCreditThreshold?: number;
  additionalBonusScore?: number;
  allowFailedCredits: boolean;
  allowedFailedCredits?: number;
  penaltyPerFailedCredit?: number;
  /** @deprecated Legacy alias, use `scorePerUnit`. */
  pointsPerUnit?: number;
  /** Canonical alias of `pointsPerUnit`. */
  scorePerUnit?: number;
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
  isActive: boolean;
  editingForActiveCycles: boolean;
  scoringPolicy?: 'LEGACY' | 'SUBMITTED_ONLY';
  usage?: RuleSetVersionUsage;
}

export interface ScoringRuleSetResponse {
  id: string;
  entryCohortCode: string | null;
  name: string;
  description: string;
  authorName?: string;
  authorRole?: string;
  isActive: boolean;
  publicationScope: PublicationScope;
  templateKind: 'ADMISSION' | 'PROMOTION' | 'COMPLETION' | null;
  managingDepartment?: string;
  majorName?: string;
  majorCode?: string;
  allowedCoordinatorIds?: Array<string | { code: string; role: 1 | 2 | 3 }>;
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

export interface RuleSetFormTemplateResponse {
  applicationFormTemplate: Record<string, unknown> | null;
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
  entryCohortCode: string | null;
  templateKind?: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';
  criterionCount?: number;
  sourceOrigin?: 'TEMPLATE_LIBRARY' | 'SYSTEM_RULE_SET' | 'RULE_SET';
  publicationScope?: PublicationScope;
  facultyCode?: string | null;
  majorCode?: string | null;
  managingDepartment?: string | null;
  majorName?: string | null;
  description?: string;
  hasFormTemplate?: boolean;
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
  formLayout?: CriterionFormLayout | null;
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
export * from './scoring-active-edit.types';
