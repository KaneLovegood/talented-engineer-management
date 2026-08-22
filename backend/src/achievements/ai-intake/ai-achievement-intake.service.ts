import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type { AuthUser } from '../../auth/auth.types';
import type { StudentAchievementResponse } from '../achievement.types';
import type { CreateAchievementDto } from '../dto/create-achievement.dto';
import { buildAchievementCandidate, deriveAiBatchStatus } from './ai-achievement-intake.domain';
import type {
  AiIntakeBatchRecord,
  AiIntakeBatchResponse,
  AiIntakeJobRecord,
  AiIntakeJobResponse,
  AiIntakeStore,
  StoredAttachmentResponse,
  TemporaryEvidenceUpload,
} from './ai-achievement-intake.types';

export const AI_INTAKE_STORE = Symbol('AI_INTAKE_STORE');
export const ACHIEVEMENT_INTAKE_GATEWAY = Symbol('ACHIEVEMENT_INTAKE_GATEWAY');
export const EXTRACTION_DISPATCH_GATEWAY = Symbol('EXTRACTION_DISPATCH_GATEWAY');
const MAX_AI_JOBS_PER_STUDENT_PER_HOUR = 30;
const RETRYABLE_AI_JOB_STATUSES = new Set<string>([
  'FAILED',
  'CANCELLED',
  'NEEDS_REVIEW',
  'COMPLETED',
]);

export interface AchievementIntakeGateway {
  storeAttachment(user: AuthUser, file: TemporaryEvidenceUpload): Promise<StoredAttachmentResponse>;
  createSubmitted(
    user: AuthUser,
    dto: CreateAchievementDto,
    options: {
      attachmentId: string;
      sourceFlow: 'MANUAL' | 'AI_ASSISTED';
      aiJobId: string | null;
    },
  ): Promise<StudentAchievementResponse>;
  getMineById(user: AuthUser, id: string): Promise<StudentAchievementResponse>;
}

export interface ExtractionDispatchGateway {
  dispatch(jobIds: string[]): Promise<void>;
}

@Injectable()
export class AiAchievementIntakeService {
  constructor(
    @Inject(AI_INTAKE_STORE) private readonly store: AiIntakeStore,
    @Inject(ACHIEVEMENT_INTAKE_GATEWAY)
    private readonly achievements: AchievementIntakeGateway,
    @Inject(EXTRACTION_DISPATCH_GATEWAY)
    private readonly dispatcher: ExtractionDispatchGateway,
  ) {}

