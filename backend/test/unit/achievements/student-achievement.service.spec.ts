import { StudentAchievementService } from '../../../src/achievements/services/student-achievement.service';
import {
  type AchievementsTestMocks,
  chain,
  createAchievementsMocks,
} from './achievements-test-setup';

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

describe('StudentAchievementService', () => {
  let service: StudentAchievementService;
  let mocks: AchievementsTestMocks;
  let applicationModel: any;
  let session: any;

  beforeEach(() => {
    mocks = createAchievementsMocks();
    ({ applicationModel, session } = mocks);
    service = new StudentAchievementService(
      mocks.studentAchievementModel as never,
      applicationModel as never,
      mocks.fileModel as never,
      mocks.achievementTypeModel as never,
      {} as never,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('review write protection', () => {
    it('does not change a source achievement approved in a submitted application', async () => {
      applicationModel.find.mockReturnValue(
        chain([
          {
            _id: 'app-1',
            attachedAchievements: [
              {
                reviewStatus: 'APPROVED',
                sourceAchievementId: 'achievement-1',
              },
            ],
            status: 'PENDING',
          },
        ]),
      );
      await expect(
        service.assertAchievementLinkedApplicationsWritable('achievement-1', session),
      ).rejects.toMatchObject({ response: { code: 'APPROVED_ACHIEVEMENT_IMMUTABLE' } });
    });
  });
});
