import { createReadStream } from 'node:fs';

import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';

import { Public } from '../auth/decorators/public.decorator';
import {
  AcquireExtractionJobDto,
  CompleteExtractionJobDto,
  FailExtractionJobDto,
  LeaseDto,
} from './dto/extraction-job.dto';
import { ExtractionJobsService } from './extraction-jobs.service';
import { ExtractionWorkerGuard } from './guards/extraction-worker.guard';

@ApiTags('Extraction Worker')
@Public()
@UseGuards(ExtractionWorkerGuard)
@Controller('internal/extraction-worker')
export class ExtractionWorkerController {
  constructor(private readonly jobs: ExtractionJobsService) {}

  @Post('acquire')
  acquire(@Body() dto: AcquireExtractionJobDto): Promise<Record<string, unknown> | null> {
    return this.jobs.acquire(dto.workerId);
  }

  @Post(':jobId/acquire')
  acquireRequested(
    @Param('jobId', new ParseUUIDPipe({ version: '7' })) jobId: string,
    @Body() dto: AcquireExtractionJobDto,
  ): Promise<Record<string, unknown> | null> {
    return this.jobs.acquire(dto.workerId, jobId);
  }

  @Post(':jobId/heartbeat')
  @HttpCode(204)
  heartbeat(
    @Param('jobId', new ParseUUIDPipe({ version: '7' })) jobId: string,
    @Body() dto: LeaseDto,
  ): Promise<void> {
    return this.jobs.heartbeat(jobId, dto.workerId, dto.leaseToken);
  }

  @Post(':jobId/source')
  async source(
    @Param('jobId', new ParseUUIDPipe({ version: '7' })) jobId: string,
    @Body() dto: LeaseDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const file = await this.jobs.getLeasedSource(jobId, dto.workerId, dto.leaseToken);
    response.setHeader('Content-Type', file.mimeType);
    response.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(file.originalName)}`,
    );
    return new StreamableFile(createReadStream(file.path));
  }

  @Post(':jobId/complete')
  @HttpCode(204)
  complete(
    @Param('jobId', new ParseUUIDPipe({ version: '7' })) jobId: string,
    @Body() dto: CompleteExtractionJobDto,
  ): Promise<void> {
    return this.jobs.complete(jobId, dto);
  }

  @Post(':jobId/fail')
  @HttpCode(204)
  fail(
    @Param('jobId', new ParseUUIDPipe({ version: '7' })) jobId: string,
    @Body() dto: FailExtractionJobDto,
  ): Promise<void> {
    return this.jobs.fail(jobId, dto);
  }
}
