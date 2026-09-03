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
import { createReadStream } from 'node:fs';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AchievementAttachmentResponse } from './achievement.types';
import { AchievementsService, type UploadedFile as EvidenceUpload } from './achievements.service';

const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024;

@ApiTags('Attachments')
@ApiBearerAuth('bearer-auth')
@Controller('attachments')
@Roles(
  'STUDENT',
  'ACADEMIC_AFFAIRS_REPRESENTATIVE',
  'FACULTY_ADMINISTRATOR',
  'MAJOR_HEAD',
  'KSTN_PROGRAM_COORDINATOR',
)
export class AttachmentsController {
  constructor(private readonly achievements: AchievementsService) {}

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
    return this.achievements.storeAttachment(user, file);
  }

  @Get(':attachmentId/download')
  async download(
    @CurrentUser() user: AuthUser,
    @Param('attachmentId', new ParseUUIDPipe({ version: '7' })) attachmentId: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const file = await this.achievements.getOwnedAttachmentDownload(user, attachmentId);
    response.setHeader('Content-Type', file.mimeType);
    response.setHeader(
      'Content-Disposition',
      `inline; filename*=UTF-8''${encodeURIComponent(file.originalName)}`,
    );
    return new StreamableFile(createReadStream(file.path));
  }
}
