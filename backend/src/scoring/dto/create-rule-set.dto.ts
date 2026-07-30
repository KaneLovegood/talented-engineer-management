import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class CreateRuleSetDto {
  @IsString()
  @Matches(/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/)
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
}
