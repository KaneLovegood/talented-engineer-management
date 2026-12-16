import { VersionUsage } from '../../../src/scoring/services/scoring-version-usage';

function chainQuery<T>(resolveValue: () => T) {
  const q: Record<string, unknown> = {
    exec: jest.fn(async () => resolveValue()),
    lean: jest.fn(() => q),
    select: jest.fn(() => q),
    session: jest.fn(() => q),
  };
  return q;
}

function createUsageFixture(options: {
  applications?: Array<{ _id: { cycleId: string | null; versionId: string }; count: number }>;
  cycles?: Array<{
    _id: string;
    deletedAt?: Date | null;
    name?: string;
    pausedForRuleSetEditVersionId?: string | null;
    programId?: string;
    scoringRuleSetVersionHistory?: Array<{ versionId: string }>;
    scoringRuleSetVersionId: string;
    status: string;
  }>;
}) {
  const versionModel = {
    find: jest.fn().mockReturnValue(
      chainQuery(() => [
        {
          _id: 'version-1',
          criteria: [{ _id: 'crit-1', code: 'GPA', name: 'GPA' }],
          versionNumber: 1,
        },
      ]),
    ),
  };
  const evaluationCycleModel = {
    find: jest.fn().mockReturnValue(chainQuery(() => options.cycles ?? [])),
  };
  const applicationModel = {
    aggregate: jest.fn().mockReturnValue({
      exec: jest.fn(async () => options.applications ?? []),
    }),
  };
  const programModel = {
    find: jest
      .fn()
      .mockReturnValue(
        chainQuery(() => [{ _id: 'prog-1', code: 'KSTN', entryCohortCode: 'K68', name: 'SE' }]),
      ),
  };
  const ruleSetModel = {
    find: jest.fn().mockReturnValue(chainQuery(() => [])),
  };

  const service = new VersionUsage(
    versionModel as never,
    evaluationCycleModel as never,
    applicationModel as never,
    programModel as never,
    ruleSetModel as never,
  );
  return { service };
}

describe('VersionUsage active vs ended cycle isolation', () => {
  it('treats a version attached only to ENDED cycles and their applications as not in use', async () => {
    const { service } = createUsageFixture({
      applications: [{ _id: { cycleId: 'cycle-ended', versionId: 'version-1' }, count: 25 }],
      cycles: [
        {
          _id: 'cycle-ended',
          deletedAt: null,
          name: 'Đợt đã kết thúc',
          pausedForRuleSetEditVersionId: null,
          programId: 'prog-1',
          scoringRuleSetVersionHistory: [],
          scoringRuleSetVersionId: 'version-1',
          status: 'ENDED',
        },
      ],
    });

    const usage = await service.getVersionUsage('version-1');

    expect(usage).toEqual({
      activeCycleCount: 0,
      applicationCount: 0,
      endedCycleCount: 1,
      evaluationCycleCount: 0,
      externalRuleSourceReferenceCount: 0,
      isInUse: false,
      pausedForEditCycleCount: 0,
    });
  });

  it('marks DRAFT and IN_PROGRESS non-deleted cycles as in use and counts paused cycles', async () => {
    const { service } = createUsageFixture({
      applications: [
        { _id: { cycleId: 'cycle-active', versionId: 'version-1' }, count: 4 },
        { _id: { cycleId: 'cycle-ended', versionId: 'version-1' }, count: 10 },
      ],
      cycles: [
        {
          _id: 'cycle-active',
          deletedAt: null,
          name: 'Đợt đang diễn ra',
          pausedForRuleSetEditVersionId: 'version-1',
          programId: 'prog-1',
          scoringRuleSetVersionHistory: [],
          scoringRuleSetVersionId: 'version-1',
          status: 'IN_PROGRESS',
        },
        {
          _id: 'cycle-draft',
          deletedAt: null,
          name: 'Đợt nháp',
          pausedForRuleSetEditVersionId: null,
          programId: 'prog-1',
          scoringRuleSetVersionHistory: [],
          scoringRuleSetVersionId: 'version-1',
          status: 'DRAFT',
        },
        {
          _id: 'cycle-ended',
          deletedAt: null,
          name: 'Đợt đã xong',
          pausedForRuleSetEditVersionId: null,
          programId: 'prog-1',
          scoringRuleSetVersionHistory: [],
          scoringRuleSetVersionId: 'version-1',
          status: 'ENDED',
        },
      ],
    });

    const usage = await service.getVersionUsage('version-1');

    expect(usage).toEqual({
      activeCycleCount: 2,
      applicationCount: 4,
      endedCycleCount: 1,
      evaluationCycleCount: 2,
      externalRuleSourceReferenceCount: 0,
      isInUse: true,
      pausedForEditCycleCount: 1,
    });
  });

  it('ignores soft-deleted cycles when computing activeCycleCount and isInUse', async () => {
    const { service } = createUsageFixture({
      applications: [{ _id: { cycleId: 'cycle-deleted', versionId: 'version-1' }, count: 2 }],
      cycles: [
        {
          _id: 'cycle-deleted',
          deletedAt: new Date(),
          name: 'Đợt đã xóa',
          pausedForRuleSetEditVersionId: null,
          programId: 'prog-1',
          scoringRuleSetVersionHistory: [],
          scoringRuleSetVersionId: 'version-1',
          status: 'DRAFT',
        },
      ],
    });

    const usage = await service.getVersionUsage('version-1');

    expect(usage.activeCycleCount).toBe(0);
    expect(usage.applicationCount).toBe(0);
    expect(usage.isInUse).toBe(false);
  });
});
