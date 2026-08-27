import { createHash, randomInt, randomUUID } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { join } from 'node:path';

import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Interval } from '@nestjs/schedule';
import type { Connection, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import {
  type AchievementFileDocument,
  AchievementFileEntity,
} from '../achievements/schemas/achievement-file.schema';
import {
  type AchievementTypeDocument,
  AchievementTypeEntity,
} from '../achievements/schemas/achievement-type.schema';
import { type FileDocument, FileEntity } from '../achievements/schemas/file.schema';
import {
  type StudentAchievementDocument,
  StudentAchievementEntity,
} from '../achievements/schemas/student-achievement.schema';
import type { AuthUser } from '../auth/auth.types';
import type {
  CompleteExtractionJobDto,
  ConfirmExtractionFieldDto,
  EnqueueExtractionDto,
  FailExtractionJobDto,
  SubmitVerificationRevisionDto,
} from './dto/extraction-job.dto';
import {
  PinnedSelectionError,
  resolveExtractionTerminalStatus,
  resolvePinnedSelection,
} from './extraction-completion-policy';
import { buildWorkerExtractionInput } from './extraction-input';
import { type ExtractionError, type ExtractionJobStatus, LeaseLostError } from './extraction.types';
import {
  type ClassificationDecisionDocument,
  ClassificationDecisionEntity,
} from './schemas/classification-decision.schema';
import {
  type DefinitionCatalogSnapshotDocument,
  DefinitionCatalogSnapshotEntity,
} from './schemas/definition-catalog-snapshot.schema';
import {
  type DocumentDefinitionDocument,
  DocumentDefinitionEntity,
} from './schemas/document-definition.schema';
import {
  type ExecutionManifestDocument,
  ExecutionManifestEntity,
} from './schemas/execution-manifest.schema';
import {
  type ExtractionConfirmationDocument,
  ExtractionConfirmationEntity,
} from './schemas/extraction-confirmation.schema';
import { type ExtractionJobDocument, ExtractionJobEntity } from './schemas/extraction-job.schema';
import {
  type ExtractionResultDocument,
  ExtractionResultEntity,
} from './schemas/extraction-result.schema';
import {
  type VerificationRevisionDocument,
  VerificationRevisionEntity,
} from './schemas/verification-revision.schema';

const ACTIVE_IDEMPOTENCY_STATUSES: readonly ExtractionJobStatus[] = [
  'QUEUED',
  'PROCESSING',
  'RETRY_SCHEDULED',
  'COMPLETED',
  'NEEDS_REVIEW',
];

@Injectable()
export class ExtractionJobsService {
  private recoveryRunning = false;
  private readonly maxAttempts: number;
  private readonly leaseDurationMs: number;
  private readonly heartbeatExtensionMs: number;
  private readonly retentionMs: number;
  private readonly uploadDirectory: string;

  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(ExtractionJobEntity.name) private readonly jobs: Model<ExtractionJobDocument>,
    @InjectModel(ExtractionResultEntity.name)
    private readonly results: Model<ExtractionResultDocument>,
    @InjectModel(ExtractionConfirmationEntity.name)
    private readonly confirmations: Model<ExtractionConfirmationDocument>,
    @InjectModel(DocumentDefinitionEntity.name)
    private readonly definitions: Model<DocumentDefinitionDocument>,
    @InjectModel(DefinitionCatalogSnapshotEntity.name)
    private readonly catalogs: Model<DefinitionCatalogSnapshotDocument>,
    @InjectModel(ExecutionManifestEntity.name)
    private readonly manifests: Model<ExecutionManifestDocument>,
    @InjectModel(ClassificationDecisionEntity.name)
    private readonly classificationDecisions: Model<ClassificationDecisionDocument>,
    @InjectModel(VerificationRevisionEntity.name)
    private readonly verificationRevisions: Model<VerificationRevisionDocument>,
    @InjectModel(AchievementFileEntity.name)
    private readonly achievementFiles: Model<AchievementFileDocument>,
    @InjectModel(AchievementTypeEntity.name)
    private readonly achievementTypes: Model<AchievementTypeDocument>,
    @InjectModel(StudentAchievementEntity.name)
    private readonly achievements: Model<StudentAchievementDocument>,
    @InjectModel(FileEntity.name) private readonly files: Model<FileDocument>,
    config: ConfigService,
  ) {
    this.maxAttempts = config.get<number>('EXTRACTION_MAX_ATTEMPTS') ?? 5;
    this.leaseDurationMs = (config.get<number>('EXTRACTION_LEASE_SECONDS') ?? 300) * 1_000;
    this.heartbeatExtensionMs =
      (config.get<number>('EXTRACTION_HEARTBEAT_EXTENSION_SECONDS') ?? 180) * 1_000;
    this.retentionMs = (config.get<number>('EXTRACTION_JOB_RETENTION_DAYS') ?? 30) * 86_400_000;
    this.uploadDirectory =
      config.get<string>('ACHIEVEMENT_UPLOAD_DIR') ??
      join(process.cwd(), 'uploads', 'achievements');
  }

  async enqueue(user: AuthUser, dto: EnqueueExtractionDto): Promise<Record<string, unknown>> {
    const link = await this.achievementFiles
      .findOne({ fileId: dto.fileId, deletedAt: null })
      .lean()
      .exec();
    if (!link) {
      throw new NotFoundException('Không tìm thấy tệp minh chứng.');
    }
    const achievement = await this.achievements
      .findOne({ _id: link.achievementId, studentId: user.id })
      .lean()
      .exec();
    if (!achievement) {
      throw new ForbiddenException('Bạn không sở hữu tệp minh chứng này.');
    }

    const existing = await this.jobs
      .findOne({
        ownerId: user.id,
        idempotencyKey: dto.idempotencyKey.trim(),
        status: { $in: ACTIVE_IDEMPOTENCY_STATUSES },
      })
      .lean()
      .exec();
    if (existing) {
      return this.publicJob(existing);
    }
    try {
      const job = await this.jobs.create({
        _id: uuidv7(),
        ownerId: user.id,
        fileId: dto.fileId,
        idempotencyKey: dto.idempotencyKey.trim(),
        priority: dto.priority ?? 0,
        status: 'QUEUED',
        nextAttemptAt: new Date(),
      });
      return this.publicJob(job.toObject());
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) {
        throw error;
      }
      const duplicate = await this.jobs
        .findOne({
          ownerId: user.id,
          idempotencyKey: dto.idempotencyKey.trim(),
          status: { $in: ACTIVE_IDEMPOTENCY_STATUSES },
        })
        .lean()
        .exec();
      if (!duplicate) {
        throw error;
      }
      return this.publicJob(duplicate);
    }
  }

  async getOwned(user: AuthUser, jobId: string): Promise<Record<string, unknown>> {
    const job = await this.jobs.findOne({ _id: jobId, ownerId: user.id }).lean().exec();
    if (!job) {
      throw new NotFoundException('Không tìm thấy tác vụ trích xuất.');
    }
    const [result, confirmations] = await Promise.all([
      this.results.findOne({ jobId }).lean().exec(),
      this.confirmations.find({ jobId }).lean().exec(),
    ]);
    return { ...this.publicJob(job), result, confirmations };
  }

  async cancel(user: AuthUser, jobId: string): Promise<Record<string, unknown>> {
    const now = new Date();
    let job = await this.jobs
      .findOneAndUpdate(
        { _id: jobId, ownerId: user.id, status: { $in: ['QUEUED', 'RETRY_SCHEDULED'] } },
        { $set: { status: 'CANCELLED', cancelRequestedAt: now, expiresAt: this.expiry(now) } },
        { returnDocument: 'after' },
      )
      .lean()
      .exec();
    if (!job) {
      job = await this.jobs
        .findOneAndUpdate(
          { _id: jobId, ownerId: user.id, status: 'PROCESSING' },
          { $set: { cancelRequestedAt: now } },
          { returnDocument: 'after' },
        )
        .lean()
        .exec();
    }
    if (!job) {
      throw new ConflictException('Tác vụ không tồn tại hoặc đã kết thúc.');
    }
    return this.publicJob(job);
  }

  async acquire(
    workerId: string,
    requestedJobId?: string,
  ): Promise<Record<string, unknown> | null> {
    const now = new Date();
    const selector: Record<string, unknown> = {
      status: { $in: ['QUEUED', 'RETRY_SCHEDULED'] },
      nextAttemptAt: { $lte: now },
      attemptCount: { $lt: this.maxAttempts },
      cancelRequestedAt: null,
    };
    if (requestedJobId) {
      selector._id = requestedJobId;
    }
    const job = await this.jobs
      .findOneAndUpdate(
        selector,
        {
          $set: {
            status: 'PROCESSING',
            workerId,
            leaseToken: randomUUID(),
            leasedUntil: new Date(now.getTime() + this.leaseDurationMs),
            heartbeatAt: now,
            startedAt: now,
          },
          $inc: { attemptCount: 1, leaseVersion: 1 },
        },
        { returnDocument: 'after', sort: { priority: -1, createdAt: 1 } },
      )
      .select('+leaseToken')
      .lean()
      .exec();

    if (!job) {
      return null;
    }

    const existingManifest = await this.manifests.findOne({ jobId: job._id }).lean().exec();
    if (existingManifest?.extractionInput) {
      return { ...this.workerJob(job), extractionInput: existingManifest.extractionInput };
    }
    const activeOrPinnedCatalog = existingManifest
      ? await this.catalogs
          .findOne({ snapshotId: existingManifest.catalog.snapshotId })
          .lean()
          .exec()
      : await this.catalogs.findOne({ isCurrentActive: true }).lean().exec();
    const emptyCatalogHash = createHash('sha256').update('[]').digest('hex');
    const catalogSnapshotId =
      existingManifest?.catalog.snapshotId ?? activeOrPinnedCatalog?.snapshotId ?? 'catalog_empty';
    const catalogHash =
      existingManifest?.catalog.hash ?? activeOrPinnedCatalog?.catalogHash ?? emptyCatalogHash;

    const definitionPointers = activeOrPinnedCatalog?.definitions ?? [];
    const [definitionRecords, achievementTypeRecords] = await Promise.all([
      definitionPointers.length
        ? this.definitions
            .find({
              $or: definitionPointers.map((pointer) => ({
                definitionHash: pointer.definitionHash,
                definitionId: pointer.definitionId,
                version: pointer.version,
              })),
            })
            .lean()
            .exec()
        : [],
      this.achievementTypes.find().sort({ code: 1 }).lean().exec(),
    ]);
    const extractionInput = buildWorkerExtractionInput(
      {
        catalogHash,
        definitions: definitionPointers,
        snapshotId: catalogSnapshotId,
      },
      definitionRecords,
      achievementTypeRecords,
    );

    if (!existingManifest) {
      const file = await this.files
        .findOne({ _id: job.fileId })
        .select('+storageKey')
        .lean()
        .exec();
      let inputSha256 = 'sha256_mock';
      if (file?.storageKey) {
        const fullPath = join(this.uploadDirectory, file.storageKey);
        if (existsSync(fullPath)) {
          const buffer = createReadStream(fullPath);
          const hash = createHash('sha256');
          for await (const chunk of buffer) {
            hash.update(chunk);
          }
          inputSha256 = hash.digest('hex');
        }
      }

      await this.manifests.create({
        _id: uuidv7(),
        jobId: job._id,
        input: {
          sha256: inputSha256,
          mime: file?.mimeType ?? 'application/pdf',
          size: file?.sizeBytes ?? 0,
          originalName: file?.originalName ?? 'document.pdf',
        },
        runtime: {
          pipelineVersion: '4.0.0',
          pythonVersion: '3.12',
        },
        catalog: {
          snapshotId: catalogSnapshotId,
          hash: catalogHash,
        },
        extractionInput,
        ocr: {
          engine: 'PaddleOCR',
        },
        nativeParser: {
          engine: 'PyMuPDF',
        },
      });
    } else {
      await this.manifests.updateOne(
        { jobId: job._id, extractionInput: null },
        { $set: { extractionInput } },
      );
    }

    return { ...this.workerJob(job), extractionInput };
  }

  async heartbeat(jobId: string, workerId: string, leaseToken: string): Promise<void> {
    const now = new Date();
    const result = await this.jobs.updateOne(
      {
        _id: jobId,
        status: 'PROCESSING',
        workerId,
        leaseToken,
        leasedUntil: { $gt: now },
        cancelRequestedAt: null,
      },
      {
        $set: {
          heartbeatAt: now,
          leasedUntil: new Date(now.getTime() + this.heartbeatExtensionMs),
        },
      },
    );
    if (result.modifiedCount !== 1) {
      throw new LeaseLostError(jobId);
    }
  }

  async getLeasedSource(
    jobId: string,
    workerId: string,
    leaseToken: string,
  ): Promise<{ path: string; mimeType: string; originalName: string }> {
    const now = new Date();
    const job = await this.jobs
      .findOne({
        _id: jobId,
        status: 'PROCESSING',
        workerId,
        leaseToken,
        leasedUntil: { $gt: now },
        cancelRequestedAt: null,
      })
      .select('+leaseToken')
      .lean()
      .exec();
    if (!job) {
      throw new LeaseLostError(jobId);
    }
    const file = await this.files
      .findOne({ _id: job.fileId, deletedAt: null })
      .select('+storageKey')
      .exec();
    if (!file) {
      throw new NotFoundException('Tệp nguồn không còn khả dụng.');
    }
    return {
      path: join(this.uploadDirectory, file.storageKey),
      mimeType: file.mimeType,
      originalName: file.originalName,
    };
  }

  async complete(jobId: string, dto: CompleteExtractionJobDto): Promise<void> {
    const now = new Date();
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const job = await this.jobs
          .findOne({
            _id: jobId,
            status: 'PROCESSING',
            workerId: dto.workerId,
            leaseToken: dto.leaseToken,
            leasedUntil: { $gt: now },
            cancelRequestedAt: null,
          })
          .select('+leaseToken')
          .session(session)
          .lean()
          .exec();
        if (!job) {
          throw new LeaseLostError(jobId);
        }

        const manifest = await this.manifests.findOne({ jobId }).session(session).lean().exec();
        if (!manifest?.extractionInput) {
          throw new ConflictException({
            code: 'EXTRACTION_INPUT_NOT_PINNED',
            message: 'Tác vụ chưa có dữ liệu trích xuất được cố định.',
          });
        }
        let pinnedSelection: ReturnType<typeof resolvePinnedSelection>;
        try {
          pinnedSelection = resolvePinnedSelection(manifest.extractionInput, dto);
        } catch (error) {
          if (error instanceof PinnedSelectionError) {
            throw new ConflictException({ code: error.code, message: error.message });
          }
          throw error;
        }
        const { selectedAchievementType, selectedDefinition } = pinnedSelection;
        const selectedAchievementTypeId = selectedAchievementType?.id ?? null;

        // Save extraction result
        await this.results.updateOne(
          { jobId },
          {
            $set: {
              fileId: job.fileId,
              fields: dto.fields,
              warnings: dto.warnings,
              overallConfidence: dto.overallConfidence ?? null,
              ocrOutput: dto.ocrOutput ?? { pages: [], truncated: false },
              pipelineVersion: dto.pipelineVersion,
            },
            $setOnInsert: { _id: uuidv7() },
          },
          { session, upsert: true },
        );

        // Record classification decision
        await this.classificationDecisions.create(
          [
            {
              _id: uuidv7(),
              jobId,
              machineResult: dto.classificationResult,
              candidates: dto.candidates ?? [],
              selectedAchievementTypeId,
              selectedDefinitionId: dto.selectedDefinitionId ?? null,
              selectedDefinitionVersion: dto.selectedDefinitionVersion ?? null,
              decisionSource: 'MACHINE',
            },
          ],
          { session },
        );

        const classificationHash = createHash('sha256')
          .update(JSON.stringify(dto.candidates ?? []))
          .digest('hex');
        await this.manifests.updateOne(
          { jobId },
          {
            $set: {
              classification: {
                profileSetHash: classificationHash,
                result: dto.classificationResult,
                candidates: dto.candidates ?? [],
              },
              selectedAchievementType: selectedAchievementType
                ? {
                    id: selectedAchievementType.id,
                    code: selectedAchievementType.code,
                    schemaVersion: selectedAchievementType.currentSchemaVersion,
                  }
                : null,
              selectedDefinition: selectedDefinition
                ? {
                    id: selectedDefinition.definitionId,
                    version: selectedDefinition.version,
                    hash: selectedDefinition.definitionHash,
                  }
                : null,
              qualityProfile: selectedDefinition?.verificationPolicy
                ? {
                    id: selectedDefinition.verificationPolicy.id,
                    version: selectedDefinition.verificationPolicy.version,
                    hash: selectedDefinition.verificationPolicy.hash,
                  }
                : null,
              identityPolicy: selectedDefinition?.identityPolicy
                ? {
                    id: selectedDefinition.identityPolicy.id,
                    version: selectedDefinition.identityPolicy.version,
                    hash: selectedDefinition.identityPolicy.hash,
                  }
                : null,
              verificationPolicy: selectedDefinition?.verificationPolicy
                ? {
                    id: selectedDefinition.verificationPolicy.id,
                    version: selectedDefinition.verificationPolicy.version,
                    hash: selectedDefinition.verificationPolicy.hash,
                  }
                : null,
            },
          },
          { session },
        );

        const finalStatus = resolveExtractionTerminalStatus({
          classificationResult: dto.classificationResult,
          requestedStatus: dto.finalStatus,
          selectedDefinitionId: selectedDefinition?.definitionId,
        });

        const updated = await this.jobs.updateOne(
          {
            _id: jobId,
            status: 'PROCESSING',
            workerId: dto.workerId,
            leaseToken: dto.leaseToken,
            leasedUntil: { $gt: now },
          },
          {
            $set: {
              status: finalStatus,
              completedAt: now,
              heartbeatAt: now,
              expiresAt: this.expiry(now),
            },
            $unset: { workerId: '', leaseToken: '', leasedUntil: '' },
          },
          { session },
        );
        if (updated.modifiedCount !== 1) {
          throw new LeaseLostError(jobId);
        }
      });
    } finally {
      await session.endSession();
    }
  }

  async fail(jobId: string, dto: FailExtractionJobDto): Promise<void> {
    const now = new Date();
    const job = await this.jobs
      .findOne({
        _id: jobId,
        status: 'PROCESSING',
        workerId: dto.workerId,
        leaseToken: dto.leaseToken,
        leasedUntil: { $gt: now },
      })
      .select('+leaseToken')
      .lean()
      .exec();
    if (!job) {
      throw new LeaseLostError(jobId);
    }
    const retryable =
      dto.retryable === true && job.attemptCount < this.maxAttempts && !job.cancelRequestedAt;
    const error: ExtractionError = {
      code: dto.code,
      category: dto.category,
      retryable,
      safeMessage: dto.safeMessage,
    };
    const update = retryable
      ? {
          $set: {
            status: 'RETRY_SCHEDULED',
            nextAttemptAt: new Date(now.getTime() + this.backoffMs(job.attemptCount)),
            error,
          },
          $unset: { workerId: '', leaseToken: '', leasedUntil: '' },
        }
      : {
          $set: {
            status: job.cancelRequestedAt ? 'CANCELLED' : 'FAILED',
            failedAt: now,
            expiresAt: this.expiry(now),
            error,
          },
          $unset: { workerId: '', leaseToken: '', leasedUntil: '' },
        };
    const result = await this.jobs.updateOne(
      {
        _id: jobId,
        status: 'PROCESSING',
        workerId: dto.workerId,
        leaseToken: dto.leaseToken,
        leasedUntil: { $gt: now },
      },
      update,
    );
    if (result.modifiedCount !== 1) {
      throw new LeaseLostError(jobId);
    }
  }

  async submitRevision(
    user: AuthUser,
    jobId: string,
    dto: SubmitVerificationRevisionDto,
  ): Promise<Record<string, unknown>> {
    const job = await this.jobs
      .findOne({ _id: jobId, ownerId: user.id, status: { $in: ['COMPLETED', 'NEEDS_REVIEW'] } })
      .lean()
      .exec();
    if (!job) {
      throw new NotFoundException('Không tìm thấy tác vụ trích xuất.');
    }
    const lastRev = await this.verificationRevisions
      .findOne({ jobId })
      .sort({ revisionNumber: -1 })
      .lean()
      .exec();
    const nextRevNum = (lastRev?.revisionNumber ?? 0) + 1;
    const revision = await this.verificationRevisions.create({
      _id: uuidv7(),
      jobId,
      revisionNumber: nextRevNum,
      corrections: dto.corrections,
      revisedBy: user.id,
      notes: dto.notes ?? null,
    });
    const result = await this.results.findOne({ jobId }).exec();
    if (result) {
      for (const corr of dto.corrections) {
        const field = result.fields.find((f) => f.key === corr.fieldKey);
        if (field) {
          field.correctedValue = corr.correctedValue;
          field.correctedBy = user.id;
          field.correctedAt = new Date().toISOString();
        }
      }
      await result.save();
    }
    await this.jobs.updateOne({ _id: jobId }, { $set: { status: 'COMPLETED' } });
    return { revision: revision.toObject(), status: 'COMPLETED' };
  }

  async confirmField(
    user: AuthUser,
    jobId: string,
    fieldKey: string,
    dto: ConfirmExtractionFieldDto,
  ): Promise<void> {
    const job = await this.jobs
      .findOne({ _id: jobId, ownerId: user.id, status: { $in: ['COMPLETED', 'NEEDS_REVIEW'] } })
      .lean()
      .exec();
    if (!job) {
      throw new NotFoundException('Không tìm thấy kết quả trích xuất có thể xác nhận.');
    }
    const result = await this.results.findOne({ jobId, 'fields.key': fieldKey }).lean().exec();
    if (!result) {
      throw new NotFoundException('Trường trích xuất không tồn tại.');
    }
    await this.confirmations.updateOne(
      { jobId, fieldKey },
      {
        $set: {
          confirmedValue: dto.confirmedValue,
          status: dto.status,
          confirmedByUserId: user.id,
        },
        $setOnInsert: { _id: uuidv7() },
      },
      { upsert: true },
    );
  }

  @Interval(30_000)
  async recoverExpiredLeases(): Promise<void> {
    if (this.recoveryRunning) {
      return;
    }
    this.recoveryRunning = true;
    const now = new Date();
    try {
      await this.jobs.updateMany(
        {
          status: 'PROCESSING',
          leasedUntil: { $lt: now },
          attemptCount: { $lt: this.maxAttempts },
          cancelRequestedAt: null,
        },
        {
          $set: {
            status: 'RETRY_SCHEDULED',
            nextAttemptAt: new Date(now.getTime() + 30_000),
            lastRecoveryAt: now,
          },
          $unset: { workerId: '', leaseToken: '', leasedUntil: '' },
        },
      );
      const maxAttemptsError: ExtractionError = {
        code: 'MAX_ATTEMPTS_EXCEEDED',
        category: 'SYSTEM',
        retryable: false,
        safeMessage: 'Quá thời hạn xử lý tối đa của hệ thống.',
      };
      await this.jobs.updateMany(
        {
          status: 'PROCESSING',
          leasedUntil: { $lt: now },
          attemptCount: { $gte: this.maxAttempts },
          cancelRequestedAt: null,
        },
        {
          $set: {
            status: 'FAILED',
            failedAt: now,
            expiresAt: this.expiry(now),
            error: maxAttemptsError,
          },
          $unset: { workerId: '', leaseToken: '', leasedUntil: '' },
        },
      );
      await this.jobs.updateMany(
        { status: 'PROCESSING', leasedUntil: { $lt: now }, cancelRequestedAt: { $ne: null } },
        {
          $set: { status: 'CANCELLED', expiresAt: this.expiry(now) },
          $unset: { workerId: '', leaseToken: '', leasedUntil: '' },
        },
      );
    } finally {
      this.recoveryRunning = false;
    }
  }

  private backoffMs(attemptCount: number): number {
    return (Math.min(30 * 2 ** Math.max(0, attemptCount - 1), 900) + randomInt(0, 11)) * 1_000;
  }

  private expiry(from: Date): Date {
    return new Date(from.getTime() + this.retentionMs);
  }

  private publicJob(job: Record<string, any>): Record<string, unknown> {
    const { _id, leaseToken: _leaseToken, ...safe } = job;
    return { id: _id, ...safe };
  }

  private workerJob(job: Record<string, any>): Record<string, unknown> {
    const { _id, ...workerPayload } = job;
    return { id: _id, ...workerPayload };
  }
}
