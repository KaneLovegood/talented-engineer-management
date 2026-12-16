import { ConflictException } from '@nestjs/common';

import type { AuthUser } from '../../../src/auth/auth.types';
import { ScoringService } from '../../../src/scoring/scoring.service';

function chainQuery<T>(resolveValue: () => T) {
  const q: Record<string, unknown> = {
    exec: jest.fn(async () => resolveValue()),
    lean: jest.fn(() => q),
    select: jest.fn(() => q),
    session: jest.fn(() => q),
    sort: jest.fn(() => q),
  };
  return q;
}

const manager: AuthUser = {
  createdAt: null,
  email: 'head@example.edu.vn',
  facultyCodes: ['FIT'],
  id: '01991f90-5f6b-7000-8000-000000000010',
  institutionalCode: 'head1',
  majorCodes: ['SE'],
  name: 'Major Head',
  programIds: [],
  roleCodes: ['MAJOR_HEAD'],
};

function createBackfillFixture(options: {
  cycleStatus?: 'DRAFT' | 'IN_PROGRESS' | 'ENDED';
  isActive?: boolean;
  snapshot?: unknown | null;
}) {
  const cycleStatus = options.cycleStatus ?? 'ENDED';
  const isActive = options.isActive ?? true;
  const versionDoc = {
    _id: 'version-1',
    applicationFormTemplate: { blocks: [{ content: '{{criterion:GPA}}', id: 'b1' }] },
    criteria: [
      {
        _id: 'crit-1',
        categoryCode: 'ACADEMIC',
        code: 'GPA',
        criterionTypeCode: 'GPA_THRESHOLD',
        description: 'GPA',
        inputSchema: [],
        isMandatory: true,
        maxScore: 40,
        name: 'GPA',
        rules: [
          {
            _id: 'rule-1',
            convertedScore: 40,
            metricCode: 'GPA',
            minInclusive: true,
            minValue: 3.2,
            ruleType: 'NUMERIC_RANGE',
          },
        ],
        rulesSourceCriterionId: null,
        weight: 1,
      },
    ],
    isActive,
    publishedAt: new Date('2026-01-01T00:00:00.000Z'),
    scoringPolicy: 'SUBMITTED_ONLY',
    scoringRuleSetId: 'rule-set-1',
    status: 'PUBLISHED',
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    versionNumber: 1,
  };
  const ruleSetDoc = {
    _id: 'rule-set-1',
    allowedCoordinatorIds: [],
    applicationFormTemplate: { blocks: [{ content: '{{criterion:GPA}}', id: 'b1' }] },
    deletedAt: null,
    entryCohortCode: 'K68',
    isActive,
    majorCode: 'SE',
    name: 'Bộ SE K68',
    ownerMajorHeadId: manager.id,
  };
  const cycleDocs = [
    {
      _id: 'cycle-1',
      applicationFormTemplate: null,
      deletedAt: null,
      name: 'Đợt K68',
      programId: 'prog-1',
      scoringRuleSetSnapshot: options.snapshot ?? null,
      scoringRuleSetVersionHistory: [],
      scoringRuleSetVersionId: 'version-1',
      status: cycleStatus,
    },
  ];
  const session = {
    endSession: jest.fn(async () => undefined),
    withTransaction: jest.fn(async (work: () => Promise<unknown>) => work()),
  };
  const connection = { startSession: jest.fn(async () => session) };
  const ruleSetModel = {
    deleteOne: jest.fn().mockResolvedValue({ deletedCount: 1 }),
    find: jest.fn().mockReturnValue(chainQuery(() => [ruleSetDoc])),
    findById: jest.fn().mockReturnValue(chainQuery(() => ruleSetDoc)),
    findOne: jest.fn().mockReturnValue(chainQuery(() => ruleSetDoc)),
    updateOne: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
  };
  const versionModel = {
    deleteMany: jest.fn().mockResolvedValue({ deletedCount: 1 }),
    deleteOne: jest.fn().mockResolvedValue({ deletedCount: 1 }),
    exists: jest.fn().mockReturnValue({ session: jest.fn().mockResolvedValue(null) }),
    find: jest.fn().mockReturnValue(chainQuery(() => [versionDoc])),
    findById: jest.fn().mockReturnValue(chainQuery(() => versionDoc)),
    findOne: jest.fn().mockReturnValue(chainQuery(() => versionDoc)),
    updateMany: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
    updateOne: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
  };
  const evaluationCycleModel = {
    find: jest.fn().mockReturnValue(chainQuery(() => cycleDocs)),
    updateOne: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
  };
  const applicationModel = {
    aggregate: jest.fn().mockReturnValue({
      exec: jest.fn(async () =>
        cycleStatus === 'ENDED'
          ? [{ _id: { cycleId: 'cycle-1', versionId: 'version-1' }, count: 8 }]
          : [],
      ),
    }),
  };
  const auditModel = { create: jest.fn().mockResolvedValue([]) };

  const service = new ScoringService(
    connection as never,
    ruleSetModel as never,
    versionModel as never,
    auditModel as never,
    { find: jest.fn().mockReturnValue(chainQuery(() => [{ _id: 'prog-1', name: 'SE' }])) } as never,
    { findOne: jest.fn().mockReturnValue(chainQuery(() => null)) } as never,
    evaluationCycleModel as never,
    applicationModel as never,
    { findById: jest.fn().mockReturnValue(chainQuery(() => null)) } as never,
    { validateCriterion: jest.fn() } as never,
  );

  return { evaluationCycleModel, ruleSetModel, service, versionModel };
}

