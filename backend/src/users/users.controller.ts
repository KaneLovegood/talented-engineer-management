import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';

import { type AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { AssignCoordinatorDelegationDto } from './dto/assign-coordinator-delegation.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @Roles('SYSTEM_ADMINISTRATOR')
  listUsers(@CurrentUser() user: AuthUser, @Query() query: ListUsersQueryDto) {
    return this.usersService.listUsers(user, query);
  }

  @Post()
  @Roles('SYSTEM_ADMINISTRATOR')
  createUser(@CurrentUser() user: AuthUser, @Body() dto: CreateUserDto) {
    return this.usersService.createUser(user, dto);
  }

  @Get('creation-options')
  @Roles('SYSTEM_ADMINISTRATOR', 'MAJOR_HEAD')
  getCreationOptions(@CurrentUser() user: AuthUser) {
    return this.usersService.getCreationOptions(user);
  }

  @Get('coordinators')
  @Roles('MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR')
  listCoordinators(@CurrentUser() user: AuthUser) {
    return this.usersService.listCoordinatorsForMajorHead(user);
  }

  @Put('coordinators/:id/delegation')
  @Roles('MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR')
  assignCoordinatorDelegation(
    @CurrentUser() user: AuthUser,
    @Param('id') coordinatorId: string,
    @Body() dto: AssignCoordinatorDelegationDto,
  ) {
    return this.usersService.assignCoordinatorDelegation(user, coordinatorId, dto);
  }

  @Get(':id')
  @Roles('SYSTEM_ADMINISTRATOR')
  getUserById(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.usersService.getUserById(user, id);
  }

  @Put(':id')
  @Roles('SYSTEM_ADMINISTRATOR')
  updateUser(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.usersService.updateUser(user, id, dto);
  }
}
