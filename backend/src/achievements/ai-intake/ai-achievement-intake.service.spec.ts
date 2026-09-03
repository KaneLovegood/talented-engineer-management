import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';

import type { AuthUser } from '../../auth/auth.types';
import type { StudentAchievementResponse } from '../achievement.types';
import type { CreateAchievementDto } from '../dto/create-achievement.dto';
import {
  type AchievementIntakeGateway,
  AiAchievementIntakeService,
  type ExtractionDispatchGateway,
} from './ai-achievement-intake.service';
import type {
  AiIntakeBatchRecord,
  AiIntakeJobRecord,
  AiIntakeStore,
  TemporaryEvidenceUpload,
} from './ai-achievement-intake.types';

const student: AuthUser = {
  createdAt: null,
  email: 'student@iuh.edu.vn',
  facultyCodes: [],
  id: 'student-1',
  institutionalCode: 'student-1',
  majorCodes: [],
  name: 'Student One',
  programIds: [],
  roleCodes: ['STUDENT'],
};

const input: CreateAchievementDto = {
  achievementTypeId: 'type-1',
  attributes: {},
  issuedDate: '2026-08-01',
  issuer: 'IUH',
  title: 'Giải thưởng nghiên cứu',
};

function extractionJob(overrides: Partial<AiIntakeJobRecord> = {}): AiIntakeJobRecord {
  return {
    attemptCount: 1,
    batchId: 'batch-1',
    confirmedAchievementId: null,
    error: null,
    file: {
      id: 'file-1',
      mimeType: 'application/pdf',
      originalName: 'evidence.pdf',
      sizeBytes: 100,
    },
    id: 'job-1',
    result: null,
    selectedDefinitionId: null,
    status: 'COMPLETED',
    ...overrides,
  };
}

function batch(jobs = [extractionJob()]): AiIntakeBatchRecord {
  return {
    createdAt: new Date('2026-08-15T00:00:00.000Z'),
    id: 'batch-1',
    jobs,
    ownerId: student.id,
    updatedAt: new Date('2026-08-15T00:00:00.000Z'),
  };
}

function achievement(id = 'achievement-1'): StudentAchievementResponse {
  return {
    achievementType: {
      attributesSchema: [],
      code: 'ACADEMIC_AWARD',
      description: '',
      id: 'type-1',
      name: 'Giải thưởng học thuật',
    },
    aiJobId: 'job-1',
    attributes: {},
    createdAt: '2026-08-15T00:00:00.000Z',
    evidence: [],
    id,
    issuedDate: '2026-08-01T00:00:00.000Z',
    issuer: 'IUH',
    level: null,
    locked: true,
    numericValue: null,
    reviewerComment: null,
    sourceFlow: 'AI_ASSISTED',
    status: 'PENDING',
    textValue: null,
    title: 'Giải thưởng nghiên cứu',
    updatedAt: '2026-08-15T00:00:00.000Z',
  };
}

class FakeStore implements AiIntakeStore {
  currentBatch: AiIntakeBatchRecord | null = batch();
  recentJobCount = 0;
  retriedJobId: string | null = null;

  async createBatch(
    _ownerId: string,
    fileIds: string[],
  ): Promise<{ batchId: string; jobIds: string[] }> {
    return { batchId: 'batch-1', jobIds: fileIds.map((_, index) => `job-${index + 1}`) };
  }

  async countRecentJobs(_ownerId: string, _since: Date): Promise<number> {
    return this.recentJobCount;
  }

  async findBatch(_ownerId: string, _batchId: string): Promise<AiIntakeBatchRecord | null> {
    return this.currentBatch;
  }

  async listBatches(_ownerId: string, _limit: number): Promise<AiIntakeBatchRecord[]> {
    return this.currentBatch ? [this.currentBatch] : [];
  }

  async findJob(_ownerId: string, jobId: string): Promise<AiIntakeJobRecord | null> {
    return this.currentBatch?.jobs.find((item) => item.id === jobId) ?? null;
  }

  async markConfirmed(_ownerId: string, jobId: string, achievementId: string): Promise<void> {
    const found = this.currentBatch?.jobs.find((item) => item.id === jobId);
    if (found) {
      found.confirmedAchievementId = achievementId;
    }
  }

  async retry(_ownerId: string, jobId: string): Promise<boolean> {
    this.retriedJobId = jobId;
    return true;
  }
}

class FakeAchievements implements AchievementIntakeGateway {
  stored: TemporaryEvidenceUpload[] = [];
  reuseAttachmentId = false;
  submitted: Array<{ attachmentId: string; aiJobId: string | null }> = [];
  existing = new Map<string, StudentAchievementResponse>();

  async storeAttachment(_user: AuthUser, file: TemporaryEvidenceUpload) {
    this.stored.push(file);
    return {
      id: this.reuseAttachmentId ? 'file-duplicate' : `file-${this.stored.length}`,
      mimeType: 'application/pdf',
      originalName: file.originalname,
      sizeBytes: file.size,
    };
  }

  async createSubmitted(
    _user: AuthUser,
    _input: CreateAchievementDto,
    options: { aiJobId: string | null; attachmentId: string; sourceFlow: 'MANUAL' | 'AI_ASSISTED' },
  ) {
    this.submitted.push(options);
    const created = achievement(`achievement-${this.submitted.length}`);
    this.existing.set(created.id, created);
    return created;
  }