  async createBatch(
    user: AuthUser,
    files: TemporaryEvidenceUpload[] | undefined,
  ): Promise<AiIntakeBatchResponse> {
    if (!files?.length) {
      throw new BadRequestException({
        code: 'AI_BATCH_FILES_REQUIRED',
        message: 'Vui lòng chọn ít nhất một tệp minh chứng.',
      });
    }
    if (files.length > 10) {
      throw new BadRequestException({
        code: 'AI_BATCH_FILE_LIMIT_EXCEEDED',
        message: 'Mỗi lần chỉ được xử lý tối đa 10 tệp.',
      });
    }
    const recentJobCount = await this.store.countRecentJobs(
      user.id,
      new Date(Date.now() - 60 * 60 * 1_000),
    );
    if (recentJobCount + files.length > MAX_AI_JOBS_PER_STUDENT_PER_HOUR) {
      throw new HttpException(
        {
          code: 'AI_JOB_RATE_LIMIT_EXCEEDED',
          message: 'Bạn đã đạt giới hạn 30 tệp AI trong một giờ. Vui lòng thử lại sau.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const attachments = await Promise.all(
      files.map((file) => this.achievements.storeAttachment(user, file)),
    );
    if (new Set(attachments.map((attachment) => attachment.id)).size !== attachments.length) {
      throw new BadRequestException({
        code: 'AI_BATCH_DUPLICATE_FILE',
        message: 'Lô tải lên có tệp trùng nội dung. Vui lòng giữ lại một bản cho mỗi minh chứng.',
      });
    }
    const created = await this.store.createBatch(
      user.id,
      attachments.map((attachment) => attachment.id),
    );
    await this.dispatcher.dispatch(created.jobIds);
    return this.getBatch(user, created.batchId);
  }

  async getBatch(user: AuthUser, batchId: string): Promise<AiIntakeBatchResponse> {
    const batch = await this.store.findBatch(user.id, batchId);
    if (!batch) {
      throw new NotFoundException({
        code: 'AI_BATCH_NOT_FOUND',
        message: 'Không tìm thấy lô trích xuất.',
      });
    }
    return this.mapBatch(batch);
  }

  async listBatches(user: AuthUser): Promise<AiIntakeBatchResponse[]> {
    const batches = await this.store.listBatches(user.id, 20);
    return batches.map((batch) => this.mapBatch(batch));
  }

  async getJob(user: AuthUser, jobId: string): Promise<AiIntakeJobResponse> {
    const job = await this.requireJob(user.id, jobId);
    return this.mapJob(job);
  }

  async confirmJob(
    user: AuthUser,
    jobId: string,
    dto: CreateAchievementDto,
  ): Promise<StudentAchievementResponse> {
    const job = await this.requireJob(user.id, jobId);
    if (job.confirmedAchievementId) {
      return this.achievements.getMineById(user, job.confirmedAchievementId);
    }
    if (job.status !== 'COMPLETED' && job.status !== 'NEEDS_REVIEW') {
      throw new ConflictException({
        code: 'AI_JOB_NOT_CONFIRMABLE',
        message: 'Tệp chưa sẵn sàng để xác nhận.',
      });
    }

    const achievement = await this.achievements.createSubmitted(user, dto, {
      aiJobId: job.id,
      attachmentId: job.file.id,
      sourceFlow: 'AI_ASSISTED',
    });
    await this.store.markConfirmed(user.id, job.id, achievement.id);
    return achievement;
  }

  async confirmAll(
    user: AuthUser,
    batchId: string,
    items: Array<{ jobId: string; achievement: CreateAchievementDto }>,
  ): Promise<StudentAchievementResponse[]> {
    if (items.length === 0 || items.length > 10) {
      throw new BadRequestException({
        code: 'AI_CONFIRM_ALL_INVALID_SIZE',
        message: 'Danh sách xác nhận phải có từ 1 đến 10 mục.',
      });
    }
    const uniqueJobIds = new Set(items.map((item) => item.jobId));
    if (uniqueJobIds.size !== items.length) {
      throw new BadRequestException({
        code: 'AI_CONFIRM_ALL_DUPLICATE_JOB',
        message: 'Danh sách xác nhận chứa tác vụ trùng lặp.',
      });
    }
    const batch = await this.store.findBatch(user.id, batchId);
    if (!batch) {
      throw new NotFoundException({
        code: 'AI_BATCH_NOT_FOUND',
        message: 'Không tìm thấy lô trích xuất.',
      });
    }
    const batchJobIds = new Set(batch.jobs.map((job) => job.id));
    if (items.some((item) => !batchJobIds.has(item.jobId))) {
      throw new BadRequestException({
        code: 'AI_CONFIRM_ALL_JOB_OUTSIDE_BATCH',
        message: 'Danh sách xác nhận chứa tác vụ không thuộc lô này.',
      });
    }
    const jobById = new Map(batch.jobs.map((job) => [job.id, job]));
    if (items.some((item) => jobById.get(item.jobId)?.status !== 'COMPLETED')) {
      throw new ConflictException({
        code: 'AI_CONFIRM_ALL_REVIEW_REQUIRED',
        message: 'Chỉ có thể xác nhận hàng loạt các mục đã trích xuất hoàn tất.',
      });
    }
    return Promise.all(items.map((item) => this.confirmJob(user, item.jobId, item.achievement)));
  }

  async retryJob(user: AuthUser, jobId: string): Promise<AiIntakeJobResponse> {
    const job = await this.requireJob(user.id, jobId);
    if (!RETRYABLE_AI_JOB_STATUSES.has(job.status)) {
      throw new ConflictException({
        code: 'AI_JOB_NOT_RETRYABLE',
        message: 'Chỉ có thể thử lại tác vụ đã kết thúc và chưa được xác nhận.',
      });
    }
    if (!(await this.store.retry(user.id, jobId))) {
      throw new ConflictException({
        code: 'AI_JOB_RETRY_CONFLICT',
        message: 'Trạng thái tác vụ vừa thay đổi. Vui lòng tải lại dữ liệu.',
      });
    }
    await this.dispatcher.dispatch([jobId]);
    return this.getJob(user, jobId);
  }

  private async requireJob(ownerId: string, jobId: string): Promise<AiIntakeJobRecord> {
    const job = await this.store.findJob(ownerId, jobId);
    if (!job) {
      throw new NotFoundException({
        code: 'AI_JOB_NOT_FOUND',
        message: 'Không tìm thấy tác vụ trích xuất.',
      });
    }
    return job;
  }

  private mapBatch(batch: AiIntakeBatchRecord): AiIntakeBatchResponse {
    const items = batch.jobs.map((job) => this.mapJob(job));
    return {
      id: batch.id,
      status: deriveAiBatchStatus(batch.jobs),
      progress: {
        total: items.length,
        queued: items.filter((item) => ['QUEUED', 'RETRY_SCHEDULED'].includes(item.status)).length,
        processing: items.filter((item) => item.status === 'PROCESSING').length,
        ready: items.filter(
          (item) =>
            item.confirmedAchievementId === null &&
            (item.status === 'COMPLETED' || item.status === 'NEEDS_REVIEW'),
        ).length,
        failed: items.filter((item) => item.status === 'FAILED' || item.status === 'CANCELLED')
          .length,
        confirmed: items.filter((item) => item.confirmedAchievementId !== null).length,
      },
      items,
      createdAt: batch.createdAt.toISOString(),
      updatedAt: batch.updatedAt.toISOString(),
    };
  }

  private mapJob(job: AiIntakeJobRecord): AiIntakeJobResponse {
    return {
      ...job,
      candidate: buildAchievementCandidate({
        achievementTypeId: job.achievementTypeId ?? null,
        fields: job.result?.fields ?? [],
        selectedDefinitionId: job.selectedDefinitionId,
      }),
    };
  }
}
