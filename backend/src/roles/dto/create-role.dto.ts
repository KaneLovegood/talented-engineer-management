import { IsEnum, IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';

import { RBAC_SCOPES, type RbacScope } from '../../auth/rbac.types';

export class CreateRoleDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^[A-Z0-9_]+$/, {
    message: 'Mã vai trò chỉ được chứa chữ in hoa, số và dấu gạch dưới (VD: FACULTY_COORDINATOR)',
  })
  code!: string;

  @IsString()
  @IsNotEmpty({ message: 'Tên vai trò không được để trống' })
  name!: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsEnum(RBAC_SCOPES, { message: 'Scope phải là một trong: ALL, FACULTY, MAJOR, PROGRAM, OWN' })
  @IsOptional()
  scope?: RbacScope;

  @IsString()
  @IsOptional()
  preset?: 'EMPTY' | 'VIEWER' | 'EDITOR' | 'MANAGER' | 'FULL_ACCESS';
}
