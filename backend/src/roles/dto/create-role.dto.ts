import { IsEnum, IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';

import { SCOPE_TYPES, type ScopeType } from '../../auth/rbac.types';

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

  @IsEnum(SCOPE_TYPES, {
    message: `Phạm vi vai trò phải thuộc một trong các giá trị: ${SCOPE_TYPES.join(', ')}`,
  })
  @IsOptional()
  scopeType?: ScopeType;

  @IsString()
  @IsOptional()
  preset?: 'EMPTY' | 'VIEWER' | 'EDITOR' | 'MANAGER' | 'FULL_ACCESS';
}
