import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import type { ApplicationFormTemplateConfig } from '@/features/admission-cycles/types/application-form-template.types';

export const SCORING_METHODS = ['TIERS', 'LINEAR', 'MATRIX'] as const;
export type ScoringMethod = (typeof SCORING_METHODS)[number];

export interface TierRule {
  min?: number;
  minInclusive?: boolean;
  max?: number;
  maxInclusive?: boolean;
  optionValue?: string;
  score: number;
  mode?: 'gte' | 'range' | 'range_inc' | 'lt' | 'lte' | 'gt' | 'all';
}

export interface LinearRule {
  threshold: number;
  baseScore: number;
  unitSize: number;
  pointsPerUnit: number;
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

export interface CriterionScoringConfig {
  groups: ScoringGroup[];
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

export type VersionStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type PublicationScope = 'SECTOR' | 'DEPARTMENT' | 'SCHOOL_WIDE';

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

export interface CreateCriterionTemplateInput {
  code?: string;
  name: string;
  description?: string;
  category?: 'ACADEMIC' | 'PERSONAL_ACHIEVEMENT' | 'OTHER';
  publicationScope?: PublicationScope;
  maxScore: number;
  weight?: number;
  isMandatory?: boolean;
  allowMultipleEvidence?: boolean;
  inputSchema: AchievementAttributeField[];
  scoring: CriterionScoringConfig;
  formLayout?: CriterionFormLayout | null;
}

export interface UpdateCriterionTemplateInput {
  name?: string;
  description?: string;
  category?: 'ACADEMIC' | 'PERSONAL_ACHIEVEMENT' | 'OTHER';
  publicationScope?: PublicationScope;
  maxScore?: number;
  weight?: number;
  isMandatory?: boolean;
  allowMultipleEvidence?: boolean;
  inputSchema?: AchievementAttributeField[];
  scoring?: CriterionScoringConfig;
  formLayout?: CriterionFormLayout | null;
}

export interface CreateRuleSetInput {
  /** Which kind of review cycle this rule set may be selected for. */
  templateKind: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';
  entryCohortCode: string;
  name: string;
  description?: string;
  authorName?: string;
  authorRole?: string;
  publicationScope?: PublicationScope;
  managingDepartment?: string;
  majorName?: string;
  majorCode?: string;
  reuseCriterionIds?: string[];
  allowedCoordinatorIds?: Array<string | { code: string; role: 1 | 2 | 3 }>;
  sourceRuleSetId?: string;
  libraryTemplateId?: string;
}

export interface UpdateRuleSetInput {
  /** Lets an unclassified legacy rule set or a v1 DRAFT rule set update its review-cycle kind. */
  templateKind?: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';
  entryCohortCode?: string;
  name?: string;
  description?: string;
  authorName?: string;
  authorRole?: string;
  publicationScope?: PublicationScope;
  managingDepartment?: string;
  majorName?: string;
  majorCode?: string;
  allowedCoordinatorIds?: Array<string | { code: string; role: 1 | 2 | 3 }>;
}

export interface CriterionInputDefinition {
  fields: AchievementAttributeField[];
  allowMultipleEvidence?: boolean;
}

export interface CriterionInput {
  code?: string;
  name: string;
  description: string;
  maxScore: number;
  weight?: number;
  isMandatory?: boolean;
  allowMultipleEvidence?: boolean;
  templateCode?: string | null;
  inputDefinition: CriterionInputDefinition;
  scoring: CriterionScoringConfig;
  formLayout?: CriterionFormLayout | null;
}

export interface EvaluationCriterion {
  id: string;
  versionId: string;
  code: string;
  name: string;
  description: string;
  maxScore: number;
  weight: number;
  isMandatory: boolean;
  allowMultipleEvidence?: boolean;
  achievementTypeId?: string | null;
  inputSchema: AchievementAttributeField[];
  scoring: CriterionScoringConfig;
  formLayout?: CriterionFormLayout | null;
  templateCode?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RuleSetVersionUsage {
  evaluationCycleCount: number;
  activeCycleCount?: number;
  endedCycleCount?: number;
  pausedForEditCycleCount?: number;
  applicationCount: number;
  externalRuleSourceReferenceCount: number;
  isInUse: boolean;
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
  isActive: boolean;
  editingForActiveCycles?: boolean;
  scoringPolicy?: 'LEGACY' | 'SUBMITTED_ONLY';
  /** Present when the API reports whether the version is bound to a program or a cycle. */
  usage?: RuleSetVersionUsage;
}

/**
 * A published version stays editable in place while it is DRAFT, unlocked for active-cycle
 * editing, or not referenced by any active (non-ENDED) cycle.
 */
export function isVersionEditableInPlace(version: RuleSetVersion | null): boolean {
  if (!version) {
    return false;
  }
  if (version.status === 'DRAFT' || version.editingForActiveCycles === true) {
    return true;
  }
  if (version.status !== 'PUBLISHED' || version.isActive === false) {
    return false;
  }
  const activeCount = version.usage?.activeCycleCount ?? (version.usage?.isInUse ? 1 : 0);
  return activeCount === 0 && (version.usage?.applicationCount ?? 0) === 0;
}

export interface BlockingCycleInfo {
  cycleId: string;
  name: string;
  status: string;
  canReplace: boolean;
  programId?: string;
  programName?: string;
  programCode?: string;
  academicYear?: string;
}

export interface VersionDeactivateBlockedResponse {
  statusCode: number;
  code: 'SCORING_RULE_SET_VERSION_DEACTIVATE_BLOCKED';
  message: string;
  blockers: {
    blockingCycleCount: number;
    cycles: BlockingCycleInfo[];
  };
}

export interface RuleSetDeactivateBlockedResponse {
  statusCode: number;
  code: 'SCORING_RULE_SET_DEACTIVATE_BLOCKED';
  message: string;
  blockers: {
    activeCycleCount: number;
  };
}

export type RuleSetLifecycle = 'ACTIVE' | 'ARCHIVED';

export interface RuleSetListParams {
  lifecycle?: RuleSetLifecycle;
  cohort?: number;
  page?: number;
  limit?: number;
  q?: string;
  templateKind?: string;
  publicationScope?: string;
  status?: string;
}

export interface ScoringRuleSetBlockers {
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
  entryCohortCode: string | null;
  name: string;
  description: string;
  authorName?: string;
  authorRole?: string;
  isActive: boolean;
  publicationScope?: PublicationScope;
  /** Null for legacy rule sets that were never classified by review-cycle kind. */
  templateKind?: 'ADMISSION' | 'PROMOTION' | 'COMPLETION' | null;
  managingDepartment?: string;
  majorName?: string;
  majorCode?: string;
  allowedCoordinatorIds?: Array<string | { code: string; role: 1 | 2 | 3 }>;
  /** Mẫu đơn đăng ký thuộc về bộ tiêu chí (kéo-thả gán tiêu chí). */
  applicationFormTemplate?: ApplicationFormTemplateConfig | null;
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

export interface RuleSetFormTemplateResponse {
  applicationFormTemplate: ApplicationFormTemplateConfig | null;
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
  name: string;
  description: string;
  maxScore: number;
  weight: number;
  isMandatory: boolean;
  achievementTypeId?: string | null;
  inputSchema?: AchievementAttributeField[];
  scoring?: CriterionScoringConfig;
  templateCode?: string | null;
  createdAt: string;
  updatedAt: string;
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
  excludeRuleSetId?: string;
}

export interface ListReusableCriteriaParams {
  page?: number;
  limit?: number;
}
export * from './scoring-comments.types';
export * from './scoring-sharing.types';
export * from './scoring-usage.types';
