import { IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';

export class CloneRoleDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^[A-Z0-9_]+$/, {
    message: 'Mã vai trò mới chỉ được chứa chữ in hoa, số và dấu gạch dưới',
  })
  newCode!: string;

  @IsString()
  @IsNotEmpty({ message: 'Tên vai trò mới không được để trống' })
  newName!: string;

  @IsString()
  @IsOptional()
  description?: string;
}
