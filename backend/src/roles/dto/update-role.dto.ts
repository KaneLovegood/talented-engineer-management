import { IsEnum, IsOptional, IsString } from 'class-validator';

import { SCOPE_TYPES, type ScopeType } from '../../auth/rbac.types';

export class UpdateRoleDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsEnum(SCOPE_TYPES, {
    message: `Phạm vi vai trò phải thuộc một trong các giá trị: ${SCOPE_TYPES.join(', ')}`,
  })
  @IsOptional()
  scopeType?: ScopeType;

  @IsEnum(['ACTIVE', 'INACTIVE'], { message: 'Trạng thái phải là ACTIVE hoặc INACTIVE' })
  @IsOptional()
  status?: 'ACTIVE' | 'INACTIVE';
}
