import {
  ArrayUnique,
  IsArray,
  IsEmail,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MinLength,
} from 'class-validator';

import { ROLE_CODES, type RoleCode } from '../../auth/auth.types';

export class CreateUserDto {
  @IsString()
  @IsNotEmpty()
  institutionalCode!: string;

  @IsEmail()
  @IsNotEmpty()
  institutionalEmail!: string;

  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsIn(ROLE_CODES)
  role!: RoleCode;

  @IsOptional()
  @IsString()
  @MinLength(6)
  password?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ArrayUnique()
  facultyCodes?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ArrayUnique()
  majorCodes?: string[];

  @IsOptional()
  @IsArray()
  @IsUUID('7', { each: true })
  @ArrayUnique()
  programIds?: string[];

  @IsOptional()
  @IsEnum(['ACTIVE', 'DISABLED'])
  status?: 'ACTIVE' | 'DISABLED';
}
