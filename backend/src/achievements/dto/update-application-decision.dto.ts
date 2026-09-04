import { IsArray, IsIn, IsNumber, IsOptional, IsString } from 'class-validator';

export const APPLICATION_REVIEW_DECISIONS = [
  'APPROVED',
  'REJECTED',
  'NEEDS_SUPPLEMENT',
  'PENDING',
] as const;

export type ApplicationReviewDecision = (typeof APPLICATION_REVIEW_DECISIONS)[number];

export class UpdateApplicationDecisionDto {
  @IsIn(APPLICATION_REVIEW_DECISIONS)
  status!: ApplicationReviewDecision;

  @IsOptional()
  @IsString()
  result?: string;

  @IsOptional()
  @IsNumber()
  score?: number;

  @IsOptional()
  @IsArray()
  scoreBreakdown?: Array<Record<string, unknown>>;
}
