import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import { ScoringService } from './scoring.service';

jest.mock('uuid', () => ({ v7: () => 'generated-uuid-v7' }));
jest.mock('@nestjs/mongoose', () => ({
  InjectConnection: () => () => undefined,
  InjectModel: () => () => undefined,
  Prop: () => () => undefined,
  Schema: () => (target: unknown) => target,
  SchemaFactory: {
    createForClass: () => ({ index: jest.fn(), pre: jest.fn() }),
  },
}));

const user: AuthUser = {
  createdAt: null,
  email: 'major-head@example.edu.vn',
  facultyCodes: ['FIT'],
  id: 'major-head-1',
  institutionalCode: 'major-head-1',
  majorCodes: ['SE'],
  name: 'Major Head',
  programIds: [],
  roleCodes: ['MAJOR_HEAD'],
};

function query<T>(getValue: () => T) {
  return {
    exec: jest.fn(async () => getValue()),
    session: jest.fn().mockReturnThis(),
  };
}

function createFixture({
  applicationCount = 0,
  evaluationCycleCount = 0,
  programVersionCount = 0,
  published = false,
} = {}) {
  const now = new Date('2026-08-26T00:00:00.000Z');
  const versions = [
    {
      _id: 'version-selected',
      archivedAt: null,
      createdAt: now,
      publishedAt: published ? now : null,
      scoringRuleSetId: 'rule-set-1',
      status: published ? 'PUBLISHED' : 'DRAFT',
      updatedAt: now,
      versionNumber: 2,
    },
    {
      _id: 'version-sibling',
      archivedAt: null,
      createdAt: now,
      publishedAt: null,
      scoringRuleSetId: 'rule-set-1',
      status: 'DRAFT',
      updatedAt: now,
      versionNumber: 1,
    },
  ];
  const session = {
    endSession: jest.fn(),
    withTransaction: jest.fn(async (work: () => Promise<void>) => work()),
  };
  const connection = { startSession: jest.fn().mockResolvedValue(session) };
  const ruleSetModel = {
    findOne: jest.fn().mockReturnValue(
      query(() => ({
        _id: 'rule-set-1',
        allowedCoordinatorIds: [],
        majorCode: 'SE',
        ownerMajorHeadId: user.id,
      })),
    ),
  };
  const versionModel = {
    exists: jest.fn().mockReturnValue({ session: jest.fn().mockResolvedValue(true) }),
    findById: jest.fn((id: string) => query(() => versions.find((version) => version._id === id))),
    findOneAndUpdate: jest.fn(
      (filter: { _id: string }, update: { $set: { archivedAt: Date; status: string } }) =>
        query(() => {
          const version = versions.find((item) => item._id === filter._id);
          if (!version) {
            return null;
          }
          Object.assign(version, update.$set);
          return version;
        }),
    ),
    updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
  };
  const countModel = (count: number) => ({
    countDocuments: jest.fn().mockReturnValue({ session: jest.fn().mockResolvedValue(count) }),
  });
  const programVersionModel = countModel(programVersionCount);
  const evaluationCycleModel = countModel(evaluationCycleCount);
  const applicationModel = countModel(applicationCount);
  const authUserModel = {
    findById: jest.fn().mockReturnValue(query(() => null)),
  };
  const auditModel = { create: jest.fn().mockResolvedValue([]) };
  const service = new ScoringService(
    connection as never,
    ruleSetModel as never,
    versionModel as never,
    {} as never,
    {} as never,
    auditModel as never,
    programVersionModel as never,
    {} as never,
    {} as never,
    {} as never,
    evaluationCycleModel as never,
    applicationModel as never,
    authUserModel as never,
    {} as never,
  );
  return {
    applicationModel,
    auditModel,
    evaluationCycleModel,
    programVersionModel,
    service,
    versionModel,
    versions,
  };
}

