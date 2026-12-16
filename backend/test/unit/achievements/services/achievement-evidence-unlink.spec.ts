import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';

import { AchievementEvidenceService } from '../../../../src/achievements/services/achievement-evidence.service';
import type { AuthUser } from '../../../../src/auth/auth.types';

const student = { id: 'student', roleCodes: ['STUDENT'] } as AuthUser;

describe('shared evidence unlink', () => {
  const original = {
    _id: 'original',
    studentId: 'student',
    files: [
      {
        _id: 'original-link',
        fileId: 'file',
        documentType: 'EVIDENCE',
        slot: 0,
        verificationStatus: 'PENDING',
        deletedAt: null,
      },
    ],
  };
  const declaration = {
    _id: 'declaration',
    studentId: 'student',
    files: [
      {
        _id: 'declaration-link',
        fileId: 'file',
        documentType: 'EVIDENCE',
        slot: 0,
        verificationStatus: 'PENDING',
        deletedAt: null,
      },
    ],
  };
  let service: AchievementEvidenceService;
  let achievements: any;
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
    achievements = {
      find: jest.fn((query) => ({
        limit: () => ({
          lean: () => ({
            exec: async () => (query._id ? [declaration] : [original, declaration]),
          }),
        }),
      })),
      findOne: jest.fn(() => ({ lean: () => ({ exec: async () => original }) })),
      updateOne: jest.fn(),
    };
    policy = { assertAchievementEditable: jest.fn() };
    storage = { removeUnreferencedFile: jest.fn() };
    writable = { assertAchievementLinkedApplicationsWritable: jest.fn() };
    locks = { lockStudentSubmission: jest.fn() };
    Object.assign(service, {
      studentAchievementModel: achievements,
      editPolicy: policy,
      fileStorage: storage,
      studentAchievements: writable,
      applicationLocks: locks,
      connection: { startSession: async () => session },
    });
  });

  it('requires an achievement context when a file has several live links', async () => {
    await expect(service.deleteEvidence(student, 'file')).rejects.toThrow(ConflictException);
    expect(achievements.updateOne).not.toHaveBeenCalled();
    expect(storage.removeUnreferencedFile).not.toHaveBeenCalled();
  });

  it('unlinks only the selected owned declaration and preserves shared storage', async () => {
    await service.deleteEvidence(student, 'file', 'declaration');
    expect(achievements.find).toHaveBeenCalledWith({
      _id: 'declaration',
      files: { $elemMatch: { fileId: 'file', deletedAt: null } },
    });
    expect(policy.assertAchievementEditable).toHaveBeenCalledWith('declaration', 'student');
    expect(writable.assertAchievementLinkedApplicationsWritable).toHaveBeenCalledWith(
      'declaration',
      expect.anything(),
    );
    expect(achievements.updateOne).toHaveBeenCalledWith(
      {
        _id: 'declaration',
        files: { $elemMatch: { _id: 'declaration-link', deletedAt: null } },
      },
      { $set: { 'files.$.deletedAt': expect.any(Date) } },
      expect.anything(),
    );
    expect(storage.removeUnreferencedFile).toHaveBeenCalledWith('file');
    expect(locks.lockStudentSubmission).toHaveBeenCalledTimes(2);
    expect(locks.lockStudentSubmission.mock.invocationCallOrder[0]).toBeLessThan(
      achievements.updateOne.mock.invocationCallOrder[0],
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
    expect(achievements.updateOne).not.toHaveBeenCalled();
  });

  it('keeps legacy unlink working when there is exactly one live link', async () => {
    achievements.find.mockReturnValue({
      limit: () => ({ lean: () => ({ exec: async () => [original] }) }),
    });
    await service.deleteEvidence(student, 'file');
    expect(achievements.updateOne).toHaveBeenCalledWith(
      {
        _id: 'original',
        files: { $elemMatch: { _id: 'original-link', deletedAt: null } },
      },
      { $set: { 'files.$.deletedAt': expect.any(Date) } },
      expect.anything(),
    );
  });

  it('authorizes a reviewer through a reused file in an application snapshot', async () => {
    const chain = (value: unknown) => ({
      select: jest.fn().mockReturnThis(),
      lean: jest.fn().mockReturnThis(),
      exec: jest.fn().mockResolvedValue(value),
    });
    achievements.findOne.mockReturnValue(chain(original));
    Object.assign(service, {
      applicationModel: {
        find: jest.fn((query) =>
          chain(
            query.$or?.some(
              (clause: Record<string, unknown>) =>
                clause['attachedAchievements.achievementSnapshot.files.fileId'] === 'file',
            )
              ? [{ evaluationCycleId: 'cycle' }]
              : [],
          ),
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
