import {
  ArrayUnique,
  IsArray,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MinLength,
} from 'class-validator';

import { CUSTOM_ROLE_CODE_REGEX, type RoleCode } from '../../auth/auth.types';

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

  @IsString()
  @Matches(CUSTOM_ROLE_CODE_REGEX, { message: 'Mã vai trò không hợp lệ.' })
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
