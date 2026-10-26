import { IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

import type { ScoringCommentTargetType } from '../schemas/scoring-comment.schema';

export class CreateScoringCommentDto {
  @IsOptional()
  @IsIn(['RULE_SET', 'CRITERION', 'FORM_FIELD', 'GENERAL'])
  targetType?: ScoringCommentTargetType;

  @IsOptional()
  @IsString()
  targetId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  targetLabel?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  content!: string;

  @IsOptional()
  @IsString()
  versionId?: string;
}

export class ReplyScoringCommentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  content!: string;
}

export class ToggleResolveCommentDto {
  @IsBoolean()
  isResolved!: boolean;
}

export class ListScoringCommentsQueryDto {
  @IsOptional()
  @IsString()
  versionId?: string;

  @IsOptional()
  @IsString()
  targetId?: string;

  @IsOptional()
  @IsIn(['RULE_SET', 'CRITERION', 'FORM_FIELD', 'GENERAL'])
  targetType?: ScoringCommentTargetType;
}
