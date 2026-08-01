import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export const REVIEW_DECISIONS = [
  'APPROVED',
  'REJECTED',
  'NEEDS_SUPPLEMENT',
] as const;
export type ReviewDecision = (typeof REVIEW_DECISIONS)[number];

export class IndividualReviewDto {
  @IsString()
  @IsNotEmpty()
  achievementId!: string;

  @IsEnum(REVIEW_DECISIONS)
  decision!: ReviewDecision;

  @ValidateIf((value: IndividualReviewDto) => value.decision !== 'APPROVED')
  @IsString()
  @IsNotEmpty({ message: 'Phải nhập lý do hoặc hướng dẫn bổ sung.' })
  comment?: string;
}

export class BatchReviewDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => IndividualReviewDto)
  reviews!: IndividualReviewDto[];

  @IsOptional()
  @IsBoolean()
  autoApproveRemaining?: boolean;

  @IsInt()
  @Min(0)
  version!: number;
}

export class FinalizeReviewDto {
  @IsInt()
  @Min(0)
  version!: number;
}
