import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { type AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermission } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { AddCoordinatorDto } from './dto/add-coordinator.dto';
import { AssignCoordinatorDelegationDto } from './dto/assign-coordinator-delegation.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth('bearer-auth')
@Roles('SYSTEM_ADMINISTRATOR', 'MAJOR_HEAD', 'FACULTY_ADMINISTRATOR', 'KSTN_PROGRAM_COORDINATOR')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) { }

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

  @Get('creation-options')
  getCreationOptions(@CurrentUser() user: AuthUser) {
    return this.usersService.getCreationOptions(user);
  }

  @Get('coordinators')
  @RequirePermission('COORDINATOR_READ')
  listCoordinators(@CurrentUser() user: AuthUser) {
    return this.usersService.listCoordinatorsForMajorHead(user);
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
  revokeCoordinatorDelegation(
    @CurrentUser() user: AuthUser,
    @Param('id') coordinatorId: string,
  ) {
    return this.usersService.revokeCoordinatorDelegation(user, coordinatorId);
  }

  @Get(':id')
  @RequirePermission('USER_READ')
  getUserById(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.usersService.getUserById(user, id);
  }

  @Put(':id')
  @RequirePermission('USER_UPDATE')
  updateUser(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.usersService.updateUser(user, id, dto);
  }
}
