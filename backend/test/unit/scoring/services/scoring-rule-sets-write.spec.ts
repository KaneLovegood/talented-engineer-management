import { ConflictException } from '@nestjs/common';

import type { AuthUser } from '../../../../src/auth/auth.types';
import { PublicationScope } from '../../../../src/scoring/schemas/scoring-set.schema';
import { RuleSetsWrite } from '../../../../src/scoring/services/scoring-rule-sets-write';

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

interface VersionSummary {
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  versionNumber: number;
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

function createFixture({
  templateKind = 'ADMISSION' as 'ADMISSION' | 'PROMOTION' | 'COMPLETION' | null,
  versions = [{ status: 'DRAFT', versionNumber: 1 }] as VersionSummary[],
} = {}) {
  const ruleSet = {
    _id: 'rule-set-1',
    allowedCoordinatorIds: [],
    entryCohortCode: 'K21',
    majorCode: 'SE',
    ownerMajorHeadId: user.id,
    templateKind,
  };
  const session = {
    endSession: jest.fn(),
    withTransaction: jest.fn(async (work: () => Promise<void>) => work()),
  };
  const connection = { startSession: jest.fn().mockResolvedValue(session) };
  const ruleSetModel = {
    create: jest.fn().mockResolvedValue([]),
    updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
  };
  const versionFindQuery = chainQuery(() => versions);
  const versionModel = {
    create: jest.fn().mockResolvedValue([]),
    find: jest.fn(() => versionFindQuery),
  };
  const access = {
    assertCriteriaManager: jest.fn(),
  };
  const accessScope = {
    requireOwnedRuleSet: jest.fn().mockResolvedValue(ruleSet),
  };
  const reusableScope = {
    resolvePublicationMetadata: jest.fn().mockResolvedValue({
      managingDepartment: 'Khoa CNTT',
      majorCode: 'SE',
      majorName: 'Kỹ thuật phần mềm',
      publicationScope: PublicationScope.DEPARTMENT,
    }),
  };
  const audit = {
    createAudit: jest.fn().mockResolvedValue(undefined),
  };
  const read = {
    getRuleSet: jest.fn().mockResolvedValue({
      entryCohortCode: ruleSet.entryCohortCode,
      id: ruleSet._id,
      templateKind: ruleSet.templateKind,
    }),
    listRuleSets: jest.fn().mockResolvedValue({
      items: [
        {
          entryCohortCode: 'K21',
          id: 'generated-uuid-v7',
          name: 'Rule set 2026',
          templateKind: 'ADMISSION',
        },
      ],
    }),
  };
  const requireOwnedRuleSet = jest.fn(async (actor: AuthUser, id: string) =>
    accessScope.requireOwnedRuleSet(actor, id),
  );

  const writer = new RuleSetsWrite(
    connection as never,
    ruleSetModel as never,
    versionModel as never,
    access as never,
    accessScope as never,
    reusableScope as never,
    {} as never,
    {} as never,
    audit as never,
    read as never,
    requireOwnedRuleSet as never,
  );

  return {
    access,
    accessScope,
    audit,
    connection,
    read,
    requireOwnedRuleSet,
    reusableScope,
    ruleSet,
    ruleSetModel,
    session,
    versionFindQuery,
    versionModel,
    writer,
  };
}

describe('RuleSetsWrite.updateRuleSet', () => {
  it('allows updating entryCohortCode on an existing rule set', async () => {
    const fixture = createFixture();

    await fixture.writer.updateRuleSet(user, 'rule-set-1', {
      entryCohortCode: ' K22 ',
    });

    expect(fixture.access.assertCriteriaManager).toHaveBeenCalledWith(user);
    expect(fixture.requireOwnedRuleSet).toHaveBeenCalledWith(user, 'rule-set-1');
    expect(fixture.ruleSetModel.updateOne).toHaveBeenCalledWith(
      { _id: 'rule-set-1' },
      { $set: { entryCohortCode: 'K22' } },
      { session: fixture.session },
    );
    expect(fixture.audit.createAudit).toHaveBeenCalledWith(
      user,
      'UPDATE',
      'ScoringRuleSet',
      'rule-set-1',
      { updatedFields: { entryCohortCode: 'K22' } },
      fixture.session,
    );
    expect(fixture.read.getRuleSet).toHaveBeenCalledWith(user, 'rule-set-1');
  });

  it('throws ConflictException when updating entryCohortCode causes duplicate key 11000', async () => {
    const fixture = createFixture();
    fixture.ruleSetModel.updateOne.mockRejectedValueOnce({ code: 11000 });

    try {
      await fixture.writer.updateRuleSet(user, 'rule-set-1', {
        entryCohortCode: 'K22',
      });
      throw new Error('Expected duplicate key update to fail');
    } catch (error) {
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).message).toBe(
        'Bộ tiêu chí cùng tên đã tồn tại trong chương trình.',
      );
    }

    expect(fixture.audit.createAudit).not.toHaveBeenCalled();
    expect(fixture.session.endSession).toHaveBeenCalledTimes(1);
    expect(fixture.read.getRuleSet).not.toHaveBeenCalled();
  });

