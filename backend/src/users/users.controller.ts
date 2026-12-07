import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { ADMIN_ROLE_CODES } from '../auth/admin-roles.constants';
import { type AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireAnyPermission, RequirePermission } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { AddCoordinatorDto } from './dto/add-coordinator.dto';
import { AssignCoordinatorDelegationDto } from './dto/assign-coordinator-delegation.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { ListCoordinatorsQueryDto } from './dto/list-coordinators-query.dto';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth('bearer-auth')
@Controller('users')
@Roles(...ADMIN_ROLE_CODES)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @RequirePermission('USER_READ')
  listUsers(@CurrentUser() user: AuthUser, @Query() query: ListUsersQueryDto) {
    return this.usersService.listUsers(user, query);
  }

  @Post()
  @RequirePermission('USER_CREATE')
  createUser(@CurrentUser() user: AuthUser, @Body() dto: CreateUserDto) {
    return this.usersService.createUser(user, dto);
  }

  @Get('permissions/catalog')
  @RequirePermission('USER_UPDATE')
  @ApiOperation({ summary: 'Lấy danh mục quyền có thể cấp trực tiếp cho tài khoản' })
  listAssignablePermissions(@Query('role') role?: string) {
    return this.usersService.listAssignablePermissions(role);
  }

  @Get('creation-options')
  @RequireAnyPermission(
    'USER_READ',
    'USER_CREATE',
    'COORDINATOR_READ',
    'COORDINATOR_CREATE',
    'COORDINATOR_UPDATE',
  )
  getCreationOptions(@CurrentUser() user: AuthUser) {
    return this.usersService.getCreationOptions(user);
  }

  @Get('coordinators')
  @RequirePermission('COORDINATOR_READ')
  listCoordinators(@CurrentUser() user: AuthUser, @Query() query: ListCoordinatorsQueryDto) {
    return this.usersService.listCoordinatorsForMajorHead(user, query);
  }

  @Post('coordinators')
  @RequirePermission('COORDINATOR_CREATE')
  addCoordinator(@CurrentUser() user: AuthUser, @Body() dto: AddCoordinatorDto) {
    return this.usersService.addCoordinator(user, dto);
  }

  @Put('coordinators/:id/delegation')
  @RequirePermission('COORDINATOR_UPDATE')
  assignCoordinatorDelegation(
    @CurrentUser() user: AuthUser,
    @Param('id') coordinatorId: string,
    @Body() dto: AssignCoordinatorDelegationDto,
  ) {
    return this.usersService.assignCoordinatorDelegation(user, coordinatorId, dto);
  }

  @Delete('coordinators/:id/delegation')
  @RequirePermission('COORDINATOR_DELETE')
  revokeCoordinatorDelegation(@CurrentUser() user: AuthUser, @Param('id') coordinatorId: string) {
    return this.usersService.revokeCoordinatorDelegation(user, coordinatorId);
  }

  @Get('search-share')
  @RequireAnyPermission('USER_READ', 'CRITERIA_READ', 'CRITERIA_UPDATE')
  searchShareUsers(@CurrentUser() user: AuthUser, @Query('q') query?: string) {
    return this.usersService.searchShareUsers(user, query);
  }

  @Get(':id')
  @RequirePermission('USER_READ')
  getUserById(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.usersService.getUserById(user, id);
  }

  @Put(':id')
  @RequirePermission('USER_UPDATE')
  updateUser(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.usersService.updateUser(user, id, dto);
  }

  @Post(':id/reset-password')
  @RequirePermission('USER_UPDATE')
  resetUserPassword(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.usersService.resetUserPassword(user, id);
  }
}
