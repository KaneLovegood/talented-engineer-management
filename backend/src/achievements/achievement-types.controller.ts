import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { ADMIN_ROLE_CODES } from '../auth/admin-roles.constants';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireAnyPermission, RequirePermission } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AchievementTypeResponse } from './achievement.types';
import { CreateAchievementTypeDto } from './dto/create-achievement-type.dto';
import { UpdateAchievementTypeDto } from './dto/update-achievement-type.dto';
import { AchievementTypeService } from './services/achievement-type.service';

@ApiTags('Achievement Types')
@ApiBearerAuth('bearer-auth')
@Controller('achievements/types')
export class AchievementTypesController {
  constructor(private readonly achievementTypes: AchievementTypeService) {}

  @Get()
  @RequireAnyPermission('ACHIEVEMENT_READ', 'CRITERIA_READ', 'PROGRAM_CYCLE_READ')
  list(@CurrentUser() user: AuthUser): Promise<AchievementTypeResponse[]> {
    return this.achievementTypes.listTypes(user);
  }

  @Get(':id')
  @RequireAnyPermission('ACHIEVEMENT_READ', 'CRITERIA_READ', 'PROGRAM_CYCLE_READ')
  getById(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<AchievementTypeResponse> {
    return this.achievementTypes.getTypeById(user, id);
  }

  @Post()
  @Roles(...ADMIN_ROLE_CODES)
  @RequirePermission('ACHIEVEMENT_CREATE')
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateAchievementTypeDto,
  ): Promise<AchievementTypeResponse> {
    return this.achievementTypes.createType(user, dto);
  }

  @Put(':id')
  @Roles(...ADMIN_ROLE_CODES)
  @RequirePermission('ACHIEVEMENT_UPDATE')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateAchievementTypeDto,
  ): Promise<AchievementTypeResponse> {
    return this.achievementTypes.updateType(user, id, dto);
  }

  @Delete(':id')
  @Roles(...ADMIN_ROLE_CODES)
  @RequirePermission('ACHIEVEMENT_DELETE')
  delete(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<{ success: boolean; message: string }> {
    return this.achievementTypes.deleteType(user, id);
  }

  @Post(':id/publish')
  @Roles(...ADMIN_ROLE_CODES)
  @RequirePermission('ACHIEVEMENT_UPDATE')
  publish(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<AchievementTypeResponse> {
    return this.achievementTypes.publishTypeSchema(user, id);
  }
}
