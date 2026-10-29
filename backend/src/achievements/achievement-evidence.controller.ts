import {
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Res,
  StreamableFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';

import { type AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AchievementEvidenceService } from './services/achievement-evidence.service';

@ApiTags('Achievement Evidence')
@ApiBearerAuth('bearer-auth')
@Controller('achievement-evidence')
export class AchievementEvidenceController {
  constructor(private readonly evidence: AchievementEvidenceService) {}

  @Get(':fileId/download')
  async download(
    @CurrentUser() user: AuthUser,
    @Param('fileId', new ParseUUIDPipe({ version: '7' })) fileId: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const file = await this.evidence.getEvidenceDownload(user, fileId);
    response.setHeader('Content-Type', file.mimeType);
    response.setHeader(
      'Content-Disposition',
      `inline; filename*=UTF-8''${encodeURIComponent(file.originalName)}`,
    );
    return new StreamableFile(file.stream);
  }

  @Delete(':fileId')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('fileId', new ParseUUIDPipe({ version: '7' })) fileId: string,
    @Query('achievementId', new ParseUUIDPipe({ version: '7', optional: true }))
    achievementId?: string,
  ): Promise<null> {
    return this.evidence.deleteEvidence(user, fileId, achievementId);
  }
}
