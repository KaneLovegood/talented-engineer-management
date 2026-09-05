import { Body, Controller, Get, Param, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermission } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { AchievementsService } from './achievements.service';
import { UpdateApplicationDecisionDto } from './dto/update-application-decision.dto';

@ApiTags('Reviewer Applications')
@ApiBearerAuth('bearer-auth')
@Controller('reviewer/applications')
@Roles(
  'MAJOR_HEAD',
  'KSTN_PROGRAM_COORDINATOR',
  'FACULTY_ADMINISTRATOR',
  'FACULTY_LEADERSHIP_REPRESENTATIVE',
  'SCHOOL_LEADERSHIP',
  'ACADEMIC_AFFAIRS_REPRESENTATIVE',
  'SYSTEM_ADMINISTRATOR',
)
export class ReviewerApplicationsController {
  constructor(private readonly achievementsService: AchievementsService) {}

  @Get()
  @Roles(
    'MAJOR_HEAD',
    'KSTN_PROGRAM_COORDINATOR',
    'FACULTY_ADMINISTRATOR',
    'FACULTY_LEADERSHIP_REPRESENTATIVE',
    'SCHOOL_LEADERSHIP',
    'ACADEMIC_AFFAIRS_REPRESENTATIVE',
    'SYSTEM_ADMINISTRATOR',
  )
  @RequirePermission('APPLICATION_READ')
  list(
    @CurrentUser() user: AuthUser,
    @Query('cycleId') cycleId?: string,
    @Query('status') status?: string,
    @Query('programId') programId?: string,
  ): Promise<any[]> {
    return this.achievementsService.listApplicationsForReviewer(user, {
      cycleId,
      status,
      programId,
    });
  }

  @Get(':id')
  @Roles(
    'MAJOR_HEAD',
    'KSTN_PROGRAM_COORDINATOR',
    'FACULTY_ADMINISTRATOR',
    'FACULTY_LEADERSHIP_REPRESENTATIVE',
    'SCHOOL_LEADERSHIP',
    'ACADEMIC_AFFAIRS_REPRESENTATIVE',
    'SYSTEM_ADMINISTRATOR',
  )
  @RequirePermission('APPLICATION_READ')
  getById(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<any> {
    return this.achievementsService.getApplicationDetails(user, id);
  }

  @Put(':id/achievements/:achievementId/review')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR')
  @RequirePermission('APPLICATION_REVIEW')
  reviewAchievement(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('achievementId') achievementId: string,
    @Body()
    dto: { status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'NEEDS_SUPPLEMENT'; comment?: string },
  ): Promise<any> {
    return this.achievementsService.updateAchievementReviewStatus(user, id, achievementId, dto);
  }

  @Put(':id/status')
  @Roles('MAJOR_HEAD')
  @RequirePermission('APPLICATION_APPROVE')
  updateStatus(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateApplicationDecisionDto,
  ): Promise<any> {
    return this.achievementsService.updateApplicationStatus(user, id, dto);
  }
}