describe('Direct edit and delete with ended-cycle snapshot backfill', () => {
  it('allows direct delete of an active published rule set used only by an ENDED cycle and backfills its snapshot', async () => {
    const fixture = createBackfillFixture({ cycleStatus: 'ENDED', isActive: true, snapshot: null });

    await fixture.service.deleteVersion(manager, 'version-1');

    expect(fixture.evaluationCycleModel.updateOne).toHaveBeenCalledWith(
      { _id: 'cycle-1' },
      {
        $set: expect.objectContaining({
          scoringRuleSetSnapshot: expect.objectContaining({
            ruleSetName: 'Bộ SE K68',
            versionId: 'version-1',
          }),
        }),
      },
      { session: expect.any(Object) },
    );
    expect(fixture.versionModel.deleteOne).toHaveBeenCalled();
  });

  it('allows direct rule-set delete without prior deactivation when only ENDED cycles exist', async () => {
    const fixture = createBackfillFixture({ cycleStatus: 'ENDED', isActive: true, snapshot: null });

    await fixture.service.deleteRuleSet(manager, 'rule-set-1');

    expect(fixture.evaluationCycleModel.updateOne).toHaveBeenCalled();
    expect(fixture.ruleSetModel.deleteOne).toHaveBeenCalledWith(
      { _id: 'rule-set-1' },
      { session: expect.any(Object) },
    );
  });

  it('backfills ended cycle snapshot before directly editing an active published version criterion', async () => {
    const fixture = createBackfillFixture({ cycleStatus: 'ENDED', isActive: true, snapshot: null });

    await fixture.service.updateVersionFormTemplate(manager, 'version-1', {
      blocks: [{ id: 'new-block' }],
    });

    expect(fixture.evaluationCycleModel.updateOne).toHaveBeenCalled();
    expect(fixture.versionModel.updateOne).toHaveBeenCalledWith(
      { _id: 'version-1' },
      {
        $set: expect.objectContaining({
          applicationFormTemplate: { blocks: [{ id: 'new-block' }] },
        }),
      },
      { session: expect.any(Object) },
    );
  });

  it('backfills ended cycle snapshot before directly deleting a criterion from an active published version', async () => {
    const fixture = createBackfillFixture({ cycleStatus: 'ENDED', isActive: true, snapshot: null });
    fixture.versionModel.findById.mockReturnValue(
      chainQuery(() => ({
        _id: 'version-1',
        applicationFormTemplate: { blocks: [{ content: '{{criterion:GPA}}', id: 'b1' }] },
        criteria: [
          {
            _id: 'crit-1',
            categoryCode: 'ACADEMIC',
            code: 'GPA',
            inputSchema: [],
            isMandatory: true,
            maxScore: 40,
            name: 'GPA',
            rules: [],
            rulesSourceCriterionId: null,
            scoringRuleSetVersionId: 'version-1',
            weight: 1,
          },
          {
            _id: 'crit-2',
            categoryCode: 'OTHER',
            code: 'OTHER',
            inputSchema: [],
            isMandatory: false,
            maxScore: 10,
            name: 'Khác',
            rules: [],
            rulesSourceCriterionId: null,
            scoringRuleSetVersionId: 'version-1',
            weight: 1,
          },
        ],
        isActive: true,
        publishedAt: new Date('2026-01-01T00:00:00.000Z'),
        scoringPolicy: 'SUBMITTED_ONLY',
        scoringRuleSetId: 'rule-set-1',
        status: 'PUBLISHED',
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        versionNumber: 1,
      })),
    );
    fixture.versionModel.findOne.mockReturnValue(
      chainQuery(() => ({
        _id: 'version-1',
        criteria: [
          {
            _id: 'crit-1',
            categoryCode: 'ACADEMIC',
            code: 'GPA',
            inputSchema: [],
            isMandatory: true,
            maxScore: 40,
            name: 'GPA',
            rules: [],
            rulesSourceCriterionId: null,
            weight: 1,
          },
          {
            _id: 'crit-2',
            categoryCode: 'OTHER',
            code: 'OTHER',
            inputSchema: [],
            isMandatory: false,
            maxScore: 10,
            name: 'Khác',
            rules: [],
            rulesSourceCriterionId: null,
            weight: 1,
          },
        ],
        isActive: true,
        scoringRuleSetId: 'rule-set-1',
        status: 'PUBLISHED',
      })),
    );

    await fixture.service.deleteCriterion(manager, 'crit-1');

    expect(fixture.evaluationCycleModel.updateOne).toHaveBeenCalled();
    expect(fixture.versionModel.updateMany).toHaveBeenCalledWith(
      { 'criteria._id': { $in: ['crit-1'] } },
      { $pull: { criteria: { _id: { $in: ['crit-1'] } } } },
      { session: expect.any(Object) },
    );
  });

  it('blocks direct edit when an active IN_PROGRESS cycle references the version', async () => {
    const fixture = createBackfillFixture({ cycleStatus: 'IN_PROGRESS', isActive: true });

    await expect(
      fixture.service.updateVersionFormTemplate(manager, 'version-1', { blocks: [{ id: 'x' }] }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(fixture.versionModel.updateOne).not.toHaveBeenCalled();
  });
});
