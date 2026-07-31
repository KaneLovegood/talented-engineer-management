export const RULE_TYPES = ['NUMERIC_RANGE', 'CATEGORY_MATCH', 'EXACT_VALUE'] as const;
export type RuleType = (typeof RULE_TYPES)[number];
export type RuleSetVersionStatus = 'DRAFT' | 'PUBLISHED';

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
  name: string;
  description: string;
  maxScore: number;
  weight: number;
  fallbackScore: number;
  rules: ScoringRuleResponse[];
  createdAt: string;
  updatedAt: string;
}

export interface RuleSetVersionResponse {
  id: string;
  ruleSetId: string;
  versionNumber: number;
  status: RuleSetVersionStatus;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface ScoringRuleSetResponse {
  id: string;
  programId: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  latestVersion: RuleSetVersionResponse | null;
}
