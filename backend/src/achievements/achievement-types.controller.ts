import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermission } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AchievementTypeResponse } from './achievement.types';
import { AchievementsService } from './achievements.service';
import { CreateAchievementTypeDto } from './dto/create-achievement-type.dto';
import { UpdateAchievementTypeDto } from './dto/update-achievement-type.dto';

@ApiTags('Achievement Types')
@ApiBearerAuth('bearer-auth')
@Controller('achievements/types')
export class AchievementTypesController {
  constructor(private readonly achievementsService: AchievementsService) {}

  @Get()
  @RequirePermission('ACHIEVEMENT_READ')
  @Roles(
    'STUDENT',
    'MAJOR_HEAD',
    'SYSTEM_ADMINISTRATOR',
    'FACULTY_ADMINISTRATOR',
    'KSTN_PROGRAM_COORDINATOR',
  )
  list(@CurrentUser() user: AuthUser): Promise<AchievementTypeResponse[]> {
    return this.achievementsService.listTypes(user);
  }

  @Get(':id')
  @RequirePermission('ACHIEVEMENT_READ')
  @Roles(
    'STUDENT',
    'MAJOR_HEAD',
    'SYSTEM_ADMINISTRATOR',
    'FACULTY_ADMINISTRATOR',
    'KSTN_PROGRAM_COORDINATOR',
  )
  getById(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<AchievementTypeResponse> {
    return this.achievementsService.getTypeById(user, id);
  }

  @Post()
  @RequirePermission('ACHIEVEMENT_CREATE')
  @Roles('MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR')
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateAchievementTypeDto,
  ): Promise<AchievementTypeResponse> {
    return this.achievementsService.createType(user, dto);
  }

  @Put(':id')
  @RequirePermission('ACHIEVEMENT_UPDATE')
  @Roles('MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateAchievementTypeDto,
  ): Promise<AchievementTypeResponse> {
    return this.achievementsService.updateType(user, id, dto);
  }

  @Delete(':id')
  @RequirePermission('ACHIEVEMENT_DELETE')
  @Roles('MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR')
  delete(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<{ success: boolean; message: string }> {
    return this.achievementsService.deleteType(user, id);
  }

  @Post(':id/publish')
  @RequirePermission('ACHIEVEMENT_UPDATE')
  @Roles('MAJOR_HEAD', 'SYSTEM_ADMINISTRATOR')
  publish(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<AchievementTypeResponse> {
    return this.achievementsService.publishTypeSchema(user, id);
  }
}
