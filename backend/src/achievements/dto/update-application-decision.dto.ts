import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export const APPLICATION_REVIEW_DECISIONS = ['APPROVED', 'REJECTED', 'NEEDS_SUPPLEMENT'] as const;

export type ApplicationReviewDecision = (typeof APPLICATION_REVIEW_DECISIONS)[number];

/**
 * Score breakdown row: `score`/`maxScore` are plain numbers on DTO/response.
 * Persistence may hold Decimal128; mappers convert via
 * `fromDecimal128`/`toDecimal128` (see scoring/decimal-score.util).
 */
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

  /** Required for REJECTED/NEEDS_SUPPLEMENT on promotion and completion cycles. */
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;

  /**
   * Canonical alias for reason (backward-compatible, maps to decisionReason).
   * Keep reason; readers should accept `decisionReason ?? reason`.
   */
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  decisionReason?: string;

  /**
   * @deprecated Legacy alias, use `totalScore`. Service resolves `totalScore ?? score`.
   */
  @IsOptional()
  @IsNumber()
  score?: number;

  /**
   * Canonical total score for the decision. Optional alias of legacy `score`.
   */
  @IsOptional()
  @IsNumber()
  totalScore?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ScoreBreakdownRowDto)
  scoreBreakdown?: ScoreBreakdownRowDto[];

  /**
   * Revision hồ sơ mà giảng viên đã xem. Khi khác `submissionRevision` hiện
   * tại, server trả 409 APPLICATION_SUBMISSION_CHANGED và không ghi quyết định.
   */
  @IsOptional()
  @IsInt()
  @Min(0)
  expectedSubmissionRevision?: number;

  /** Tương tự cho `reviewRevision` (409 APPLICATION_REVIEW_CHANGED). */
  @IsOptional()
  @IsInt()
  @Min(0)
  expectedReviewRevision?: number;

  /** Tùy chọn gửi kèm email thông báo kết quả đến sinh viên khi hoàn tất duyệt. */
  @IsOptional()
  @IsBoolean()
  sendEmail?: boolean;
}
