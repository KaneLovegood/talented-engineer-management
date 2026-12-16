import type { Model } from 'mongoose';

import type { EvaluationCycleDocument } from '../../../../src/achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../../../../src/auth/auth.types';
import {
  BoundedTtlCache,
  buildScopeCacheKey,
} from '../../../../src/cycles/services/creation-programs-cache.util';
import type { CycleAccess } from '../../../../src/cycles/services/cycle-access';
import type { CycleCriteriaScope } from '../../../../src/cycles/services/cycle-criteria-scope';
import { CycleQueries } from '../../../../src/cycles/services/cycle-queries';
import {
  buildVietnameseSearchFilter,
  normalizeVietnameseSearchCacheKey,
} from '../../../../src/cycles/services/vietnamese-search.util';
import type { ProgramsService } from '../../../../src/programs/programs.service';
import type { ProgramDocument } from '../../../../src/programs/schemas/program.schema';
import type { ScoringRuleSetDocument } from '../../../../src/scoring/schemas/scoring-set.schema';
import type { ScoringRuleSetVersionDocument } from '../../../../src/scoring/schemas/scoring-set-version.schema';

interface MockProgramRow {
  _id: string;
  code: string;
  entryCohortCode: string;
  facultyCode: string;
  majorCode: string;
  name: string;
  talentedEngineerYear?: number;
}

function createAuthUser(overrides: Partial<AuthUser>): AuthUser {
  return {
    createdAt: null,
    email: 'user@example.com',
    facultyCodes: [],
    id: 'user-1',
    institutionalCode: 'u01',
    majorCodes: [],
    name: 'Test User',
    programIds: [],
    roleCodes: ['MAJOR_HEAD'],
    ...overrides,
  };
}

function createMockCycleQueries() {
  const aggregateExec = jest.fn();
  const distinctExec = jest.fn();
  const aggregate = jest.fn().mockReturnValue({ exec: aggregateExec });
  const distinct = jest.fn().mockReturnValue({ exec: distinctExec });
  const buildScopeFilter = jest.fn((user: AuthUser): Record<string, unknown> => {
    if (user.roleCodes.includes('MAJOR_HEAD')) {
      return { majorCode: { $in: user.majorCodes } };
    }
    if (user.roleCodes.includes('FACULTY_ADMINISTRATOR')) {
      return { facultyCode: { $in: user.facultyCodes } };
    }
    return {};
  });

  const cycleQueries = new CycleQueries(
    {} as unknown as Model<EvaluationCycleDocument>,
    { aggregate, distinct } as unknown as Model<ProgramDocument>,
    {} as unknown as Model<ScoringRuleSetDocument>,
    {} as unknown as Model<ScoringRuleSetVersionDocument>,
    { buildScopeFilter } as unknown as ProgramsService,
    {} as unknown as CycleCriteriaScope,
    {} as unknown as CycleAccess,
  );

  return { aggregate, aggregateExec, buildScopeFilter, cycleQueries, distinct, distinctExec };
}

describe('buildScopeCacheKey', () => {
  it('distinguishes nested $in values for MAJOR_HEAD scopes', () => {
    const ktpmKey = buildScopeCacheKey({ majorCode: { $in: ['KTPM'] } });
    const khmtKey = buildScopeCacheKey({ majorCode: { $in: ['KHMT'] } });

    expect(ktpmKey).not.toBe(khmtKey);
    expect(ktpmKey).toContain('KTPM');
    expect(khmtKey).toContain('KHMT');
  });

  it('distinguishes nested $in values for FACULTY_ADMINISTRATOR scopes', () => {
    const fitKey = buildScopeCacheKey({ facultyCode: { $in: ['FIT'] } });
    const feeKey = buildScopeCacheKey({ facultyCode: { $in: ['FEE'] } });

    expect(fitKey).not.toBe(feeKey);
    expect(fitKey).toContain('FIT');
    expect(feeKey).toContain('FEE');
  });

  it('distinguishes nested $or coordinator scopes', () => {
    const coordinatorA = buildScopeCacheKey({
      $or: [{ majorCode: { $in: ['KTPM'] } }, { _id: { $in: ['prog-1'] } }],
    });
    const coordinatorB = buildScopeCacheKey({
      $or: [{ majorCode: { $in: ['KHMT'] } }, { _id: { $in: ['prog-2'] } }],
    });

    expect(coordinatorA).not.toBe(coordinatorB);
  });

  it('produces identical keys regardless of property insertion order or $in string array order', () => {
    const first = buildScopeCacheKey({
      facultyCode: { $in: ['FIT', 'FEE'] },
      majorCode: { $in: ['KHMT', 'KTPM'] },
    });
    const second = buildScopeCacheKey({
      majorCode: { $in: ['KTPM', 'KHMT'] },
      facultyCode: { $in: ['FEE', 'FIT'] },
    });

    expect(first).toBe(second);
  });
});

