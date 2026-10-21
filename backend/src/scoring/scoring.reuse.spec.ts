import { NotFoundException } from '@nestjs/common';

import type { AuthUser } from '../auth/auth.types';
import { ScoringService } from './scoring.service';

jest.mock('uuid', () => ({ v7: () => 'generated-uuid-v7' }));
jest.mock('@nestjs/mongoose', () => ({
  InjectConnection: () => () => undefined,
  InjectModel: () => () => undefined,
  Prop: () => () => undefined,
  Schema: () => (target: unknown) => target,
  SchemaFactory: { createForClass: () => ({ index: jest.fn(), pre: jest.fn() }) },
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

function query<T>(value: T) {
  return {
    exec: jest.fn().mockResolvedValue(value),
    lean: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    sort: jest.fn().mockReturnThis(),
  };
}

function createFixture() {
  const now = new Date('2026-08-27T00:00:00.000Z');
  const source = {
    _id: 'source-eligible',
    allowedCoordinatorIds: [],
    createdAt: now,
    deletedAt: null,
    description: '',
    isActive: true,
    isSystemTemplate: false,
    majorCode: 'SE',
    name: 'Reusable set',
    ownerMajorHeadId: user.id,
    programId: '01991f90-5f6b-7000-8000-000000000001',
    updatedAt: now,
  };
  const unavailableSource = { ...source, _id: 'source-unavailable', name: 'Archived set' };
  const version = {
    _id: 'version-published',
    archivedAt: null,
    createdAt: now,
    publishedAt: now,
    scoringRuleSetId: source._id,
    status: 'PUBLISHED',
    updatedAt: now,
    versionNumber: 1,
  };
  const criterion = {
    _id: 'criterion-1',
    categoryCode: null,
    code: 'GPA',
    createdAt: now,
    criterionTypeCode: 'GPA',
    creditConfig: null,
    description: '',
    gpaConfig: null,
    isMandatory: true,
    maxScore: { toString: () => '10' },
    professionalTrainingConfig: null,
    rulesSourceCriterionId: null,
    scoringRuleSetVersionId: version._id,
    updatedAt: now,
    weight: { toString: () => '1' },
  };
  const ruleSetModel = {
    find: jest.fn().mockReturnValue(query([source, unavailableSource])),
    findOne: jest
      .fn()
      .mockImplementation(({ _id }: { _id: string }) => query(_id === source._id ? source : null)),
  };
  const versionModel = {
    find: jest.fn().mockReturnValue(query([version])),
    findById: jest
      .fn()
      .mockImplementation((id: string) => query(id === version._id ? version : null)),
  };
  const criterionModel = {
    countDocuments: jest.fn().mockReturnValue(query(1)),
    find: jest
      .fn()
      .mockImplementation((filter: { _id?: string; scoringRuleSetVersionId?: string }) =>
        query(
          filter._id === criterion._id || filter.scoringRuleSetVersionId === version._id
            ? [criterion]
            : [],
        ),
      ),
    findById: jest
      .fn()
      .mockImplementation((id: string) => query(id === criterion._id ? criterion : null)),
  };
  const ruleModel = {
    aggregate: jest.fn().mockReturnValue(query([])),
    find: jest.fn().mockReturnValue(query([])),
  };
  const service = new ScoringService(
    {} as never,
    ruleSetModel as never,
    versionModel as never,
    criterionModel as never,
    ruleModel as never,
    {} as never,
    { find: jest.fn().mockReturnValue(query([])) } as never,
    { find: jest.fn().mockReturnValue(query([])) } as never,
    { find: jest.fn().mockReturnValue(query([])) } as never,
    {} as never,
    {} as never,
    { findById: jest.fn().mockReturnValue(query(null)) } as never,
    {} as never,
  );
  return { criterion, criterionModel, ruleModel, ruleSetModel, service, source, version };
}

describe('ScoringService reuse discovery', () => {
  it('paginates only sources with a reusable version', async () => {
    const fixture = createFixture();

    const result = await fixture.service.listReusableSources(user, {
      kind: 'RULE_SET',
      limit: 20,
      page: 1,
    });

    expect(result.items).toEqual([
      expect.objectContaining({ id: fixture.source._id, kind: 'RULE_SET' }),
    ]);
    expect(result.pagination.total).toBe(1);
  });

  it('excludes the specified target rule set when excludeRuleSetId is provided', async () => {
    const fixture = createFixture();

    await fixture.service.listReusableSources(user, {
      kind: 'RULE_SET',
      excludeRuleSetId: fixture.source._id,
      limit: 20,
      page: 1,
    });

    expect(fixture.ruleSetModel.find).toHaveBeenCalledWith({
      $and: expect.arrayContaining([{ _id: { $ne: fixture.source._id } }]),
    });
  });

  it('returns a summary without rules and loads rules only for the requested criterion', async () => {
    const fixture = createFixture();

    const summary = await fixture.service.listReusableCriteria(user, fixture.version._id, {
      limit: 10,
      page: 1,
    });
    await fixture.service.getReusableCriterion(user, fixture.criterion._id);

    expect(summary.items[0]).not.toHaveProperty('rules');
    expect(summary.items[0]).toMatchObject({ id: fixture.criterion._id, ruleCount: 0 });
    expect(fixture.ruleModel.find).toHaveBeenCalledWith({
      evaluationCriterionId: fixture.criterion._id,
    });
  });

  it('hides a criterion whose source version is not reusable', async () => {
    const fixture = createFixture();
    fixture.version.status = 'ARCHIVED';

    await expect(
      fixture.service.getReusableCriterion(user, fixture.criterion._id),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
