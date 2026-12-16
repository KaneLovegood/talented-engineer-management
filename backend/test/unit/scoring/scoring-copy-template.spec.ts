import type { AuthUser } from '../../../src/auth/auth.types';
import { CriteriaWrite } from '../../../src/scoring/services/scoring-criteria-write';

jest.mock('uuid', () => ({ v7: () => 'generated-id' }));

function fixture(template: Record<string, unknown> | null = { blocks: [{ content: '{{GPA}}' }] }) {
  const sourceCriteria = [
    { _id: 'source-1', code: 'GPA', scoringRuleSetVersionId: 'source-version' },
    { _id: 'source-2', code: 'ENGLISH', scoringRuleSetVersionId: 'source-version' },
  ];
  const copied: Array<{ id: string; code: string }> = [];
  const targetVersion = {
    _id: 'target-version',
    criteria: [] as Array<{ _id: string; code: string }>,
    scoringRuleSetId: 'target-set',
    status: 'DRAFT',
  };
  const target = { applicationFormTemplate: { blocks: [{ content: 'Old form' }] } };
  const source = { _id: 'source-set', applicationFormTemplate: template };
  function query(value: unknown) {
    return {
      exec: async () => value,
      lean() {
        return this;
      },
      select() {
        return this;
      },
      session() {
        return this;
      },
    };
  }
  const session = {
    endSession: jest.fn(),
    withTransaction: async (work: () => Promise<void>) => {
      const previousTemplate = structuredClone(target.applicationFormTemplate);
      try {
        await work();
      } catch (error) {
        copied.length = 0;
        target.applicationFormTemplate = previousTemplate;
        throw error;
      }
    },
  };
  const access = {
    requireEditableVersion: jest.fn().mockResolvedValue(targetVersion),
  };
  const reusable = {
    requireReusableSourceVersion: jest
      .fn()
      .mockResolvedValue({ _id: 'source-version', scoringRuleSetId: 'source-set' }),
    requireReusableSource: jest.fn().mockResolvedValue(source),
  };
  const audit = { createAudit: jest.fn().mockResolvedValue(undefined) };
  const service: CriteriaWrite = Reflect.construct(CriteriaWrite, [
    { startSession: async () => session },
    {
      find: (filter: { 'criteria._id'?: { $in: string[] } }) =>
        query(
          filter['criteria._id']
            ? [
                {
                  _id: 'source-version',
                  criteria: sourceCriteria.filter((item) =>
                    filter['criteria._id']!.$in.includes(item._id),
                  ),
                },
              ]
            : [],
        ),
      findById: (id: string) =>
        query(
          id === 'source-version'
            ? { _id: 'source-version', criteria: sourceCriteria }
            : targetVersion,
        ),
    },
    access,
    {},
    {},
    reusable,
    {
      createCriterionSnapshot: async (item: { _id: string; code: string }) => {
        const id = `copy-${item._id}`;
        copied.push({ id, code: item.code });
        return id;
      },
    },
    audit,
    { touchVersion: jest.fn(), listCriteria: async () => copied },
    {
      updateOne: async (_filter: unknown, update: { $set: typeof target }) => {
        target.applicationFormTemplate = structuredClone(update.$set.applicationFormTemplate);
      },
    },
  ]);
  const copy = (ids: string[], options = {}) =>
    Reflect.apply(service.copyCriteria, service, [
      {} as AuthUser,
      'target-version',
      ids,
      options,
    ]) as Promise<unknown>;
  return { access, audit, copy, copied, reusable, source, sourceCriteria, target, targetVersion };
}

