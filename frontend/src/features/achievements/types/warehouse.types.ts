import type {
  AchievementAttributeField,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import type { CriterionScoringConfig } from '@/features/scoring/types/scoring.types';

export interface WarehouseSummary {
  used: number;
  limit: number;
  remaining: number;
  canStore: boolean;
}

export interface AchievementWarehouseResponse {
  items: StudentAchievement[];
  summary: WarehouseSummary;
}

export interface CriterionCompatibilityIssue {
  code: string;
  fieldKey?: string;
  fieldLabel?: string;
  message: string;
}

export interface CriterionCompatibilityPrefill {
  attributes: Record<string, unknown>;
  title: string;
  issuer: string;
  issuedDate: string;
  fileIds: string[];
  fileBindings: Record<string, string[]>;
}

export type WarehouseReuseSaveMode = 'add' | 'replace';

export interface CriterionCompatibilityResponse {
  cycleId: string;
  criterionCode: string;
  criteriaVersionId: string;
  sourceAchievementId: string;
  matches: boolean;
  issues: CriterionCompatibilityIssue[];
  reusedFields: string[];
  requiresConfirmation: boolean;
  prefill: CriterionCompatibilityPrefill;
}

export interface CriterionDeclarationFormResponse {
  cycleId: string;
  criterionCode: string;
  criteriaVersionId: string;
  criterion: {
    code: string;
    name: string;
    description?: string;
    achievementTypeId: string;
    inputSchema: AchievementAttributeField[];
    isMandatory: boolean;
    scoring: CriterionScoringConfig;
    maxScore: number;
    weight: number;
  };
}

export interface CreateCriterionDeclarationDto {
  expectedCriteriaVersionId: string;
  sourceAchievementId?: string;
  attributes?: Record<string, unknown>;
  fileIds?: string[];
  fileBindings?: Record<string, string[]>;
  saveToWarehouse?: boolean;
  replaceSourceInWarehouse?: boolean;
  title?: string;
  issuer?: string;
  issuedDate?: string;
  achievementYear?: number;
  numericValue?: number;
  textValue?: string;
  level?: string;
}
