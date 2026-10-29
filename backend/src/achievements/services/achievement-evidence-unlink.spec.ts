import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';

import type { AuthUser } from '../../auth/auth.types';
import { AchievementEvidenceService } from './achievement-evidence.service';

const student = { id: 'student', roleCodes: ['STUDENT'] } as AuthUser;

describe('shared evidence unlink', () => {
  const original = { _id: 'original-link', achievementId: 'original', fileId: 'file' };
  const declaration = { _id: 'declaration-link', achievementId: 'declaration', fileId: 'file' };
  let service: AchievementEvidenceService;
  let links: any;
  let policy: any;
  let storage: any;
  let writable: any;
  let locks: { lockStudentSubmission: jest.Mock };

  beforeEach(() => {
    service = Object.create(AchievementEvidenceService.prototype);
    const session = {
      withTransaction: async (work: () => Promise<void>) => work(),
      endSession: jest.fn(),
    };
    links = {
      find: jest.fn((query) => ({
        limit: () => ({
          exec: async () => (query.achievementId ? [declaration] : [original, declaration]),
        }),
      })),
      findOne: jest.fn(() => ({ exec: async () => original })),
      updateOne: jest.fn(),
    };
    policy = { assertAchievementEditable: jest.fn() };
    storage = { removeUnreferencedFile: jest.fn() };
    writable = { assertAchievementLinkedApplicationsWritable: jest.fn() };
    locks = { lockStudentSubmission: jest.fn() };
    Object.assign(service, {
      achievementFileModel: links,
      editPolicy: policy,
      fileStorage: storage,
      studentAchievements: writable,
      applicationLocks: locks,
      connection: { startSession: async () => session },
    });
  });

  it('requires an achievement context when a file has several live links', async () => {
    await expect(service.deleteEvidence(student, 'file')).rejects.toThrow(ConflictException);
    expect(links.updateOne).not.toHaveBeenCalled();
    expect(storage.removeUnreferencedFile).not.toHaveBeenCalled();
  });

  it('unlinks only the selected owned declaration and preserves shared storage', async () => {
    await service.deleteEvidence(student, 'file', 'declaration');
    expect(links.find).toHaveBeenCalledWith({
      fileId: 'file',
      achievementId: 'declaration',
      deletedAt: null,
    });
    expect(policy.assertAchievementEditable).toHaveBeenCalledWith('declaration', 'student');
    expect(writable.assertAchievementLinkedApplicationsWritable).toHaveBeenCalledWith(
      'declaration',
      expect.anything(),
    );
    expect(links.updateOne).toHaveBeenCalledWith(
      { _id: 'declaration-link', deletedAt: null },
      { $set: { deletedAt: expect.any(Date) } },
      expect.anything(),
    );
    expect(storage.removeUnreferencedFile).toHaveBeenCalledWith('file');
    expect(locks.lockStudentSubmission).toHaveBeenCalledTimes(2);
    expect(locks.lockStudentSubmission.mock.invocationCallOrder[0]).toBeLessThan(
      links.updateOne.mock.invocationCallOrder[0],
    );
    expect(locks.lockStudentSubmission.mock.invocationCallOrder[1]).toBeLessThan(
      storage.removeUnreferencedFile.mock.invocationCallOrder[0],
    );
  });

  it('does not unlink another students achievement', async () => {
    policy.assertAchievementEditable.mockRejectedValue(new NotFoundException());
    await expect(service.deleteEvidence(student, 'file', 'declaration')).rejects.toThrow(
      NotFoundException,
    );
    expect(links.updateOne).not.toHaveBeenCalled();
  });

  it('keeps legacy unlink working when there is exactly one live link', async () => {
    links.find.mockReturnValue({ limit: () => ({ exec: async () => [original] }) });
    await service.deleteEvidence(student, 'file');
    expect(links.updateOne).toHaveBeenCalledWith(
      { _id: 'original-link', deletedAt: null },
      expect.anything(),
      expect.anything(),
    );
  });

  it('authorizes a reviewer through a reused file in a legacy application snapshot', async () => {
    const chain = (value: unknown) => ({
      select: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(value),
    });
    const legacyApplications = {
      find: jest.fn((query) =>
        chain(
          query.$or.some(
            (clause: Record<string, unknown>) =>
              clause['achievementSnapshot.files.fileId'] === 'file',
          )
            ? [{ applicationId: 'app' }]
            : [],
        ),
      ),
    };
    links.findOne.mockReturnValue(chain(original));
    Object.assign(service, {
      studentAchievementModel: { findById: () => chain({ _id: 'original', studentId: 'student' }) },
      applicationAchievementModel: legacyApplications,
      applicationModel: {
        find: jest.fn((query) =>
          chain(query._id?.$in?.includes('app') ? [{ evaluationCycleId: 'cycle' }] : []),
        ),
      },
      evaluationCycleModel: {
        find: jest.fn((query) =>
          chain(query._id.$in.includes('cycle') ? [{ programId: 'program' }] : []),
        ),
      },
      fileModel: {
        findOne: () => chain({ mimeType: 'application/pdf', originalName: 'proof.pdf' }),
      },
    });
    storage.resolveFileStream = jest.fn().mockResolvedValue('stream');
    await expect(
      service.getEvidenceDownload(
        {
          ...student,
          id: 'reviewer',
          roleCodes: ['MAJOR_HEAD'],
          programIds: ['program'],
        },
        'file',
      ),
    ).resolves.toEqual({
      stream: 'stream',
      mimeType: 'application/pdf',
      originalName: 'proof.pdf',
    });
    await expect(
      service.getEvidenceDownload(
        {
          ...student,
          id: 'reviewer',
          roleCodes: ['MAJOR_HEAD'],
          programIds: ['other-program'],
        },
        'file',
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
