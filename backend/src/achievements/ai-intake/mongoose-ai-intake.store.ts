import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Connection, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import {
  type ClassificationDecisionDocument,
  ClassificationDecisionEntity,
} from '../../extraction/schemas/classification-decision.schema';
import {
  type ExtractionJobDocument,
  ExtractionJobEntity,
} from '../../extraction/schemas/extraction-job.schema';
import {
  type ExtractionResultDocument,
  ExtractionResultEntity,
} from '../../extraction/schemas/extraction-result.schema';
import {
  type AchievementIntakeBatchDocument,
  AchievementIntakeBatchEntity,
} from '../schemas/achievement-intake-batch.schema';
import {
  type AchievementTypeDocument,
  AchievementTypeEntity,
} from '../schemas/achievement-type.schema';
import { type FileDocument, FileEntity } from '../schemas/file.schema';
import type {
  AiIntakeBatchRecord,
  AiIntakeJobRecord,
  AiIntakeStore,
} from './ai-achievement-intake.types';

@Injectable()
export class MongooseAiIntakeStore implements AiIntakeStore {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(AchievementIntakeBatchEntity.name)
    private readonly batches: Model<AchievementIntakeBatchDocument>,
    @InjectModel(ExtractionJobEntity.name)
    private readonly jobs: Model<ExtractionJobDocument>,
    @InjectModel(ExtractionResultEntity.name)
    private readonly results: Model<ExtractionResultDocument>,
    @InjectModel(ClassificationDecisionEntity.name)
    private readonly classifications: Model<ClassificationDecisionDocument>,
    @InjectModel(FileEntity.name)
    private readonly files: Model<FileDocument>,
    @InjectModel(AchievementTypeEntity.name)
    private readonly achievementTypes: Model<AchievementTypeDocument>,
  ) {}

  async createBatch(
    ownerId: string,
    fileIds: string[],
  ): Promise<{ batchId: string; jobIds: string[] }> {
    const batchId = uuidv7();
    const jobIds = fileIds.map(() => uuidv7());
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.batches.create([{ _id: batchId, ownerId, totalItems: fileIds.length }], {
          session,
        });
        await this.jobs.create(
          fileIds.map((fileId, index) => ({
            _id: jobIds[index],
            batchId,
            fileId,
            idempotencyKey: `ai-batch:${batchId}:${fileId}`,
            nextAttemptAt: new Date(),
            ownerId,
            status: 'QUEUED',
          })),
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    return { batchId, jobIds };
  }

  async countRecentJobs(ownerId: string, since: Date): Promise<number> {
    return this.jobs.countDocuments({
      batchId: { $ne: null },
      createdAt: { $gte: since },
      ownerId,
    });
  }

  async findBatch(ownerId: string, batchId: string): Promise<AiIntakeBatchRecord | null> {
    const batch = await this.batches.findOne({ _id: batchId, ownerId }).lean().exec();
    if (!batch) {
      return null;
    }
    const jobs = await this.jobs.find({ batchId, ownerId }).sort({ createdAt: 1 }).lean().exec();
    return {
      createdAt: batch.createdAt,
      id: batch._id,
      jobs: await this.hydrateJobs(jobs),
      ownerId: batch.ownerId,
      updatedAt: batch.updatedAt,
    };
  }

  async listBatches(ownerId: string, limit: number): Promise<AiIntakeBatchRecord[]> {
    const batches = await this.batches
      .find({ ownerId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean()
      .exec();
    if (batches.length === 0) {
      return [];
    }
    const batchIds = batches.map((batch) => batch._id);
    const jobDocuments = await this.jobs
      .find({ batchId: { $in: batchIds }, ownerId })
      .sort({ createdAt: 1 })
      .lean()
      .exec();
    const hydratedJobs = await this.hydrateJobs(jobDocuments);
    const jobsByBatch = new Map<string, AiIntakeJobRecord[]>();
    for (const job of hydratedJobs) {
      const current = jobsByBatch.get(job.batchId) ?? [];
      current.push(job);
      jobsByBatch.set(job.batchId, current);
    }
    return batches.map((batch) => ({
      createdAt: batch.createdAt,
      id: batch._id,
      jobs: jobsByBatch.get(batch._id) ?? [],
      ownerId: batch.ownerId,
      updatedAt: batch.updatedAt,
    }));
  }

  async findJob(ownerId: string, jobId: string): Promise<AiIntakeJobRecord | null> {
    const job = await this.jobs
      .findOne({ _id: jobId, batchId: { $ne: null }, ownerId })
      .lean()
      .exec();
    if (!job) {
      return null;
    }
    return (await this.hydrateJobs([job]))[0] ?? null;
  }

  async markConfirmed(ownerId: string, jobId: string, achievementId: string): Promise<void> {
    const updated = await this.jobs
      .findOneAndUpdate(
        {
          _id: jobId,
          batchId: { $ne: null },
          confirmedAchievementId: null,
          ownerId,
        },
        {
          $set: { confirmedAchievementId: achievementId },
          $unset: { expiresAt: '' },
        },
        { returnDocument: 'after' },
      )
      .lean()
      .exec();
    if (!updated) {
      const current = await this.jobs.findOne({ _id: jobId, ownerId }).lean().exec();
      if (current?.confirmedAchievementId !== achievementId) {
        throw new ConflictException({
          code: 'AI_JOB_CONFIRMATION_CONFLICT',
          message: 'Tác vụ đã được xác nhận bằng một thành tích khác.',
        });
      }
      return;
    }
    await this.batches.updateOne(
      { _id: updated.batchId, ownerId },
      { $set: { updatedAt: new Date() } },
    );
  }

  async retry(ownerId: string, jobId: string): Promise<boolean> {
    const updated = await this.jobs
      .findOneAndUpdate(
        {
          _id: jobId,
          batchId: { $ne: null },
          confirmedAchievementId: null,
          ownerId,
          status: { $in: ['FAILED', 'CANCELLED', 'NEEDS_REVIEW', 'COMPLETED'] },
        },
        {
          $set: {
            attemptCount: 0,
            cancelRequestedAt: null,
            completedAt: null,
            error: null,
            expiresAt: null,
            failedAt: null,
            nextAttemptAt: new Date(),
            status: 'QUEUED',
          },
          $unset: { heartbeatAt: '', leasedUntil: '', leaseToken: '', workerId: '' },
        },
        { returnDocument: 'after' },
      )
      .lean()
      .exec();
    if (!updated) {
      return false;
    }
    await this.batches.updateOne(
      { _id: updated.batchId, ownerId },
      { $set: { updatedAt: new Date() } },
    );
    return true;
  }

  private async hydrateJobs(jobs: Array<Record<string, any>>): Promise<AiIntakeJobRecord[]> {
    if (jobs.length === 0) {
      return [];
    }
    const jobIds = jobs.map((job) => job._id);
    const fileIds = jobs.map((job) => job.fileId);
    const [files, results, decisions] = await Promise.all([
      this.files
        .find({ _id: { $in: fileIds }, deletedAt: null })
        .lean()
        .exec(),
      this.results
        .find({ jobId: { $in: jobIds } })
        .lean()
        .exec(),
      this.classifications
        .find({ jobId: { $in: jobIds } })
        .sort({ createdAt: 1 })
        .lean()
        .exec(),
    ]);
    const selectedTypeIds = [
      ...new Set(
        decisions.flatMap((decision) =>
          decision.selectedAchievementTypeId ? [decision.selectedAchievementTypeId] : [],
        ),
      ),
    ];
    const types = selectedTypeIds.length
      ? await this.achievementTypes
          .find({ _id: { $in: selectedTypeIds } })
          .lean()
          .exec()
      : [];
    const fileById = new Map(files.map((file) => [file._id, file]));
    const resultByJobId = new Map(results.map((result) => [result.jobId, result]));
    const decisionByJobId = new Map(decisions.map((decision) => [decision.jobId, decision]));
    const availableTypeIds = new Set(types.map((type) => type._id));

    return jobs.map((job) => {
      const file = fileById.get(job.fileId);
      if (!file) {
        throw new NotFoundException({
          code: 'AI_JOB_FILE_NOT_FOUND',
          message: 'Tệp nguồn của tác vụ không còn tồn tại.',
        });
      }
      const result = resultByJobId.get(job._id);
      const decision = decisionByJobId.get(job._id);
      const selectedDefinitionId = decision?.selectedDefinitionId ?? null;
      const selectedAchievementTypeId = decision?.selectedAchievementTypeId ?? null;
      return {
        achievementTypeId:
          selectedAchievementTypeId && availableTypeIds.has(selectedAchievementTypeId)
            ? selectedAchievementTypeId
            : null,
        attemptCount: job.attemptCount,
        batchId: job.batchId,
        confirmedAchievementId: job.confirmedAchievementId ?? null,
        error: job.error ?? null,
        file: {
          id: file._id,
          mimeType: file.mimeType,
          originalName: file.originalName,
          sizeBytes: file.sizeBytes,
        },
        id: job._id,
        result: result
          ? {
              fields: result.fields,
              overallConfidence: result.overallConfidence ?? null,
              ocrOutput: result.ocrOutput ?? { pages: [], truncated: false },
              pipelineVersion: result.pipelineVersion,
              warnings: result.warnings,
            }
          : null,
        selectedDefinitionId,
        status: job.status,
      };
    });
  }
}
