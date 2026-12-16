import { AchievementFileStorageService } from '../../../src/achievements/services/achievement-file-storage.service';
import { type AchievementsTestMocks, createAchievementsMocks } from './achievements-test-setup';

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
  let studentAchievementModel: any;
  let applicationModel: any;
  let fileModel: any;

  beforeEach(() => {
    mocks = createAchievementsMocks();
    ({ studentAchievementModel, applicationModel, fileModel } = mocks);
    service = new AchievementFileStorageService(
      mocks.configService as never,
      mocks.minioStorageService as never,
      mocks.fileModel as never,
      mocks.studentAchievementModel as never,
      mocks.applicationModel as never,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('removeUnreferencedFiles', () => {
    it('keeps a paper file still linked by an application', async () => {
      studentAchievementModel.countDocuments.mockResolvedValue(0);
      applicationModel.countDocuments.mockResolvedValue(1);
      await service.removeUnreferencedFiles(['file-1']);

      expect(fileModel.findById).not.toHaveBeenCalled();
    });
  });
});
