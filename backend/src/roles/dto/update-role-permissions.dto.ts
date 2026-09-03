import { Type } from 'class-transformer';
import { IsArray, IsEnum, IsNotEmpty, IsOptional, IsString, ValidateNested } from 'class-validator';

import { RBAC_SCOPES, type RbacScope } from '../../auth/rbac.types';

export class RolePermissionItemDto {
  @IsString()
  @IsNotEmpty()
  permissionCode!: string;

  @IsEnum(RBAC_SCOPES, { message: 'Scope phải là một trong: ALL, FACULTY, MAJOR, OWN' })
  scope!: RbacScope;

  /**
   * Multi-scope: khi được cung cấp và không rỗng, ghi đè trường scope đơn.
   * VD: ['FACULTY', 'MAJOR'] — người dùng có thể thấy tài khoản cả theo khoa lẫn theo ngành.
   */
  @IsOptional()
  @IsArray()
  @IsEnum(RBAC_SCOPES, { each: true, message: 'Mỗi scope phải là ALL, FACULTY, MAJOR hoặc OWN' })
  scopes?: RbacScope[];
}

export class UpdateRolePermissionsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RolePermissionItemDto)
  permissions!: RolePermissionItemDto[];
}
