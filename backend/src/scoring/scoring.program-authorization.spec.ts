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

describe('ScoringService Program authorization', () => {
  it('allows only rule sets linked through an assigned Program UUID', async () => {
    const programId = '01991f90-5f6b-7000-8000-000000000001';
    const query = (result: unknown) => ({
      exec: jest.fn().mockResolvedValue(result),
      lean: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
    });
    const versionModel = {
      find: jest.fn().mockReturnValue(query([{ scoringRuleSetId: 'rule-set-1' }])),
    };
    const programVersionModel = {
      find: jest
        .fn()
        .mockReturnValue(query([{ scoringRuleSetVersionIds: ['rule-set-version-1'] }])),
    };
    const service = new ScoringService(
      {} as never,
      {} as never,
      versionModel as never,
      {} as never,
      {} as never,
      {} as never,
      programVersionModel as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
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
      programId: 'K18',
    };
    const access = service as unknown as {
      canManageRuleSet(actor: AuthUser, target: typeof ruleSet, linkedIds: Set<string>): boolean;
      getProgramLinkedRuleSetIds(actor: AuthUser): Promise<Set<string>>;
    };

    const linkedIds = await access.getProgramLinkedRuleSetIds(user);

    expect(programVersionModel.find).toHaveBeenCalledWith({ programId: { $in: [programId] } });
    expect(access.canManageRuleSet(user, ruleSet, linkedIds)).toBe(true);
    expect(access.canManageRuleSet(user, { ...ruleSet, _id: 'rule-set-2' }, linkedIds)).toBe(false);
  });
});
