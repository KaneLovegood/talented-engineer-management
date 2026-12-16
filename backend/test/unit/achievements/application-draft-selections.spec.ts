import type { AchievementsService } from '../../../src/achievements/achievements.service';
import { ApplicationLookupService } from '../../../src/achievements/services/application-lookup.service';
import { createFacadeHarness } from './achievements-facade-test-setup';

jest.mock('uuid', () => ({ v7: () => 'test-uuid-v7' }));
jest.mock('@nestjs/mongoose', () => ({
  InjectConnection: () => () => undefined,
  InjectModel: () => () => undefined,
  Prop: () => () => undefined,
  Schema: () => (target: unknown) => target,
  SchemaFactory: {
    createForClass: () => ({ index: jest.fn() }),
  },
}));

describe('ApplicationDraftService.validateSelections - single declaration per criterion', () => {
  let service: AchievementsService;
  let draftService: any;

  const firstId = '01a08fd3-a8da-7676-b574-d013be2f890a';
  const secondId = '01a08fd3-a8da-7676-b574-d013be2f890b';

  beforeEach(() => {
    const harness = createFacadeHarness();
    service = harness.service;
    draftService = (service as any).applicationDrafts;
    jest
      .spyOn(ApplicationLookupService.prototype as any, 'getCycleCriteria')
      .mockResolvedValue([{ code: 'ENG' }]);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('rejects a criterion selection holding more than one achievement', async () => {
    await expect(
      draftService.validateSelections(
        'student-1',
        { _id: 'cycle-1' },
        {
          selections: [{ achievementIds: [firstId, secondId], criterionCode: 'ENG' }],
        },
      ),
    ).rejects.toMatchObject({
      response: { code: 'CRITERION_SINGLE_DECLARATION_ONLY' },
    });
  });

  it('accepts a criterion selection holding exactly one achievement', async () => {
    draftService.studentAchievementModel = {
      countDocuments: jest.fn().mockResolvedValue(1),
    };

    const result = await draftService.validateSelections(
      'student-1',
      { _id: 'cycle-1' },
      {
        selections: [{ achievementIds: [firstId], criterionCode: 'ENG' }],
      },
    );

    expect(result.selections).toEqual([{ achievementIds: [firstId], criterionCode: 'ENG' }]);
    expect(draftService.studentAchievementModel.countDocuments).toHaveBeenCalledWith({
      _id: { $in: [firstId] },
      studentId: 'student-1',
    });
  });
});
