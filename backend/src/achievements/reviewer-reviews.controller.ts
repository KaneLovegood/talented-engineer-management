import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { AchievementsService } from './achievements.service';
import { BatchReviewDto, FinalizeReviewDto } from './dto/review-achievement.dto';
import { ReviewerApplicationsQueryDto } from './dto/reviewer-applications-query.dto';

@Controller('reviewer/applications')
export class ReviewerReviewsController {
  constructor(private readonly achievementsService: AchievementsService) {}

  @Get()
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR')
  list(
    @CurrentUser() user: AuthUser,
    @Query() query: ReviewerApplicationsQueryDto,
  ) {
    return this.achievementsService.listReviewerApplications(user, query);
  }

  @Get(':id')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR')
  detail(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
  ) {
    return this.achievementsService.getReviewerApplication(user, id);
  }

  @Post(':id/achievements/batch-review')
  @Roles('MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR')
  batchReview(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() dto: BatchReviewDto,
  ) {
    return this.achievementsService.batchReview(user, id, dto);
  }

  @Post(':id/finalize')
  @Roles('MAJOR_HEAD')
  finalize(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() dto: FinalizeReviewDto,
  ) {
    return this.achievementsService.finalizeReview(user, id, dto);
  }
}
