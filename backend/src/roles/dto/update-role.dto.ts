import { IsEnum, IsOptional, IsString } from 'class-validator';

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
}
