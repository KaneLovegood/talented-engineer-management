import { ConflictException } from '@nestjs/common';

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
  applicationCount = 0,
  evaluationCycleCount = 0,
  isOnlyCriterion = false,
  programVersionCount = 0,
  status = 'PUBLISHED' as 'DRAFT' | 'PUBLISHED' | 'ARCHIVED',
} = {}) {
  const now = new Date('2026-08-26T00:00:00.000Z');
  const criterion = {
    _id: 'criterion-1',
    code: 'GPA',
    rulesSourceCriterionId: null,
    scoringRuleSetVersionId: 'version-1',
  };
  const session = {
    endSession: jest.fn(),
    withTransaction: jest.fn(async (work: () => Promise<void>) => work()),
  };
  const connection = { startSession: jest.fn().mockResolvedValue(session) };
  const ruleSetModel = {
    findOne: jest.fn().mockReturnValue(
      chainQuery(() => ({
        _id: 'rule-set-1',
        allowedCoordinatorIds: [],
        isActive: true,
        majorCode: 'SE',
        ownerMajorHeadId: user.id,
      })),
    ),
  };
  const versionModel = {
    findById: jest.fn().mockReturnValue(
      chainQuery(() => ({
        _id: 'version-1',
        archivedAt: null,
        createdAt: now,
        publishedAt: status === 'PUBLISHED' ? now : null,
        scoringRuleSetId: 'rule-set-1',
        status,
        updatedAt: now,
        versionNumber: 1,
      })),
    ),
    updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
  };
  const criterionModel = {
    deleteMany: jest.fn().mockResolvedValue({ deletedCount: 1 }),
    exists: jest.fn().mockReturnValue({
      exec: jest.fn(async () => (isOnlyCriterion ? null : { _id: 'criterion-2' })),
    }),
    find: jest.fn((filter: Record<string, unknown>) =>
      chainQuery(() => ('scoringRuleSetVersionId' in filter ? [{ ...criterion }] : [])),
    ),
    findById: jest.fn().mockReturnValue(chainQuery(() => ({ ...criterion }))),
    findOne: jest.fn().mockReturnValue(chainQuery(() => null)),
  };
  const ruleModel = { deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }) };
  const groupedCount = (count: number) => (count > 0 ? [{ _id: 'version-1', count }] : []);
  const programVersionModel = {
    find: jest
      .fn()
      .mockReturnValue(
        chainQuery(() =>
          programVersionCount > 0 ? [{ scoringRuleSetVersionIds: ['version-1'] }] : [],
        ),
      ),
  };
  const evaluationCycleModel = {
    find: jest
      .fn()
      .mockReturnValue(
        chainQuery(() =>
          evaluationCycleCount > 0
            ? [{ scoringRuleSetVersionId: 'version-1', scoringRuleSetVersionHistory: [] }]
            : [],
        ),
      ),
  };
  const applicationModel = {
    aggregate: jest
      .fn()
      .mockReturnValue({ exec: jest.fn(async () => groupedCount(applicationCount)) }),
  };
  const authUserModel = { findById: jest.fn().mockReturnValue(chainQuery(() => null)) };
  const auditModel = { create: jest.fn().mockResolvedValue([]) };
  const service = new ScoringService(
    connection as never,
    ruleSetModel as never,
    versionModel as never,
    criterionModel as never,
    ruleModel as never,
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
  return { auditModel, criterionModel, service, versionModel };
}

describe('ScoringService published version editing', () => {
  it('edits a published version in place when it is not attached anywhere', async () => {
    const fixture = createFixture();

    await fixture.service.deleteCriterion(user, 'criterion-1');

    expect(fixture.criterionModel.deleteMany).toHaveBeenCalledWith(
      { _id: { $in: ['criterion-1'] } },
      { session: expect.any(Object) },
    );
    expect(fixture.auditModel.create).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          action: 'DELETE',
          entityId: 'criterion-1',
          entityType: 'EvaluationCriterion',
        }),
      ],
      { session: expect.any(Object) },
    );
  });

  it.each([
    ['ProgramVersion', { programVersionCount: 1 }],
    ['EvaluationCycle', { evaluationCycleCount: 1 }],
    ['Application', { applicationCount: 1 }],
  ])('requires a new version when the published version is attached to %s', async (_, counts) => {
    const fixture = createFixture(counts);

    try {
      await fixture.service.deleteCriterion(user, 'criterion-1');
      throw new Error('Expected the attached published version to stay immutable');
    } catch (error) {
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({
        code: 'SCORING_RULE_SET_VERSION_EDIT_BLOCKED',
      });
    }
    expect(fixture.criterionModel.deleteMany).not.toHaveBeenCalled();
    expect(fixture.auditModel.create).not.toHaveBeenCalled();
  });

  it('keeps the last criterion of a published version', async () => {
    const fixture = createFixture({ isOnlyCriterion: true });

    await expect(fixture.service.deleteCriterion(user, 'criterion-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(fixture.criterionModel.deleteMany).not.toHaveBeenCalled();
  });

  it('keeps an archived version immutable', async () => {
    const fixture = createFixture({ status: 'ARCHIVED' });

    await expect(fixture.service.deleteCriterion(user, 'criterion-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(fixture.criterionModel.deleteMany).not.toHaveBeenCalled();
  });
});
