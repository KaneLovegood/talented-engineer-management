import { Body, Controller, Get, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { ActiveCycleResponse, StudentApplicationResponse } from './achievement.types';
import { AchievementsService } from './achievements.service';
import { SaveApplicationDraftDto } from './dto/save-application-draft.dto';

@ApiTags('Student Applications')
@ApiBearerAuth('bearer-auth')
@Controller('student')
@Roles('STUDENT')
export class StudentApplicationsController {
  constructor(private readonly achievementsService: AchievementsService) {}

  @Get('active-cycle')
  activeCycle(@CurrentUser() user: AuthUser): Promise<ActiveCycleResponse> {
    return this.achievementsService.getActiveCycle(user);
  }

  @Get('applications/active')
  activeApplication(@CurrentUser() user: AuthUser): Promise<StudentApplicationResponse> {
    return this.achievementsService.getActiveApplication(user);
  }

  @Put('applications/active/draft')
  saveDraft(
    @CurrentUser() user: AuthUser,
    @Body() dto: SaveApplicationDraftDto,
  ): Promise<StudentApplicationResponse> {
    return this.achievementsService.saveApplicationDraft(user, dto);
  }

  @Post('applications/active/submit')
  submit(@CurrentUser() user: AuthUser): Promise<StudentApplicationResponse> {
    return this.achievementsService.submitApplication(user);
  }
}
