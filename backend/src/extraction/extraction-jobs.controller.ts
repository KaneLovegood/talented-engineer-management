import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import {
  ConfirmExtractionFieldDto,
  EnqueueExtractionDto,
  SubmitVerificationRevisionDto,
} from './dto/extraction-job.dto';
import { ExtractionJobsService } from './extraction-jobs.service';

@ApiTags('Extraction Jobs')
@ApiBearerAuth('bearer-auth')
@Controller('extraction-jobs')
@UseGuards(RolesGuard)
@Roles('STUDENT')
export class ExtractionJobsController {
  constructor(private readonly jobs: ExtractionJobsService) {}

  @Post()
  enqueue(
    @CurrentUser() user: AuthUser,
    @Body() dto: EnqueueExtractionDto,
  ): Promise<Record<string, unknown>> {
    return this.jobs.enqueue(user, dto);
  }

  @Get(':jobId')
  get(
    @CurrentUser() user: AuthUser,
    @Param('jobId', new ParseUUIDPipe({ version: '7' })) jobId: string,
  ): Promise<Record<string, unknown>> {
    return this.jobs.getOwned(user, jobId);
  }

  @Post(':jobId/cancel')
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('jobId', new ParseUUIDPipe({ version: '7' })) jobId: string,
  ): Promise<Record<string, unknown>> {
    return this.jobs.cancel(user, jobId);
  }

  @Post(':jobId/revision')
  submitRevision(
    @CurrentUser() user: AuthUser,
    @Param('jobId', new ParseUUIDPipe({ version: '7' })) jobId: string,
    @Body() dto: SubmitVerificationRevisionDto,
  ): Promise<Record<string, unknown>> {
    return this.jobs.submitRevision(user, jobId, dto);
  }

  @Post(':jobId/fields/:fieldKey/confirm')
  confirm(
    @CurrentUser() user: AuthUser,
    @Param('jobId', new ParseUUIDPipe({ version: '7' })) jobId: string,
    @Param('fieldKey') fieldKey: string,
    @Body() dto: ConfirmExtractionFieldDto,
  ): Promise<void> {
    return this.jobs.confirmField(user, jobId, fieldKey, dto);
  }
}
