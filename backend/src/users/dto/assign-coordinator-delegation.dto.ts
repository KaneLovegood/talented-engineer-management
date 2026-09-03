import { ArrayUnique, IsArray, IsOptional, IsString, IsUUID } from 'class-validator';

export class AssignCoordinatorDelegationDto {
  @IsOptional()
  @IsArray()
  @IsUUID('7', { each: true })
  @ArrayUnique()
  programIds?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ArrayUnique()
  scoringRuleSetIds?: string[];
}
