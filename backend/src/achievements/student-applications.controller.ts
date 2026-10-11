import {
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { ActiveCycleResponse, StudentApplicationResponse } from './achievement.types';
import { AchievementsService } from './achievements.service';
import { SaveApplicationDraftDto } from './dto/save-application-draft.dto';
import { SubmitApplicationDto } from './dto/submit-application.dto';

@ApiTags('Student Applications')
@ApiBearerAuth('bearer-auth')
@Controller('student')
@Roles('STUDENT')
export class StudentApplicationsController {
  constructor(private readonly achievementsService: AchievementsService) {}

  @Get('admission-cycles')
  admissionCycles(@CurrentUser() user: AuthUser): Promise<ActiveCycleResponse[]> {
    return this.achievementsService.getAdmissionCycles(user);
  }

  @Get('admission-cycles/:cycleId')
  admissionCycle(
    @CurrentUser() user: AuthUser,
    @Param('cycleId', new ParseUUIDPipe({ version: '7' })) cycleId: string,
  ): Promise<ActiveCycleResponse> {
    return this.achievementsService.getAdmissionCycle(user, cycleId);
  }

  @Get('admission-cycles/:cycleId/application-form/prefill')
  applicationFormPrefill(
    @CurrentUser() user: AuthUser,
    @Param('cycleId', new ParseUUIDPipe({ version: '7' })) cycleId: string,
  ) {
    return this.achievementsService.getApplicationFormPrefill(user, cycleId);
  }

  @Get('applications')
  applications(@CurrentUser() user: AuthUser): Promise<StudentApplicationResponse[]> {
    return this.achievementsService.getMyApplications(user);
  }

  // Declared before the dynamic ':cycleId' route so the literal segment wins.
  @Get('applications/by-id/:applicationId')
  applicationById(
    @CurrentUser() user: AuthUser,
    @Param('applicationId', new ParseUUIDPipe({ version: '7' })) applicationId: string,
  ): Promise<StudentApplicationResponse> {
    return this.achievementsService.getMyApplicationById(user, applicationId);
  }

  @Get('applications/:cycleId')
  application(
    @CurrentUser() user: AuthUser,
    @Param('cycleId', new ParseUUIDPipe({ version: '7' })) cycleId: string,
  ): Promise<StudentApplicationResponse> {
    return this.achievementsService.getMyApplication(user, cycleId);
  }

  @Put('applications/:cycleId/draft')
  @Patch('applications/:cycleId/draft')
  saveDraft(
    @CurrentUser() user: AuthUser,
    @Param('cycleId', new ParseUUIDPipe({ version: '7' })) cycleId: string,
    @Body() dto: SaveApplicationDraftDto,
  ): Promise<StudentApplicationResponse> {
    return this.achievementsService.saveApplicationDraft(user, cycleId, dto);
  }

  @Post('applications/:cycleId/submit')
  submit(
    @CurrentUser() user: AuthUser,
    @Param('cycleId', new ParseUUIDPipe({ version: '7' })) cycleId: string,
    @Body() dto?: SubmitApplicationDto,
  ): Promise<StudentApplicationResponse> {
    return this.achievementsService.submitApplication(user, cycleId, dto ?? {});
  }

  @Post('applications/:cycleId/reapply')
  reapply(
    @CurrentUser() user: AuthUser,
    @Param('cycleId', new ParseUUIDPipe({ version: '7' })) cycleId: string,
  ): Promise<StudentApplicationResponse> {
    void user;
    void cycleId;
    throw new ConflictException({
      code: 'APPLICATION_REAPPLY_DISABLED',
      message: 'Vui lòng sửa hồ sơ hiện tại và chọn Nộp lại.',
    });
  }

  @Delete('applications/:cycleId')
  withdraw(
    @CurrentUser() user: AuthUser,
    @Param('cycleId', new ParseUUIDPipe({ version: '7' })) cycleId: string,
  ): Promise<null> {
    return this.achievementsService.withdrawApplication(user, cycleId);
  }
}
