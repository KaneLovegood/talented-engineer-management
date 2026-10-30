import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { ADMIN_ROLE_CODES } from '../auth/admin-roles.constants';
import { type AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermission } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { CloneRoleDto } from './dto/clone-role.dto';
import { CreateRoleDto } from './dto/create-role.dto';
import { ListRoleMembersQueryDto } from './dto/list-role-members-query.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { UpdateRolePermissionsDto } from './dto/update-role-permissions.dto';
import { RolesService } from './roles.service';

@ApiTags('Roles & Permissions')
@ApiBearerAuth('bearer-auth')
@Controller('roles')
@Roles(...ADMIN_ROLE_CODES)
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  @RequirePermission('ROLE_READ')
  listRoles(@CurrentUser() user: AuthUser) {
    return this.rolesService.listRoles(user);
  }

  @Get('permissions/catalog')
  @RequirePermission('ROLE_READ')
  listPermissions() {
    return this.rolesService.listPermissions();
  }

  @Get('users/:userId/effective-permissions')
  @RequirePermission('ROLE_READ')
  getUserEffectivePermissions(@Param('userId') userId: string) {
    return this.rolesService.getUserEffectivePermissions(userId);
  }

  @Get(':code/members')
  @RequirePermission('ROLE_READ')
  listRoleMembers(
    @CurrentUser() user: AuthUser,
    @Param('code') code: string,
    @Query() query: ListRoleMembersQueryDto,
  ) {
    return this.rolesService.listRoleMembers(code, user, query);
  }

  @Get(':code')
  @RequirePermission('ROLE_READ')
  getRoleByCode(@CurrentUser() user: AuthUser, @Param('code') code: string) {
    return this.rolesService.getRoleByCode(code, user);
  }

  @Post()
  @RequirePermission('ROLE_CREATE')
  createRole(@CurrentUser() user: AuthUser, @Body() dto: CreateRoleDto) {
    return this.rolesService.createRole(dto);
  }

  @Put(':code')
  @RequirePermission('ROLE_UPDATE')
  updateRole(
    @CurrentUser() user: AuthUser,
    @Param('code') code: string,
    @Body() dto: UpdateRoleDto,
  ) {
    return this.rolesService.updateRole(code, dto, user);
  }

  @Post(':code/clone')
  @RequirePermission('ROLE_CREATE')
  cloneRole(@CurrentUser() user: AuthUser, @Param('code') code: string, @Body() dto: CloneRoleDto) {
    return this.rolesService.cloneRole(code, dto);
  }

  @Delete(':code')
  @RequirePermission('ROLE_DELETE')
  deleteRole(@CurrentUser() user: AuthUser, @Param('code') code: string) {
    return this.rolesService.deleteRole(code);
  }

  @Put(':code/permissions')
  @RequirePermission('ROLE_UPDATE')
  updateRolePermissions(
    @CurrentUser() user: AuthUser,
    @Param('code') code: string,
    @Body() dto: UpdateRolePermissionsDto,
  ) {
    return this.rolesService.updateRolePermissions(code, dto, user);
  }

  @Post('reconcile')
  @RequirePermission('ROLE_UPDATE')
  reconcileRolePermissions(@Body() dto?: { dryRun?: boolean }) {
    return this.rolesService.reconcileRolePermissions({ dryRun: dto?.dryRun ?? true });
  }
}
