import { Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

export class CollaboratorDto {
  @IsString()
  @IsNotEmpty()
  code!: string;

  @IsIn([1, 2, 3])
  role!: 1 | 2 | 3;
}

export class UpdateRuleSetSharingDto {
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CollaboratorDto)
  collaborators?: CollaboratorDto[];

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  editorCodes?: string[];

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  commenterCodes?: string[];

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  viewerCodes?: string[];

  @IsOptional()
  @IsBoolean()
  canAnyoneEdit?: boolean;

  @IsOptional()
  @IsBoolean()
  canAnyoneComment?: boolean;

  @IsOptional()
  @IsBoolean()
  notify?: boolean;

  @IsOptional()
  @IsString()
  message?: string;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  notifiedCodes?: string[];
}
