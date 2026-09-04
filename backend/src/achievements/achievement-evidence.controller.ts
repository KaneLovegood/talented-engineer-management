import { Controller, Delete, Get, Param, ParseUUIDPipe, Res, StreamableFile } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';

import type { AuthUser } from '../auth/auth.types';
import { ROLE_CODES } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { AchievementsService } from './achievements.service';

@ApiTags('Achievement Evidence')
@ApiBearerAuth('bearer-auth')
@Roles(...ROLE_CODES)
@Controller('achievement-evidence')
export class AchievementEvidenceController {
  constructor(private readonly achievementsService: AchievementsService) {}

  @Get(':fileId/download')
  async download(
    @CurrentUser() user: AuthUser,
    @Param('fileId', new ParseUUIDPipe({ version: '7' })) fileId: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const file = await this.achievementsService.getEvidenceDownload(user, fileId);
    response.setHeader('Content-Type', file.mimeType);
    response.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(file.originalName)}`,
    );
    return new StreamableFile(file.stream);
  }

  @Delete(':fileId')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('fileId', new ParseUUIDPipe({ version: '7' })) fileId: string,
  ): Promise<null> {
    return this.achievementsService.deleteEvidence(user, fileId);
  }
}
