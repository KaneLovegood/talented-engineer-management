import { tmpdir } from 'node:os';
import { extname } from 'node:path';

import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type {
  AchievementEvidenceResponse,
  AchievementTypeResponse,
  StudentAchievementResponse,
} from './achievement.types';
import { AchievementsService } from './achievements.service';
import { CreateAchievementDto } from './dto/create-achievement.dto';
import { CreateSubmittedAchievementDto } from './dto/create-submitted-achievement.dto';
import { UpdateAchievementDto } from './dto/update-achievement.dto';
import { UploadEvidenceDto } from './dto/upload-evidence.dto';

const MAX_EVIDENCE_SIZE_BYTES = 10 * 1024 * 1024;
interface EvidenceUpload {
  path: string;
  originalname: string;
  size: number;
}

@Controller('achievements')
@Roles('STUDENT')
export class AchievementsController {
  constructor(private readonly achievementsService: AchievementsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<StudentAchievementResponse[]> {
    return this.achievementsService.listMine(user);
  }

  @Post()
  submitDirect(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateSubmittedAchievementDto,
  ): Promise<StudentAchievementResponse> {
    const { attachmentId, ...achievement } = dto;
    return this.achievementsService.createSubmitted(user, achievement, {
      aiJobId: null,
      attachmentId,
      sourceFlow: 'MANUAL',
    });
  }

  @Get('types')
  listTypes(@CurrentUser() user: AuthUser): Promise<AchievementTypeResponse[]> {
    return this.achievementsService.listTypes(user);
  }

  @Get('my')
  listMine(@CurrentUser() user: AuthUser): Promise<StudentAchievementResponse[]> {
    return this.achievementsService.listMine(user);
  }

  @Post('my')
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateAchievementDto,
  ): Promise<StudentAchievementResponse> {
    return this.achievementsService.create(user, dto);
  }

  @Put('my/:id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() dto: UpdateAchievementDto,
  ): Promise<StudentAchievementResponse> {
    return this.achievementsService.update(user, id, dto);
  }

  @Delete('my/:id')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
  ): Promise<null> {
    return this.achievementsService.remove(user, id);
  }

  @Post('my/:id/submit')
  submit(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
  ): Promise<StudentAchievementResponse> {
    return this.achievementsService.submit(user, id);
  }

  @Post('upload-evidence')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: tmpdir(),
        filename: (_request, file, callback) => {
          callback(null, `${uuidv7()}${extname(file.originalname).toLowerCase()}`);
        },
      }),
      limits: { fileSize: MAX_EVIDENCE_SIZE_BYTES, files: 1 },
    }),
  )
  uploadEvidence(
    @CurrentUser() user: AuthUser,
    @Body() dto: UploadEvidenceDto,
    @UploadedFile() file: EvidenceUpload | undefined,
  ): Promise<AchievementEvidenceResponse> {
    return this.achievementsService.uploadEvidence(user, dto.achievementId, dto.documentType, file);
  }

  @Get(':id')
  getOne(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
  ): Promise<StudentAchievementResponse> {
    return this.achievementsService.getMineById(user, id);
  }
}
