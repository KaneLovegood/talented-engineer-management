import { planPermissionScopes } from '../../../src/migrations/migrate-role-permission-scopes';

describe('role permission scope migration preflight', () => {
  it('backfills legacy-only rows and preserves multi-scope rows', () => {
    expect(
      planPermissionScopes([
        { _id: 'old', scope: 'FACULTY', scopes: [] },
        { _id: 'multi', scope: 'FACULTY', scopes: ['FACULTY', 'MAJOR'] },
        { _id: 'new', scopes: ['OWN'] },
      ]),
    ).toEqual({ invalid: [], toBackfill: 1, toRemoveLegacy: 2 });
  });

  it('rejects a disagreement and a record without any scope', () => {
    expect(
      planPermissionScopes([
        { _id: 'disagreement', scope: 'ALL', scopes: ['OWN'] },
        { _id: 'missing', scopes: [] },
      ]).invalid,
    ).toEqual(['disagreement', 'missing']);
  });
});
