import { type AchievementsTestMocks, createAchievementsMocks } from './achievements-test-setup';
import { AchievementFileStorageService } from './services/achievement-file-storage.service';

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

describe('AchievementFileStorageService', () => {
  let service: AchievementFileStorageService;
  let mocks: AchievementsTestMocks;
  let achievementFileModel: any;
  let applicationModel: any;
  let fileModel: any;

  beforeEach(() => {
    mocks = createAchievementsMocks();
    ({ achievementFileModel, applicationModel, fileModel } = mocks);
    service = new AchievementFileStorageService(
      mocks.configService as never,
      mocks.minioStorageService as never,
      mocks.fileModel as never,
      mocks.achievementFileModel as never,
      mocks.applicationModel as never,
      mocks.applicationAchievementModel as never,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('removeUnreferencedFiles', () => {
    it('keeps a paper file still linked by an application', async () => {
      achievementFileModel.countDocuments.mockResolvedValue(0);
      applicationModel.countDocuments.mockResolvedValue(1);
      await service.removeUnreferencedFiles(['file-1']);

      expect(fileModel.findById).not.toHaveBeenCalled();
    });
  });
});
