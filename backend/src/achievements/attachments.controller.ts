import { tmpdir } from 'node:os';
import { extname } from 'node:path';

import {
  BadRequestException,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { diskStorage } from 'multer';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type {
  AchievementAttachmentResponse,
  UploadedFile as EvidenceUpload,
} from './achievement.types';
import { AchievementEvidenceService } from './services/achievement-evidence.service';
import { AchievementFileStorageService } from './services/achievement-file-storage.service';

const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024;

@ApiTags('Attachments')
@ApiBearerAuth('bearer-auth')
@Controller('attachments')
export class AttachmentsController {
  constructor(
    private readonly fileStorage: AchievementFileStorageService,
    private readonly evidence: AchievementEvidenceService,
  ) {}

  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: tmpdir(),
        filename: (_request, file, callback) =>
          callback(null, `${uuidv7()}${extname(file.originalname).toLowerCase()}`),
      }),
      limits: { fileSize: MAX_ATTACHMENT_SIZE_BYTES, files: 1 },
    }),
  )
  upload(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: EvidenceUpload | undefined,
  ): Promise<AchievementAttachmentResponse> {
    if (!file) {
      throw new BadRequestException({
        code: 'ATTACHMENT_REQUIRED',
        message: 'Vui lòng chọn tệp minh chứng.',
      });
    }
    return this.fileStorage.storeAttachment(user, file);
  }

  @Get(':attachmentId/download')
  async download(
    @CurrentUser() user: AuthUser,
    @Param('attachmentId', new ParseUUIDPipe({ version: '7' })) attachmentId: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const file = await this.evidence.getOwnedAttachmentDownload(user, attachmentId);
    response.setHeader('Content-Type', file.mimeType);
    response.setHeader(
      'Content-Disposition',
      `inline; filename*=UTF-8''${encodeURIComponent(file.originalName)}`,
    );
    return new StreamableFile(file.stream);
  }
}