  it('allows changing templateKind when only v1 DRAFT exists', async () => {
    const fixture = createFixture({
      templateKind: 'ADMISSION',
      versions: [{ versionNumber: 1, status: 'DRAFT' }],
    });

    await fixture.writer.updateRuleSet(user, 'rule-set-1', {
      templateKind: 'PROMOTION',
    });

    expect(fixture.versionModel.find).toHaveBeenCalledWith({
      scoringRuleSetId: 'rule-set-1',
    });
    expect(fixture.versionFindQuery.select).toHaveBeenCalledWith({
      versionNumber: 1,
      status: 1,
    });
    expect(fixture.versionFindQuery.lean).toHaveBeenCalled();
    expect(fixture.ruleSetModel.updateOne).toHaveBeenCalledWith(
      { _id: 'rule-set-1' },
      { $set: { templateKind: 'PROMOTION' } },
      { session: fixture.session },
    );
    expect(fixture.audit.createAudit).toHaveBeenCalledWith(
      user,
      'UPDATE',
      'ScoringRuleSet',
      'rule-set-1',
      { updatedFields: { templateKind: 'PROMOTION' } },
      fixture.session,
    );
  });

  it('rejects changing templateKind when rule set has published version or multiple versions', async () => {
    const blockedCases: Array<{ versions: VersionSummary[] }> = [
      { versions: [{ versionNumber: 1, status: 'PUBLISHED' }] },
      {
        versions: [
          { versionNumber: 1, status: 'PUBLISHED' },
          { versionNumber: 1.1, status: 'DRAFT' },
        ],
      },
    ];

    for (const { versions } of blockedCases) {
      const fixture = createFixture({
        templateKind: 'ADMISSION',
        versions,
      });

      try {
        await fixture.writer.updateRuleSet(user, 'rule-set-1', {
          templateKind: 'COMPLETION',
        });
        throw new Error('Expected changing templateKind on non-initial-draft rule set to fail');
      } catch (error) {
        expect(error).toBeInstanceOf(ConflictException);
        expect((error as ConflictException).message).toBe(
          'Không thể đổi loại của bộ tiêu chí đã được phân loại.',
        );
      }

      expect(fixture.ruleSetModel.updateOne).not.toHaveBeenCalled();
      expect(fixture.audit.createAudit).not.toHaveBeenCalled();
    }
  });
});

describe('RuleSetsWrite.createRuleSet', () => {
  it('passes default collaboration flags canAnyoneComment: true and canAnyoneEdit: false', async () => {
    const fixture = createFixture();

    await fixture.writer.createRuleSet(user, {
      entryCohortCode: 'K21',
      name: 'Rule set 2026',
      templateKind: 'ADMISSION',
    });

    expect(fixture.ruleSetModel.create).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          canAnyoneComment: true,
          canAnyoneEdit: false,
        }),
      ],
      { session: fixture.session },
    );
  });
});
