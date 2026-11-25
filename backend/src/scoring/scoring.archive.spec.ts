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

function chainQuery<T>(getValue: () => T) {
  return {
    exec: jest.fn(async () => getValue()),
    lean: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    session: jest.fn().mockReturnThis(),
    sort: jest.fn().mockReturnThis(),
  };
}

function createFixture({ applicationCount = 0, evaluationCycleCount = 0, published = false } = {}) {
  const now = new Date('2026-08-26T00:00:00.000Z');
  const versions = [
    {
      _id: 'version-selected',
      archivedAt: null,
      createdAt: now,
      criteria: [],
      isActive: true,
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
      criteria: [],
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
    deleteOne: jest.fn().mockResolvedValue({ deletedCount: 1 }),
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
    find: jest.fn((filter: Record<string, unknown>) =>
      chainQuery(() => ('_id' in filter ? versions : [])),
    ),
    findById: jest.fn((id: string) =>
      query(() => {
        const version = versions.find((item) => item._id === id);
        return version ? { ...version, toObject: () => version } : undefined;
      }),
    ),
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
    deleteOne: jest.fn(async (filter: { _id: string }) => {
      const index = versions.findIndex((version) => version._id === filter._id);
      if (index === -1) {
        return { deletedCount: 0 };
      }
      versions.splice(index, 1);
      return { deletedCount: 1 };
    }),
    updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
  };
  const programModel = {
    find: jest.fn().mockReturnValue(chainQuery(() => [{ _id: 'program-1', name: 'SE K18' }])),
  };
  const linkedDocs = (count: number, docs: () => unknown[]) => (count > 0 ? docs() : []);
  const groupedCount = (count: number) => (count > 0 ? [{ _id: 'version-selected', count }] : []);
  const evaluationCycleModel = {
    aggregate: jest.fn().mockReturnValue({
      exec: jest.fn(async () => groupedCount(evaluationCycleCount)),
    }),
    countDocuments: jest
      .fn()
      .mockReturnValue({ session: jest.fn().mockResolvedValue(evaluationCycleCount) }),
    find: jest.fn().mockReturnValue(
      chainQuery(() =>
        linkedDocs(evaluationCycleCount, () => [
          {
            _id: 'cycle-1',
            name: 'Đợt 1',
            programId: 'program-1',
            roundNumber: 1,
            scoringRuleSetVersionHistory: [],
            scoringRuleSetVersionId: 'version-selected',
            status: 'IN_PROGRESS',
          },
        ]),
      ),
    ),
  };
  const applicationModel = {
    aggregate: jest.fn().mockReturnValue({
      exec: jest.fn(async () => groupedCount(applicationCount)),
    }),
    countDocuments: jest
      .fn()
      .mockReturnValue({ session: jest.fn().mockResolvedValue(applicationCount) }),
  };
  const authUserModel = {
    findById: jest.fn().mockReturnValue(query(() => null)),
  };
  const auditModel = { create: jest.fn().mockResolvedValue([]) };
  const service = new ScoringService(
    connection as never,
    ruleSetModel as never,
    versionModel as never,
    auditModel as never,
    programModel as never,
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
    ruleSetModel,
    service,
    versionModel,
    versions,
  };
}

describe('ScoringService version archive', () => {
  it('allows a system administrator to deactivate a published version', async () => {
    const fixture = createFixture({ published: true });
    const systemAdministrator: AuthUser = { ...user, roleCodes: ['SYSTEM_ADMINISTRATOR'] };

    await fixture.service.deactivateVersion(systemAdministrator, 'version-selected');

    expect(fixture.versionModel.updateOne).toHaveBeenCalledWith(
      { _id: 'version-selected', isActive: { $ne: false } },
      { $set: { isActive: false } },
      { session: expect.any(Object) },
    );
  });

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

  it('deletes a published version that is not linked to a program or an evaluation cycle', async () => {
    const fixture = createFixture({ published: true });

    await fixture.service.deleteVersion(user, 'version-selected');

    expect(fixture.versionModel.deleteOne).toHaveBeenCalledWith(
      {
        _id: 'version-selected',
        publishedAt: expect.any(Date),
        status: 'PUBLISHED',
      },
      { session: expect.any(Object) },
    );
    expect(fixture.versions.some((version) => version._id === 'version-selected')).toBe(false);
    expect(fixture.auditModel.create).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          action: 'DELETE',
          entityId: 'version-selected',
          entityType: 'ScoringRuleSetVersion',
        }),
      ],
      { session: expect.any(Object) },
    );
  });

  it('allows a system administrator to delete an unused version', async () => {
    const fixture = createFixture();
    const systemAdministrator: AuthUser = { ...user, roleCodes: ['SYSTEM_ADMINISTRATOR'] };

    await fixture.service.deleteVersion(systemAdministrator, 'version-selected');

    expect(fixture.versionModel.deleteOne).toHaveBeenCalledWith(
      {
        _id: 'version-selected',
        publishedAt: null,
        status: 'DRAFT',
      },
      { session: expect.any(Object) },
    );
  });

  it.each([
    ['EvaluationCycle', { evaluationCycleCount: 1 }],
    ['Application', { applicationCount: 1 }],
  ])('does not delete a published version referenced by %s', async (_, counts) => {
    const fixture = createFixture({ ...counts, published: true });

    try {
      await fixture.service.deleteVersion(user, 'version-selected');
      throw new Error('Expected linked version deletion to fail');
    } catch (error) {
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        code: 'SCORING_RULE_SET_VERSION_DELETE_BLOCKED',
      });
    }
    expect(fixture.versionModel.deleteOne).not.toHaveBeenCalled();
    expect(fixture.auditModel.create).not.toHaveBeenCalled();
  });

  it('allows deleting a published version when no Cycle references exist', async () => {
    const fixture = createFixture({ published: true });
    await fixture.service.deleteVersion(user, 'version-selected');
    expect(fixture.versionModel.deleteOne).toHaveBeenCalledWith(
      {
        _id: 'version-selected',
        publishedAt: expect.any(Date),
        status: 'PUBLISHED',
      },
      { session: expect.any(Object) },
    );
  });

  it('deleting the last version also deletes the parent ScoringRuleSet', async () => {
    const fixture = createFixture();
    fixture.versionModel.exists.mockReturnValue({ session: jest.fn().mockResolvedValue(false) });
    await fixture.service.deleteVersion(user, 'version-selected');
    expect(fixture.ruleSetModel.deleteOne).toHaveBeenCalledWith(
      { _id: 'rule-set-1' },
      { session: expect.any(Object) },
    );
    expect(fixture.auditModel.create).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          action: 'DELETE',
          entityId: 'rule-set-1',
          entityType: 'ScoringRuleSet',
        }),
      ],
      { session: expect.any(Object) },
    );
  });

  it('hides an out-of-scope version from deletion', async () => {
    const fixture = createFixture();
    const outOfScopeUser = { ...user, id: 'major-head-2', majorCodes: ['CE'] };

    await expect(
      fixture.service.deleteVersion(outOfScopeUser, 'version-selected'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(fixture.versionModel.deleteOne).not.toHaveBeenCalled();
    expect(fixture.auditModel.create).not.toHaveBeenCalled();
  });

  it('includes structured program, cycle, linkType, and blocker details when deletion is blocked', async () => {
    const fixture = createFixture({ evaluationCycleCount: 1, published: true });

    try {
      await fixture.service.deleteVersion(user, 'version-selected');
      throw new Error('Expected linked version deletion to fail');
    } catch (error) {
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        code: 'SCORING_RULE_SET_VERSION_DELETE_BLOCKED',
        references: [
          expect.objectContaining({
            cycleId: 'cycle-1',
            cycleName: 'Đợt 1',
            cycleStatus: 'IN_PROGRESS',
            programId: 'program-1',
            programName: 'SE K18',
            linkType: 'CURRENT',
            isDeleted: false,
          }),
        ],
        externalReferences: [],
        blockers: {
          evaluationCycleCount: 1,
          programCycleCount: 1,
          applicationCount: 0,
          externalRuleSourceReferenceCount: 0,
        },
      });
    }
  });

  it('returns version usage details for a visible version', async () => {
    const fixture = createFixture({ evaluationCycleCount: 1, published: true });
    const systemAdministrator: AuthUser = { ...user, roleCodes: ['SYSTEM_ADMINISTRATOR'] };
    fixture.versionModel.findById.mockReturnValueOnce(
      chainQuery(() => ({
        _id: 'version-selected',
        scoringRuleSetId: 'rule-set-1',
        status: 'PUBLISHED',
      })) as never,
    );

    const details = await fixture.service.getVersionUsageDetails(
      systemAdministrator,
      'version-selected',
    );

    expect(details).toMatchObject({
      ruleSetId: 'rule-set-1',
      versionId: 'version-selected',
      usage: {
        evaluationCycleCount: 1,
        applicationCount: 0,
        externalRuleSourceReferenceCount: 0,
        isInUse: true,
      },
      references: [
        expect.objectContaining({
          cycleId: 'cycle-1',
          programId: 'program-1',
          programName: 'SE K18',
          linkType: 'CURRENT',
          isDeleted: false,
        }),
      ],
      externalReferences: [],
    });
  });
});
