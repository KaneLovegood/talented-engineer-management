import { ConflictException } from '@nestjs/common';

import type { AuthUser } from '../../../src/auth/auth.types';
import { PublicationScope } from '../../../src/scoring/schemas/scoring-set.schema';
import { ScoringService } from '../../../src/scoring/scoring.service';
import type { RuleSetPermissionTarget } from '../../../src/scoring/services/scoring-access-scope';
import type { UserOrganizationScope } from '../../../src/scoring/services/scoring-publication-scope';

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

describe('ScoringService Program authorization', () => {
  it('does not reclassify an already classified rule set', async () => {
    const query = (result: unknown) => ({
      exec: jest.fn().mockResolvedValue(result),
      lean: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
    });
    const service = new ScoringService(
      {} as never,
      {} as never,
      {
        find: jest.fn().mockReturnValue(query([{ status: 'PUBLISHED', versionNumber: 1 }])),
      } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    jest.spyOn(service as any, 'requireOwnedRuleSet').mockResolvedValue({
      templateKind: 'ADMISSION',
    });

    await expect(
      service.updateRuleSet(
        {
          createdAt: null,
          email: 'major-head@example.edu.vn',
          facultyCodes: [],
          id: 'major-head-1',
          institutionalCode: 'major-head-1',
          majorCodes: ['SE'],
          name: 'Major Head',
          programIds: [],
          roleCodes: ['MAJOR_HEAD'],
        },
        'rule-set-1',
        { templateKind: 'PROMOTION' },
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('allows program-linked visibility without implicit edit bypass and excludes canAnyone* from scope filter', async () => {
    const programId = '01991f90-5f6b-7000-8000-000000000001';
    const query = (result: unknown) => ({
      exec: jest.fn().mockResolvedValue(result),
      lean: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
    });
    const versionModel = {
      find: jest.fn().mockReturnValue(query([{ scoringRuleSetId: 'rule-set-1' }])),
    };
    const programModel = {
      find: jest.fn().mockReturnValue(query([])),
    };
    const facultyModel = {
      find: jest.fn().mockReturnValue(query([])),
    };
    const cycleModel = {
      find: jest.fn().mockReturnValue(query([{ scoringRuleSetVersionId: 'rule-set-version-1' }])),
    };
    const service = new ScoringService(
      {} as never,
      {} as never,
      versionModel as never,
      {} as never,
      programModel as never,
      facultyModel as never,
      cycleModel as never,
      {} as never,
      {} as never,
      {} as never,
    );
    const user: AuthUser = {
      createdAt: null,
      email: 'coordinator@example.edu.vn',
      facultyCodes: [],
      id: 'coordinator-1',
      institutionalCode: 'coordinator-1',
      majorCodes: [],
      name: 'Coordinator',
      programIds: [programId],
      roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
    };
    const ruleSet = {
      _id: 'rule-set-1',
      allowedCoordinatorIds: [],
      majorCode: 'SE',
      ownerMajorHeadId: 'major-head-1',
      entryCohortCode: 'K18',
    };
    const access = service as unknown as {
      canManageRuleSet(
        actor: AuthUser,
        target: RuleSetPermissionTarget,
        userOrgScope?: UserOrganizationScope,
      ): boolean;
      getProgramLinkedRuleSetIds(actor: AuthUser): Promise<Set<string>>;
    };

    const linkedIds = await access.getProgramLinkedRuleSetIds(user);

    expect(cycleModel.find).toHaveBeenCalledWith({ programId: { $in: [programId] } });
    expect(linkedIds).toEqual(new Set(['rule-set-1']));
    expect(access.canManageRuleSet(user, ruleSet)).toBe(false);

    const editorRuleSet = { ...ruleSet, editorCodes: ['coordinator-1'] };
    expect(access.canManageRuleSet(user, editorRuleSet)).toBe(true);

    const sectorAnyoneEditRuleSet = {
      ...ruleSet,
      publicationScope: PublicationScope.SECTOR,
      canAnyoneEdit: true,
    };
    expect(
      access.canManageRuleSet(user, sectorAnyoneEditRuleSet, {
        departmentNames: [],
        facultyCodes: ['FIT'],
        majorCodes: ['SE'],
      }),
    ).toBe(true);
    expect(
      access.canManageRuleSet(user, sectorAnyoneEditRuleSet, {
        departmentNames: [],
        facultyCodes: ['EE'],
        majorCodes: ['EE'],
      }),
    ).toBe(false);

    const scopeFilter = await (
      service as unknown as {
        accessScope: {
          getRuleSetScopeFilter(actor: AuthUser): Promise<{ $or: Array<Record<string, unknown>> }>;
        };
      }
    ).accessScope.getRuleSetScopeFilter(user);

    expect(scopeFilter.$or).toContainEqual({ _id: { $in: ['rule-set-1'] } });
    expect(scopeFilter.$or).not.toContainEqual({ canAnyoneComment: true });
    expect(scopeFilter.$or).not.toContainEqual({ canAnyoneEdit: true });
  });
});
