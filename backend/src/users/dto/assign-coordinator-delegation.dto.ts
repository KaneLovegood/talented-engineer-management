import { ArrayUnique, IsArray, IsOptional, IsString } from 'class-validator';

export class AssignCoordinatorDelegationDto {
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ArrayUnique()
  programCodes?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ArrayUnique()
  scoringRuleSetIds?: string[];
}
