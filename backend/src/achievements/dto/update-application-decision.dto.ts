import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

export const APPLICATION_REVIEW_DECISIONS = [
  'APPROVED',
  'REJECTED',
  'NEEDS_SUPPLEMENT',
  'PENDING',
] as const;

export type ApplicationReviewDecision = (typeof APPLICATION_REVIEW_DECISIONS)[number];

export class ScoreBreakdownRowDto {
  @IsString() criterionCode!: string;
  @IsOptional() @IsString() criterionName?: string;
  @IsBoolean() isAutoScored!: boolean;
  @IsOptional() @IsNumber() score?: number;
  @IsOptional() @IsNumber() maxScore?: number;
  @IsOptional() @IsArray() details?: unknown[];
}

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
  @ValidateNested({ each: true })
  @Type(() => ScoreBreakdownRowDto)
  scoreBreakdown?: ScoreBreakdownRowDto[];
}