  async getMineById(_user: AuthUser, id: string) {
    const found = this.existing.get(id);
    if (!found) {
      throw new NotFoundException();
    }
    return found;
  }
}

class FakeDispatcher implements ExtractionDispatchGateway {
  jobIds: string[] = [];

  async dispatch(jobIds: string[]): Promise<void> {
    this.jobIds.push(...jobIds);
  }
}

describe('AiAchievementIntakeService', () => {
  it('stores every file, creates jobs, and dispatches the batch for extraction', async () => {
    const store = new FakeStore();
    const achievements = new FakeAchievements();
    const dispatcher = new FakeDispatcher();
    const service = new AiAchievementIntakeService(store, achievements, dispatcher);
    const files: TemporaryEvidenceUpload[] = [
      { originalname: 'first.pdf', path: 'first.tmp', size: 100 },
      { originalname: 'second.pdf', path: 'second.tmp', size: 200 },
    ];

    await service.createBatch(student, files);

    expect(achievements.stored).toEqual(files);
    expect(dispatcher.jobIds).toEqual(['job-1', 'job-2']);
  });

  it('creates one pending AI-assisted achievement and makes confirmation idempotent', async () => {
    const store = new FakeStore();
    const achievements = new FakeAchievements();
    const service = new AiAchievementIntakeService(store, achievements, new FakeDispatcher());

    const first = await service.confirmJob(student, 'job-1', input);
    const second = await service.confirmJob(student, 'job-1', input);

    expect(first.id).toBe('achievement-1');
    expect(second.id).toBe('achievement-1');
    expect(achievements.submitted).toEqual([
      { aiJobId: 'job-1', attachmentId: 'file-1', sourceFlow: 'AI_ASSISTED' },
    ]);
  });

  it('rejects confirmation before extraction reaches a reviewable state', async () => {
    const store = new FakeStore();
    store.currentBatch = batch([extractionJob({ status: 'PROCESSING' })]);
    const service = new AiAchievementIntakeService(
      store,
      new FakeAchievements(),
      new FakeDispatcher(),
    );

    await expect(service.confirmJob(student, 'job-1', input)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it.each(['FAILED', 'CANCELLED', 'NEEDS_REVIEW', 'COMPLETED'] as const)(
    'requeues an unconfirmed terminal job in status %s',
    async (status) => {
      const store = new FakeStore();
      store.currentBatch = batch([extractionJob({ status })]);
      const service = new AiAchievementIntakeService(
        store,
        new FakeAchievements(),
        new FakeDispatcher(),
      );

      await service.retryJob(student, 'job-1');

      expect(store.retriedJobId).toBe('job-1');
    },
  );

  it('rejects retry while a job is active', async () => {
    const store = new FakeStore();
    store.currentBatch = batch([extractionJob({ status: 'PROCESSING' })]);
    const service = new AiAchievementIntakeService(
      store,
      new FakeAchievements(),
      new FakeDispatcher(),
    );

    await expect(service.retryJob(student, 'job-1')).rejects.toBeInstanceOf(ConflictException);
  });

  it('does not let confirm-all include a job from another batch', async () => {
    const store = new FakeStore();
    const service = new AiAchievementIntakeService(
      store,
      new FakeAchievements(),
      new FakeDispatcher(),
    );

    await expect(
      service.confirmAll(student, 'batch-1', [
        { achievement: input, jobId: 'job-from-another-batch' },
      ]),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('does not bulk-confirm an item that still needs human review', async () => {
    const store = new FakeStore();
    store.currentBatch = batch([extractionJob({ status: 'NEEDS_REVIEW' })]);
    const service = new AiAchievementIntakeService(
      store,
      new FakeAchievements(),
      new FakeDispatcher(),
    );

    await expect(
      service.confirmAll(student, 'batch-1', [{ achievement: input, jobId: 'job-1' }]),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('lists persisted batches so a student can resume after leaving the page', async () => {
    const service = new AiAchievementIntakeService(
      new FakeStore(),
      new FakeAchievements(),
      new FakeDispatcher(),
    );

    await expect(service.listBatches(student)).resolves.toEqual([
      expect.objectContaining({ id: 'batch-1' }),
    ]);
  });

  it('rate-limits AI jobs per student before storing more attachments', async () => {
    const store = new FakeStore();
    store.recentJobCount = 30;
    const achievements = new FakeAchievements();
    const service = new AiAchievementIntakeService(store, achievements, new FakeDispatcher());

    await expect(
      service.createBatch(student, [{ originalname: 'next.pdf', path: 'next.tmp', size: 100 }]),
    ).rejects.toMatchObject({ status: 429 });
    expect(achievements.stored).toEqual([]);
  });

  it('rejects duplicate file content within one batch', async () => {
    const achievements = new FakeAchievements();
    achievements.reuseAttachmentId = true;
    const service = new AiAchievementIntakeService(
      new FakeStore(),
      achievements,
      new FakeDispatcher(),
    );

    await expect(
      service.createBatch(student, [
        { originalname: 'first.pdf', path: 'first.tmp', size: 100 },
        { originalname: 'copy.pdf', path: 'copy.tmp', size: 100 },
      ]),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
