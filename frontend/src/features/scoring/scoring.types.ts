export type RuleType = "NUMERIC_RANGE" | "CATEGORY_MATCH" | "EXACT_VALUE";
export type VersionStatus = "DRAFT" | "PUBLISHED";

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

export interface ScoringRule
  extends Omit<
    ScoringRuleInput,
    "categoryValue" | "maxInclusive" | "maxValue" | "minInclusive" | "minValue"
  > {
  id: string;
  minValue: number | null;
  minInclusive: boolean | null;
  maxValue: number | null;
  maxInclusive: boolean | null;
  categoryValue: string | null;
}

export interface CriterionInput {
  code: string;
  name: string;
  description: string;
  maxScore: number;
  weight: number;
  fallbackScore: number;
  rules: ScoringRuleInput[];
}

export interface EvaluationCriterion extends Omit<CriterionInput, "rules"> {
  id: string;
  versionId: string;
  rules: ScoringRule[];
  createdAt: string;
  updatedAt: string;
}

export interface RuleSetVersion {
  id: string;
  ruleSetId: string;
  versionNumber: number;
  status: VersionStatus;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface ScoringRuleSet {
  id: string;
  programId: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  latestVersion: RuleSetVersion | null;
}

export interface RuleValidationIssue {
  ruleIndexes: number[];
  type: "DUPLICATE" | "GAP" | "INVALID" | "OVERLAP";
  message: string;
}
