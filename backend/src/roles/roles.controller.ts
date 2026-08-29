import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { Roles } from '../auth/decorators/roles.decorator';
import { CloneRoleDto } from './dto/clone-role.dto';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { UpdateRolePermissionsDto } from './dto/update-role-permissions.dto';
import { RolesService } from './roles.service';

@ApiTags('Roles & Permissions')
@ApiBearerAuth('bearer-auth')
@Controller('roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  @Roles('SYSTEM_ADMINISTRATOR')
  listRoles() {
    return this.rolesService.listRoles();
  }

  @Get('permissions/catalog')
  @Roles('SYSTEM_ADMINISTRATOR')
  listPermissions() {
    return this.rolesService.listPermissions();
  }

  @Get('users/:userId/effective-permissions')
  @Roles('SYSTEM_ADMINISTRATOR', 'FACULTY_ADMINISTRATOR', 'MAJOR_HEAD')
  getUserEffectivePermissions(@Param('userId') userId: string) {
    return this.rolesService.getUserEffectivePermissions(userId);
  }

  @Get(':code')
  @Roles('SYSTEM_ADMINISTRATOR')
  getRoleByCode(@Param('code') code: string) {
    return this.rolesService.getRoleByCode(code);
  }

  @Post()
  @Roles('SYSTEM_ADMINISTRATOR')
  createRole(@Body() dto: CreateRoleDto) {
    return this.rolesService.createRole(dto);
  }

  @Put(':code')
  @Roles('SYSTEM_ADMINISTRATOR')
  updateRole(@Param('code') code: string, @Body() dto: UpdateRoleDto) {
    return this.rolesService.updateRole(code, dto);
  }

  @Post(':code/clone')
  @Roles('SYSTEM_ADMINISTRATOR')
  cloneRole(@Param('code') code: string, @Body() dto: CloneRoleDto) {
    return this.rolesService.cloneRole(code, dto);
  }

  @Delete(':code')
  @Roles('SYSTEM_ADMINISTRATOR')
  deleteRole(@Param('code') code: string) {
    return this.rolesService.deleteRole(code);
  }

  @Put(':code/permissions')
  @Roles('SYSTEM_ADMINISTRATOR')
  updateRolePermissions(
    @Param('code') code: string,
    @Body() dto: UpdateRolePermissionsDto,
  ) {
    return this.rolesService.updateRolePermissions(code, dto);
  }
}
