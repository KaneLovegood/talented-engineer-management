import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

const REVIEW_LIST_STATUSES = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'RESUBMITTED',
  'NEEDS_SUPPLEMENT',
  'SCORED',
] as const;

export class ReviewerApplicationsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  search?: string;

  @IsOptional()
  @IsIn(REVIEW_LIST_STATUSES)
  status?: (typeof REVIEW_LIST_STATUSES)[number];

  @IsOptional()
  @IsString()
  cycleId?: string;

  @IsOptional()
  @IsString()
  reviewerId?: string;
}