describe('ScoringService version archive', () => {
  it('archives only the selected draft version', async () => {
    const fixture = createFixture();

    await fixture.service.archiveVersion(user, 'version-selected');

    expect(fixture.versionModel.findOneAndUpdate).toHaveBeenCalledWith(
      {
        _id: 'version-selected',
        publishedAt: null,
        status: 'DRAFT',
      },
      { $set: { archivedAt: expect.any(Date), status: 'ARCHIVED' } },
      { returnDocument: 'after', session: expect.any(Object) },
    );
    expect(fixture.versions.find((version) => version._id === 'version-selected')?.status).toBe(
      'ARCHIVED',
    );
    expect(fixture.versions.find((version) => version._id === 'version-sibling')?.status).toBe(
      'DRAFT',
    );
    expect(fixture.auditModel.create).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          action: 'ARCHIVE',
          entityId: 'version-selected',
          entityType: 'ScoringRuleSetVersion',
        }),
      ],
      { session: expect.any(Object) },
    );
  });

  it.each([
    ['ProgramVersion', { programVersionCount: 1 }],
    ['EvaluationCycle', { evaluationCycleCount: 1 }],
    ['Application', { applicationCount: 1 }],
  ])('does not archive a version referenced by %s', async (_, counts) => {
    const fixture = createFixture(counts);

    try {
      await fixture.service.archiveVersion(user, 'version-selected');
      throw new Error('Expected referenced version archive to fail');
    } catch (error) {
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        code: 'SCORING_RULE_SET_VERSION_ARCHIVE_BLOCKED',
      });
    }
    expect(fixture.versionModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(fixture.auditModel.create).not.toHaveBeenCalled();
  });

  it('does not archive a published version', async () => {
    const fixture = createFixture({ published: true });

    try {
      await fixture.service.archiveVersion(user, 'version-selected');
      throw new Error('Expected published version archive to fail');
    } catch (error) {
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        code: 'SCORING_RULE_SET_VERSION_ARCHIVE_BLOCKED',
      });
    }
    expect(fixture.versionModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(fixture.auditModel.create).not.toHaveBeenCalled();
  });

  it('hides an out-of-scope version', async () => {
    const fixture = createFixture();
    const outOfScopeUser = { ...user, id: 'major-head-2', majorCodes: ['CE'] };

    await expect(
      fixture.service.archiveVersion(outOfScopeUser, 'version-selected'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(fixture.versionModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(fixture.auditModel.create).not.toHaveBeenCalled();
  });

  it('does not grant version archive to a system administrator without a managed scope', async () => {
    const fixture = createFixture();
    const systemAdministrator: AuthUser = { ...user, roleCodes: ['SYSTEM_ADMINISTRATOR'] };

    await expect(
      fixture.service.archiveVersion(systemAdministrator, 'version-selected'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(fixture.versionModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(fixture.auditModel.create).not.toHaveBeenCalled();
  });

  it('does not grant version archive to a system administrator with a business role', async () => {
    const fixture = createFixture();
    const systemAdministrator: AuthUser = {
      ...user,
      roleCodes: ['SYSTEM_ADMINISTRATOR', 'MAJOR_HEAD'],
    };

    await expect(
      fixture.service.archiveVersion(systemAdministrator, 'version-selected'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(fixture.versionModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(fixture.auditModel.create).not.toHaveBeenCalled();
  });

  it('does not archive a published version through deleteVersion', async () => {
    const fixture = createFixture({ published: true });

    try {
      await fixture.service.deleteVersion(user, 'version-selected');
      throw new Error('Expected published version deletion to fail');
    } catch (error) {
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        code: 'SCORING_RULE_SET_VERSION_DELETE_BLOCKED',
      });
    }
    expect(fixture.versionModel.updateOne).not.toHaveBeenCalled();
    expect(fixture.auditModel.create).not.toHaveBeenCalled();
  });

  it('does not grant version deletion to a system administrator', async () => {
    const fixture = createFixture({ published: true });
    const systemAdministrator: AuthUser = { ...user, roleCodes: ['SYSTEM_ADMINISTRATOR'] };

    await expect(
      fixture.service.deleteVersion(systemAdministrator, 'version-selected'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(fixture.versionModel.updateOne).not.toHaveBeenCalled();
    expect(fixture.auditModel.create).not.toHaveBeenCalled();
  });

  it('does not grant version deletion to a system administrator with a business role', async () => {
    const fixture = createFixture({ published: true });
    const systemAdministrator: AuthUser = {
      ...user,
      roleCodes: ['SYSTEM_ADMINISTRATOR', 'MAJOR_HEAD'],
    };

    await expect(
      fixture.service.deleteVersion(systemAdministrator, 'version-selected'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(fixture.versionModel.updateOne).not.toHaveBeenCalled();
    expect(fixture.auditModel.create).not.toHaveBeenCalled();
  });

  it('hides an out-of-scope version from deletion', async () => {
    const fixture = createFixture();
    const outOfScopeUser = { ...user, id: 'major-head-2', majorCodes: ['CE'] };

    await expect(
      fixture.service.deleteVersion(outOfScopeUser, 'version-selected'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(fixture.versionModel.updateOne).not.toHaveBeenCalled();
    expect(fixture.auditModel.create).not.toHaveBeenCalled();
  });
});