describe('Copy criteria with the application form template', () => {
  it('copies the complete source even when it exceeds the manual selection limit', async () => {
    const f = fixture();
    for (let index = 3; index <= 125; index++) {
      f.sourceCriteria.push({
        _id: `source-${index}`,
        code: `CODE_${index}`,
        scoringRuleSetVersionId: 'source-version',
      });
    }
    await f.copy([], { copyFormTemplate: true, sourceVersionId: 'source-version' });
    expect(f.copied).toHaveLength(125);
    expect(f.copied[124].code).toBe('CODE_125');
  });

  it('rejects an empty manual selection', async () => {
    const f = fixture();
    await expect(f.copy([])).rejects.toThrow();
    expect(f.copied).toEqual([]);
  });

  it('copies every source criterion even when only one ID was selected', async () => {
    const f = fixture();
    await f.copy(['source-1'], { copyFormTemplate: true, sourceVersionId: 'source-version' });
    expect(f.copied.map((item) => item.code)).toEqual(['GPA', 'ENGLISH']);
    expect(f.target.applicationFormTemplate).toEqual({ blocks: [{ content: '{{GPA}}' }] });
    f.target.applicationFormTemplate.blocks[0].content = 'Edited copy';
    expect(f.source.applicationFormTemplate).toEqual({ blocks: [{ content: '{{GPA}}' }] });
  });

  it('keeps the target form when copying selected criteria without the option', async () => {
    const f = fixture();
    await f.copy(['source-1']);
    expect(f.copied.map((item) => item.code)).toEqual(['GPA']);
    expect(f.target.applicationFormTemplate.blocks[0].content).toBe('Old form');
  });

  it('restores the source bindings when the draft already has the complete criteria set', async () => {
    const form = { blocks: [{ content: '{{criterion:GPA}} {{criterion:ENGLISH}}' }] };
    const f = fixture(form);
    const previousCriteria = [
      { _id: 'existing-gpa', code: 'GPA' },
      { _id: 'existing-english', code: 'ENGLISH' },
    ];
    f.targetVersion.criteria = structuredClone(previousCriteria);

    await expect(
      f.copy([], { copyFormTemplate: true, sourceVersionId: 'source-version' }),
    ).resolves.toEqual([]);
    expect(f.targetVersion.criteria).toEqual(previousCriteria);
    expect(f.copied).toEqual([]);
    expect(f.target.applicationFormTemplate).toEqual(form);
  });

  it('rejects partial overlap when copying the full source with its form', async () => {
    const f = fixture();
    f.targetVersion.criteria = [{ _id: 'existing-gpa', code: 'GPA' }];
    await expect(
      f.copy([], { copyFormTemplate: true, sourceVersionId: 'source-version' }),
    ).rejects.toThrow('đã tồn tại');
    expect(f.copied).toEqual([]);
    expect(f.target.applicationFormTemplate.blocks[0].content).toBe('Old form');
  });

  it('rejects template copying without an explicit source version', async () => {
    const f = fixture();
    await expect(f.copy(['source-1'], { copyFormTemplate: true })).rejects.toThrow();
    expect(f.copied).toEqual([]);
  });

  it('rejects template copying when the source has no saved template', async () => {
    const f = fixture(null);
    await expect(
      f.copy(['source-1'], { copyFormTemplate: true, sourceVersionId: 'source-version' }),
    ).rejects.toThrow();
    expect(f.copied).toEqual([]);
  });

  it('rolls back the criteria and template together if auditing fails', async () => {
    const f = fixture();
    f.audit.createAudit.mockRejectedValue(new Error('Audit unavailable'));
    await expect(
      f.copy(['source-1'], { copyFormTemplate: true, sourceVersionId: 'source-version' }),
    ).rejects.toThrow('Audit unavailable');
    expect(f.copied).toEqual([]);
    expect(f.target.applicationFormTemplate.blocks[0].content).toBe('Old form');
  });

  it('checks source access before copying the form or criteria', async () => {
    const f = fixture();
    f.reusable.requireReusableSourceVersion.mockRejectedValue(new Error('Forbidden source'));
    await expect(
      f.copy([], { copyFormTemplate: true, sourceVersionId: 'source-version' }),
    ).rejects.toThrow('Forbidden source');
    expect(f.copied).toEqual([]);
  });
});
