import { tmpdir } from 'node:os';
import { extname } from 'node:path';

import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { diskStorage } from 'multer';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../../auth/auth.types';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import type { StudentAchievementResponse } from '../achievement.types';
import { ConfirmAiBatchDto, ConfirmAiJobDto } from './ai-achievement-intake.dto';
import { AiAchievementIntakeService } from './ai-achievement-intake.service';
import type {
  AiIntakeBatchResponse,
  AiIntakeJobResponse,
  TemporaryEvidenceUpload,
} from './ai-achievement-intake.types';

const MAX_BATCH_FILES = 10;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

@ApiTags('AI Achievement Intake')
@ApiBearerAuth('bearer-auth')
@Controller('achievements')
@Roles('STUDENT')
export class AiAchievementIntakeController {
  constructor(private readonly intake: AiAchievementIntakeService) {}

  @Post('ai-batches')
  @UseInterceptors(
    FilesInterceptor('files', MAX_BATCH_FILES, {
      storage: diskStorage({
        destination: tmpdir(),
        filename: (_request, file, callback) =>
          callback(null, `${uuidv7()}${extname(file.originalname).toLowerCase()}`),
      }),
      limits: { fileSize: MAX_FILE_SIZE_BYTES, files: MAX_BATCH_FILES },
    }),
  )
  createBatch(
    @CurrentUser() user: AuthUser,
    @UploadedFiles() files: TemporaryEvidenceUpload[] | undefined,
  ): Promise<AiIntakeBatchResponse> {
    return this.intake.createBatch(user, files);
  }

  @Get('ai-batches')
  listBatches(@CurrentUser() user: AuthUser): Promise<AiIntakeBatchResponse[]> {
    return this.intake.listBatches(user);
  }

  @Get('ai-batches/:batchId')
  getBatch(
    @CurrentUser() user: AuthUser,
    @Param('batchId', new ParseUUIDPipe({ version: '7' })) batchId: string,
  ): Promise<AiIntakeBatchResponse> {
    return this.intake.getBatch(user, batchId);
  }

  @Get('ai-jobs/:jobId')
  getJob(
    @CurrentUser() user: AuthUser,
    @Param('jobId', new ParseUUIDPipe({ version: '7' })) jobId: string,
  ): Promise<AiIntakeJobResponse> {
    return this.intake.getJob(user, jobId);
  }

  @Post('ai-jobs/:jobId/confirm')
  confirmJob(
    @CurrentUser() user: AuthUser,
    @Param('jobId', new ParseUUIDPipe({ version: '7' })) jobId: string,
    @Body() dto: ConfirmAiJobDto,
  ): Promise<StudentAchievementResponse> {
    return this.intake.confirmJob(user, jobId, dto);
  }

  @Post('ai-jobs/:jobId/retry')
  retryJob(
    @CurrentUser() user: AuthUser,
    @Param('jobId', new ParseUUIDPipe({ version: '7' })) jobId: string,
  ): Promise<AiIntakeJobResponse> {
    return this.intake.retryJob(user, jobId);
  }

  @Post('ai-batches/:batchId/confirm-all')
  confirmAll(
    @CurrentUser() user: AuthUser,
    @Param('batchId', new ParseUUIDPipe({ version: '7' })) batchId: string,
    @Body() dto: ConfirmAiBatchDto,
  ): Promise<StudentAchievementResponse[]> {
    return this.intake.confirmAll(user, batchId, dto.items);
  }
}
