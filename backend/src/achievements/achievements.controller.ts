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
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { diskStorage } from 'multer';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermission } from '../auth/decorators/permissions.decorator';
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

@ApiTags('Achievements')
@ApiBearerAuth('bearer-auth')
@Controller('achievements')
@Roles('STUDENT')
export class AchievementsController {
  constructor(private readonly achievementsService: AchievementsService) {}

  @Get()
  @RequirePermission('ACHIEVEMENT_READ')
  list(@CurrentUser() user: AuthUser): Promise<StudentAchievementResponse[]> {
    return this.achievementsService.listMine(user);
  }

  @Post()
  @RequirePermission('ACHIEVEMENT_CREATE')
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
  @RequirePermission('ACHIEVEMENT_READ')
  listTypes(@CurrentUser() user: AuthUser): Promise<AchievementTypeResponse[]> {
    return this.achievementsService.listTypes(user);
  }

  @Get('my')
  @RequirePermission('ACHIEVEMENT_READ')
  listMine(@CurrentUser() user: AuthUser): Promise<StudentAchievementResponse[]> {
    return this.achievementsService.listMine(user);
  }

  @Post('my')
  @RequirePermission('ACHIEVEMENT_CREATE')
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateAchievementDto,
  ): Promise<StudentAchievementResponse> {
    return this.achievementsService.create(user, dto);
  }

  @Put('my/:id')
  @RequirePermission('ACHIEVEMENT_UPDATE')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() dto: UpdateAchievementDto,
  ): Promise<StudentAchievementResponse> {
    return this.achievementsService.update(user, id, dto);
  }

  @Delete('my/:id')
  @RequirePermission('ACHIEVEMENT_DELETE')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
  ): Promise<null> {
    return this.achievementsService.remove(user, id);
  }

  @Post('my/:id/submit')
  @RequirePermission('ACHIEVEMENT_UPDATE')
  submit(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
  ): Promise<StudentAchievementResponse> {
    return this.achievementsService.submit(user, id);
  }

  @Post('upload-evidence')
  @RequirePermission('ACHIEVEMENT_CREATE')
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
