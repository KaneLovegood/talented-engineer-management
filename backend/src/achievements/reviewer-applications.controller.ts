import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { ADMIN_ROLE_CODES } from '../auth/admin-roles.constants';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermission } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { AchievementsService } from './achievements.service';
import { UndoApplicationTransitionDto } from './dto/undo-application-transition.dto';
import { UpdateApplicationDecisionDto } from './dto/update-application-decision.dto';

@ApiTags('Reviewer Applications')
@ApiBearerAuth('bearer-auth')
@Controller('reviewer/applications')
@Roles(...ADMIN_ROLE_CODES)
export class ReviewerApplicationsController {
  constructor(private readonly achievementsService: AchievementsService) {}

  @Get()
  @RequirePermission('PROGRAM_CYCLE_READ')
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

  @Get('cycle/:cycleId/criteria-appraisal')
  @RequirePermission('PROGRAM_CYCLE_READ')
  getCriteriaAppraisal(
    @CurrentUser() user: AuthUser,
    @Param('cycleId') cycleId: string,
  ): Promise<any> {
    return this.achievementsService.getCriteriaAppraisalForReviewer(user, cycleId);
  }

  @Get(':id')
  @RequirePermission('PROGRAM_CYCLE_READ')
  getById(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<any> {
    return this.achievementsService.getApplicationDetails(user, id);
  }

  @Put(':id/criteria/:criterionCode/score')
  @RequirePermission('PROGRAM_CYCLE_APPROVE')
  updateCriterionScore(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('criterionCode') criterionCode: string,
    @Body() dto: { score?: number; isAutoScored: boolean },
  ): Promise<any> {
    return this.achievementsService.updateSingleCriterionScore(user, id, criterionCode, dto);
  }

  @Put(':id/achievements/:achievementId/review')
  @RequirePermission('PROGRAM_CYCLE_APPROVE')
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
  @RequirePermission('PROGRAM_CYCLE_APPROVE')
  updateStatus(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateApplicationDecisionDto,
  ): Promise<any> {
    return this.achievementsService.updateApplicationStatus(user, id, dto);
  }

  @Post(':id/enroll')
  @RequirePermission('PROGRAM_CYCLE_APPROVE')
  enroll(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<any> {
    return this.achievementsService.enrollApplication(user, id);
  }

  @Post(':id/confirm-outcome')
  @RequirePermission('PROGRAM_CYCLE_APPROVE')
  confirmOutcome(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<any> {
    return this.achievementsService.confirmApplicationOutcome(user, id);
  }

  @Post(':id/undo')
  @RequirePermission('PROGRAM_CYCLE_APPROVE')
  undoTransition(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UndoApplicationTransitionDto,
  ): Promise<any> {
    return this.achievementsService.undoApplicationTransition(user, id, dto);
  }
}
