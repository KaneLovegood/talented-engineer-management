import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateRuleSetAccessRequestDto {
  @IsNotEmpty()
  @IsIn(['EDIT', 'COMMENT'])
  requestType!: 'EDIT' | 'COMMENT';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class ReviewRuleSetAccessRequestDto {
  @IsNotEmpty()
  @IsIn(['APPROVE', 'REJECT'])
  action!: 'APPROVE' | 'REJECT';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
