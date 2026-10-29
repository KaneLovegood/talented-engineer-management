import { Controller, Delete, Get, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermission } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { AchievementWarehouseService } from './services/achievement-warehouse.service';

@ApiTags('Student Achievement Warehouse')
@ApiBearerAuth('bearer-auth')
@Controller('student/achievement-warehouse')
@Roles('STUDENT')
export class AchievementWarehouseController {
  constructor(private readonly warehouse: AchievementWarehouseService) {}

  @Get()
  @RequirePermission('ACHIEVEMENT_READ')
  async list(@CurrentUser() user: AuthUser) {
    const [items, summary] = await Promise.all([
      this.warehouse.list(user),
      this.warehouse.getSummary(user),
    ]);
    return { items, summary };
  }

  @Get('summary')
  @RequirePermission('ACHIEVEMENT_READ')
  summary(@CurrentUser() user: AuthUser) {
    return this.warehouse.getSummary(user);
  }

  @Put(':id')
  @RequirePermission('ACHIEVEMENT_CREATE')
  store(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
  ) {
    return this.warehouse.store(user, id);
  }

  @Delete(':id')
  @RequirePermission('ACHIEVEMENT_DELETE')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
  ) {
    return this.warehouse.remove(user, id);
  }
}
