import { IsArray, IsOptional, IsString } from 'class-validator';

export class UpdateRolePermissionsDto {
  /**
   * Danh sách mã quyền phân cho vai trò.
   * Role mang sẵn scope, không cần gán scope cho từng quyền.
   */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  permissionCodes?: string[];

  /**
   * Hỗ trợ tương thích ngược nếu client gửi trường permissions
   */
  @IsOptional()
  @IsArray()
  permissions?: Array<string | { permissionCode: string; scope?: string; scopes?: string[] }>;
}
