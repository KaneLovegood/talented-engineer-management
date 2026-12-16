import {
  backfillEndedCyclesSnapshotForVersions,
  buildCycleScoringSnapshot,
  resolveCycleScoringContext,
} from '../../../src/scoring/services/cycle-snapshot.util';

function chainQuery<T>(resolveValue: () => T) {
  const q: Record<string, unknown> = {
    exec: jest.fn(async () => resolveValue()),
    lean: jest.fn(() => q),
    select: jest.fn(() => q),
    session: jest.fn(() => q),
  };
  return q;
}

describe('cycle-snapshot.util', () => {
  it('builds a clean snapshot with version criteria, scoringPolicy, and form template', () => {
    const snapshot = buildCycleScoringSnapshot(
      {
        _id: 'rule-set-1',
        applicationFormTemplate: { blocks: [{ id: 'rs-block' }] },
        entryCohortCode: 'K68',
        name: 'Bộ tiêu chí SE K68',
      },
      {
        _id: 'ver-1',
        applicationFormTemplate: { blocks: [{ id: 'ver-block' }] },
        criteria: [{ _id: 'crit-1', code: 'GPA', maxScore: 4, name: 'GPA' }],
        scoringPolicy: 'SUBMITTED_ONLY',
        scoringRuleSetId: 'rule-set-1',
        versionNumber: 2,
      },
    );

    expect(snapshot).toMatchObject({
      applicationFormTemplate: { blocks: [{ id: 'ver-block' }] },
      capturedAt: expect.any(Date),
      entryCohortCode: 'K68',
      ruleSetName: 'Bộ tiêu chí SE K68',
      scoringPolicy: 'SUBMITTED_ONLY',
      scoringRuleSetId: 'rule-set-1',
      versionId: 'ver-1',
      versionNumber: 2,
    });
    expect(snapshot.criteria).toEqual([
      expect.objectContaining({ _id: 'crit-1', code: 'GPA', scoringRuleSetVersionId: 'ver-1' }),
    ]);
  });

  it('resolves criteria and metadata from cycle snapshot without hitting DB when snapshot exists', async () => {
    const ruleSetVersionModel = { findById: jest.fn() };
    const ruleSetModel = { findById: jest.fn() };

    const resolved = await resolveCycleScoringContext(
      {
        _id: 'cycle-1',
        scoringRuleSetSnapshot: {
          applicationFormTemplate: { blocks: [{ id: 'snap-block' }] },
          capturedAt: new Date(),
          criteria: [{ _id: 'crit-1', code: 'GPA', name: 'GPA' }],
          entryCohortCode: 'K68',
          ruleSetName: 'Snapshot Name',
          scoringPolicy: 'SUBMITTED_ONLY',
          scoringRuleSetId: 'rule-set-1',
          versionId: 'ver-deleted',
          versionNumber: 1,
        },
        scoringRuleSetVersionId: 'ver-deleted',
      },
      { ruleSetModel: ruleSetModel as never, ruleSetVersionModel: ruleSetVersionModel as never },
    );

    expect(resolved.source).toBe('snapshot');
    expect(resolved.ruleSetName).toBe('Snapshot Name');
    expect(resolved.scoringPolicy).toBe('SUBMITTED_ONLY');
    expect(resolved.criteria).toEqual([{ _id: 'crit-1', code: 'GPA', name: 'GPA' }]);
    expect(ruleSetVersionModel.findById).not.toHaveBeenCalled();
    expect(ruleSetModel.findById).not.toHaveBeenCalled();
  });

  it('falls back to live version when cycle snapshot is missing', async () => {
    const ruleSetVersionModel = {
      findById: jest.fn().mockReturnValue(
        chainQuery(() => ({
          _id: 'ver-1',
          applicationFormTemplate: { blocks: [{ id: 'live-block' }] },
          criteria: [{ _id: 'crit-2', code: 'ENG', name: 'Tiếng Anh' }],
          scoringPolicy: 'LEGACY',
          scoringRuleSetId: 'rs-1',
          versionNumber: 1,
        })),
      ),
    };
    const ruleSetModel = {
      findById: jest.fn().mockReturnValue(
        chainQuery(() => ({
          _id: 'rs-1',
          entryCohortCode: 'K68',
          name: 'Bộ tiêu chí Live',
        })),
      ),
    };

    const resolved = await resolveCycleScoringContext(
      { _id: 'cycle-2', scoringRuleSetSnapshot: null, scoringRuleSetVersionId: 'ver-1' },
      { ruleSetModel: ruleSetModel as never, ruleSetVersionModel: ruleSetVersionModel as never },
    );

    expect(resolved.source).toBe('live');
    expect(resolved.ruleSetName).toBe('Bộ tiêu chí Live');
    expect(resolved.scoringPolicy).toBe('LEGACY');
    expect(resolved.criteria).toEqual([
      expect.objectContaining({ _id: 'crit-2', code: 'ENG', scoringRuleSetVersionId: 'ver-1' }),
    ]);
  });

  it('backfills snapshots only for ENDED cycles missing scoringRuleSetSnapshot', async () => {
    const cycleModel = {
      find: jest.fn().mockReturnValue(
        chainQuery(() => [
          {
            _id: 'cycle-ended-missing',
            applicationFormTemplate: null,
            scoringRuleSetSnapshot: null,
            scoringRuleSetVersionId: 'ver-1',
            status: 'ENDED',
          },
        ]),
      ),
      updateOne: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
    };
    const ruleSetVersionModel = {
      find: jest.fn().mockReturnValue(
        chainQuery(() => [
          {
            _id: 'ver-1',
            applicationFormTemplate: { blocks: [{ id: 'form-1' }] },
            criteria: [{ _id: 'c1', code: 'GPA', name: 'GPA' }],
            scoringPolicy: 'SUBMITTED_ONLY',
            scoringRuleSetId: 'rs-1',
            versionNumber: 1,
          },
        ]),
      ),
    };
    const ruleSetModel = {
      find: jest.fn().mockReturnValue(
        chainQuery(() => [
          {
            _id: 'rs-1',
            applicationFormTemplate: null,
            entryCohortCode: 'K68',
            name: 'Bộ SE',
          },
        ]),
      ),
    };
    const session = {} as never;

    const count = await backfillEndedCyclesSnapshotForVersions(
      ['ver-1'],
      {
        cycleModel: cycleModel as never,
        ruleSetModel: ruleSetModel as never,
        ruleSetVersionModel: ruleSetVersionModel as never,
      },
      session,
    );

    expect(count).toBe(1);
    expect(cycleModel.find).toHaveBeenCalledWith({
      scoringRuleSetVersionId: { $in: ['ver-1'] },
      status: 'ENDED',
      $or: [{ scoringRuleSetSnapshot: null }, { scoringRuleSetSnapshot: { $exists: false } }],
    });
    expect(cycleModel.updateOne).toHaveBeenCalledWith(
      { _id: 'cycle-ended-missing' },
      {
        $set: expect.objectContaining({
          applicationFormTemplate: { blocks: [{ id: 'form-1' }] },
          scoringRuleSetSnapshot: expect.objectContaining({
            ruleSetName: 'Bộ SE',
            versionId: 'ver-1',
          }),
        }),
      },
      { session },
    );
  });
});
