import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class CopyCriteriaDto {
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsString({ each: true })
  criterionIds: string[] = [];

  @IsOptional()
  @IsBoolean()
  copyFormTemplate?: boolean;

  @IsOptional()
  @IsUUID('7')
  sourceVersionId?: string;
}

export type CopyCriteriaOptions = Pick<CopyCriteriaDto, 'copyFormTemplate' | 'sourceVersionId'>;
