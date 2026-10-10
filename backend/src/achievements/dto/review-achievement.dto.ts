import { IsIn, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export const REVIEW_ACHIEVEMENT_STATUSES = [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'NEEDS_SUPPLEMENT',
] as const;

export type ReviewAchievementStatus = (typeof REVIEW_ACHIEVEMENT_STATUSES)[number];

/** DTO duyệt từng thành tích, có validation runtime và guard revision. */
export class ReviewAchievementDto {
  @IsIn(REVIEW_ACHIEVEMENT_STATUSES)
  status!: ReviewAchievementStatus;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  expectedSubmissionRevision?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  expectedReviewRevision?: number;
}
