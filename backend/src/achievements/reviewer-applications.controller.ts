import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { ADMIN_ROLE_CODES } from '../auth/admin-roles.constants';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermission } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { AchievementsService } from './achievements.service';
import { ReviewAchievementDto } from './dto/review-achievement.dto';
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
    @Query('q') q?: string,
    @Query('submissionMethod') submissionMethod?: string,
    @Query('sortBy') sortBy?: string,
    @Query('order') order?: string,
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
    @Query('decisionGroup') decisionGroup?: string,
    @Query('criterionCode') criterionCode?: string,
    @Query('criterionStatus') criterionStatus?: string,
  ): Promise<any[] | { items: any[]; nextCursor: string | null; hasMore: boolean; total: number }> {
    return this.achievementsService.listApplicationsForReviewer(user, {
      criterionCode,
      criterionStatus,
      cursor,
      cycleId,
      decisionGroup,
      limit: limit === undefined ? undefined : Number(limit),
      order,
      programId,
      q,
      sortBy,
      status,
      submissionMethod,
    });
  }

  // Thống kê nhẹ cho dashboard (chỉ count/group trên DB, không tải full list).
  // Khai báo trước ':id' để 'stats' không bị nuốt bởi route param.
  @Get('stats')
  @RequirePermission('PROGRAM_CYCLE_READ')
  getStats(
    @CurrentUser() user: AuthUser,
    @Query('cycleId') cycleId?: string,
    @Query('programId') programId?: string,
  ): Promise<{
    total: number;
    byStatus: Record<string, number>;
    byCycle: Array<{ cycleId: string; count: number }>;
  }> {
    return this.achievementsService.getReviewerApplicationStats(user, { cycleId, programId });
  }

  @Get('cycle/:cycleId/criteria-appraisal')
  @RequirePermission('PROGRAM_CYCLE_READ')
  getCriteriaAppraisal(
    @CurrentUser() user: AuthUser,
    @Param('cycleId') cycleId: string,
    @Query('applicationIds') applicationIds?: string,
    @Query('q') q?: string,
    @Query('reviewStatus') reviewStatus?: string,
    @Query('sortBy') sortBy?: string,
    @Query('order') order?: string,
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
    @Query('criterionCode') criterionCode?: string,
  ): Promise<any> {
    const ids = (applicationIds ?? '')
      .split(',')
      .map((id) => id.trim())
      .filter((id) => id.length > 0)
      .slice(0, 500);
    return this.achievementsService.getCriteriaAppraisalForReviewer(
      user,
      cycleId,
      ids.length > 0 ? ids : undefined,
      {
        criterionCode,
        cursor,
        limit: limit === undefined ? undefined : Number(limit),
        order,
        q,
        reviewStatus,
        sortBy,
      },
    );
  }

  @Get(':id')
  @RequirePermission('PROGRAM_CYCLE_READ')
  getById(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<any> {
    return this.achievementsService.getApplicationDetails(user, id);
  }

  /**
   * Revision hiện tại của hồ sơ đã nộp, cùng quyền với detail. Frontend poll
   * endpoint này để phát hiện bản nộp mới mà không tự thay detail đang duyệt.
   */
  @Get(':id/revision')
  @RequirePermission('PROGRAM_CYCLE_READ')
  getRevision(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<{ reviewRevision: number; submissionRevision: number; submittedAt: string | null }> {
    return this.achievementsService.getApplicationRevision(user, id);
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
    dto: ReviewAchievementDto,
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

  @Post('reconcile')
  @RequirePermission('PROGRAM_CYCLE_APPROVE')
  reconcileApplicationAttachedAchievements(
    @Body() dto?: { dryRun?: boolean; limit?: number },
  ): Promise<any> {
    return this.achievementsService.reconcileApplicationAttachedAchievements({
      dryRun: dto?.dryRun ?? true,
      limit: dto?.limit,
    });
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
