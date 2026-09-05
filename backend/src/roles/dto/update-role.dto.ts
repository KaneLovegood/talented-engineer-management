import { IsEnum, IsOptional, IsString } from 'class-validator';

import { RBAC_SCOPES, type RbacScope } from '../../auth/rbac.types';

export class UpdateRoleDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsEnum(['ACTIVE', 'INACTIVE'], { message: 'Trạng thái phải là ACTIVE hoặc INACTIVE' })
  @IsOptional()
  status?: 'ACTIVE' | 'INACTIVE';

  @IsEnum(RBAC_SCOPES, { message: 'Scope phải là một trong: ALL, FACULTY, MAJOR, PROGRAM, OWN' })
  @IsOptional()
  scope?: RbacScope;
}