describe('BoundedTtlCache', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns cached values before TTL expiry and evicts expired entries afterwards', () => {
    let now = 1_000;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    const cache = new BoundedTtlCache<string>(5_000, 10);

    cache.set('k1', 'v1');
    expect(cache.get('k1')).toBe('v1');

    now = 5_999;
    expect(cache.get('k1')).toBe('v1');

    now = 6_000;
    expect(cache.get('k1')).toBeUndefined();
  });

  it('purges expired entries before evicting the oldest active entry at capacity', () => {
    let now = 1_000;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    const cache = new BoundedTtlCache<string>(1_000, 2);

    cache.set('old-expired', 'a');
    now = 1_500;
    cache.set('still-fresh', 'b');

    now = 2_100;
    cache.set('new-entry', 'c');

    expect(cache.get('old-expired')).toBeUndefined();
    expect(cache.get('still-fresh')).toBe('b');
    expect(cache.get('new-entry')).toBe('c');

    cache.set('overflow-entry', 'd');
    expect(cache.get('still-fresh')).toBeUndefined();
    expect(cache.get('new-entry')).toBe('c');
    expect(cache.get('overflow-entry')).toBe('d');
  });
});

describe('normalizeVietnameseSearchCacheKey', () => {
  it('normalizes accents, whitespace, and duplicate tokens consistently with buildVietnameseSearchFilter', () => {
    const accented = '  Kỹ   thuật phần   Mềm kỹ ĐHBK  ';
    const plain = 'ky thuat phan mem dhbk';

    expect(normalizeVietnameseSearchCacheKey(accented)).toBe('ky thuat phan mem dhbk');
    expect(normalizeVietnameseSearchCacheKey(plain)).toBe('ky thuat phan mem dhbk');
    expect(buildVietnameseSearchFilter(accented, ['name'])).toEqual(
      buildVietnameseSearchFilter(plain, ['name']),
    );
  });

  it('caps query length and token count to keep cache keys bounded', () => {
    const manyTokens = 't1 t2 t3 t4 t5 t6 t7 t8';
    expect(normalizeVietnameseSearchCacheKey(manyTokens)).toBe('t1 t2 t3 t4 t5 t6');

    const longString = `${'a'.repeat(78)} bcdefgh`;
    expect(normalizeVietnameseSearchCacheKey(longString).length).toBeLessThanOrEqual(80);
  });
});

describe('CycleQueries.getCreationPrograms caching', () => {
  it('isolates cached pages and cohorts between users with different MAJOR_HEAD scopes', async () => {
    const { aggregate, aggregateExec, cycleQueries, distinct, distinctExec } =
      createMockCycleQueries();

    const ktpmProgram: MockProgramRow = {
      _id: 'prog-ktpm',
      code: 'KTPM-K21',
      entryCohortCode: 'K21',
      facultyCode: 'FIT',
      majorCode: 'KTPM',
      name: 'Kỹ thuật phần mềm K21',
      talentedEngineerYear: 1,
    };
    const khmtProgram: MockProgramRow = {
      _id: 'prog-khmt',
      code: 'KHMT-K22',
      entryCohortCode: 'K22',
      facultyCode: 'FIT',
      majorCode: 'KHMT',
      name: 'Khoa học máy tính K22',
      talentedEngineerYear: 1,
    };

    aggregateExec
      .mockResolvedValueOnce([{ items: [ktpmProgram], meta: [{ total: 1 }] }])
      .mockResolvedValueOnce([{ items: [khmtProgram], meta: [{ total: 1 }] }]);
    distinctExec.mockResolvedValueOnce(['K21']).mockResolvedValueOnce(['K22']);

    const ktpmUser = createAuthUser({ id: 'u-ktpm', majorCodes: ['KTPM'] });
    const khmtUser = createAuthUser({ id: 'u-khmt', majorCodes: ['KHMT'] });

    const ktpmResult = await cycleQueries.getCreationPrograms(ktpmUser, { limit: 8, page: 1 });
    const khmtResult = await cycleQueries.getCreationPrograms(khmtUser, { limit: 8, page: 1 });

    expect(aggregate).toHaveBeenCalledTimes(2);
    expect(distinct).toHaveBeenCalledTimes(2);
    expect(ktpmResult.items.map((item) => item.id)).toEqual(['prog-ktpm']);
    expect(ktpmResult.availableCohorts).toEqual(['K21']);
    expect(khmtResult.items.map((item) => item.id)).toEqual(['prog-khmt']);
    expect(khmtResult.availableCohorts).toEqual(['K22']);
  });

  it('reuses cached page when equivalent Vietnamese accented/spaced query is repeated', async () => {
    const { aggregate, aggregateExec, cycleQueries, distinctExec } = createMockCycleQueries();

    const ktpmProgram: MockProgramRow = {
      _id: 'prog-ktpm',
      code: 'KTPM-K21',
      entryCohortCode: 'K21',
      facultyCode: 'FIT',
      majorCode: 'KTPM',
      name: 'Kỹ thuật phần mềm K21',
      talentedEngineerYear: 1,
    };

    aggregateExec.mockResolvedValueOnce([{ items: [ktpmProgram], meta: [{ total: 1 }] }]);
    distinctExec.mockResolvedValueOnce(['K21']);

    const ktpmUser = createAuthUser({ id: 'u-ktpm', majorCodes: ['KTPM'] });

    const first = await cycleQueries.getCreationPrograms(ktpmUser, {
      limit: 8,
      page: 1,
      q: 'ky thuat phan mem',
    });
    const second = await cycleQueries.getCreationPrograms(ktpmUser, {
      limit: 8,
      page: 1,
      q: 'Kỹ thuật   phần mềm',
    });

    expect(aggregate).toHaveBeenCalledTimes(1);
    expect(second).toEqual(first);
  });
});
