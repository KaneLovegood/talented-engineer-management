import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsMongoId,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class CreateRuleSetDto {
  @IsString()
  @Matches(/^K\d+$/, {
    message: 'Khóa áp dụng phải có dạng K theo sau bởi chữ số, ví dụ K18.',
  })
  @MaxLength(100)
  programId!: string;

  @IsString()
  @MaxLength(200)
  name!: string;

  @IsString()
  @MaxLength(1000)
  description!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsString({ each: true })
  reuseCriterionIds?: string[];

  @IsOptional()
  @IsMongoId()
  systemCriteriaProfileId?: string;

  @ValidateIf((dto: CreateRuleSetDto) => Boolean(dto.systemCriteriaProfileId))
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsString({ each: true })
  systemCriterionCodes?: string[];
}
