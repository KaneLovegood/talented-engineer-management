import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { ADMIN_ROLE_CODES } from '../auth/admin-roles.constants';
import { type AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermission } from '../auth/decorators/permissions.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  CompleteActiveEditDto,
  ReopenPausedCyclesDto,
  UnlockActiveEditDto,
} from './dto/active-edit.dto';
import type {
  ActiveEditImpactResponse,
  CompleteActiveEditResponse,
  ReopenPausedCyclesResponse,
  UnlockActiveEditResponse,
} from './scoring.types';
import { ScoringActiveEditService } from './services/scoring-active-edit.service';

const UUID_V7_PIPE = new ParseUUIDPipe({ version: '7' });

@ApiTags('scoring')
@ApiBearerAuth()
@Controller('scoring')
@Roles(...ADMIN_ROLE_CODES)
export class ScoringActiveEditController {
  constructor(private readonly activeEditService: ScoringActiveEditService) {}

  @Get('versions/:versionId/active-edit-impact')
  @RequirePermission('CRITERIA_UPDATE')
  getActiveEditImpact(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
  ): Promise<ActiveEditImpactResponse> {
    return this.activeEditService.getActiveEditImpact(user, versionId);
  }

  @Post('versions/:versionId/unlock-active-edit')
  @RequirePermission('CRITERIA_UPDATE')
  unlockForActiveEdit(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
    @Body() dto: UnlockActiveEditDto,
  ): Promise<UnlockActiveEditResponse> {
    return this.activeEditService.unlockForActiveEdit(user, versionId, dto);
  }

  @Post('versions/:versionId/complete-active-edit')
  @RequirePermission('CRITERIA_UPDATE')
  completeActiveEdit(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
    @Body() dto: CompleteActiveEditDto,
  ): Promise<CompleteActiveEditResponse> {
    return this.activeEditService.completeActiveEdit(user, versionId, dto);
  }

  @Post('versions/:versionId/reopen-cycles')
  @RequirePermission('CRITERIA_UPDATE')
  reopenPausedCycles(
    @CurrentUser() user: AuthUser,
    @Param('versionId', UUID_V7_PIPE) versionId: string,
    @Body() dto: ReopenPausedCyclesDto,
  ): Promise<ReopenPausedCyclesResponse> {
    return this.activeEditService.reopenPausedCycles(user, versionId, dto);
  }
}
