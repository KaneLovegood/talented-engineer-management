import { Type } from 'class-transformer';
import { IsArray, IsEnum, IsNotEmpty, IsString, ValidateNested } from 'class-validator';

import { RBAC_SCOPES, type RbacScope } from '../../auth/rbac.types';

export class RolePermissionItemDto {
  @IsString()
  @IsNotEmpty()
  permissionCode!: string;

  @IsEnum(RBAC_SCOPES, { message: 'Scope phải là một trong: ALL, FACULTY, MAJOR, OWN' })
  scope!: RbacScope;
}

export class UpdateRolePermissionsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RolePermissionItemDto)
  permissions!: RolePermissionItemDto[];
}
