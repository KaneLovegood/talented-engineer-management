import type { AuthUser } from '../auth/auth.types';
import { REQUIRED_PERMISSIONS_KEY } from '../auth/decorators/permissions.decorator';
import type { AchievementsService } from './achievements.service';
import { ReviewerApplicationsController } from './reviewer-applications.controller';

jest.mock('./achievements.service', () => ({ AchievementsService: class AchievementsService {} }));

describe('ReviewerApplicationsController', () => {
  let controller: ReviewerApplicationsController;
  let service: jest.Mocked<AchievementsService>;

  const user: AuthUser = {
    id: 'user-1',
    name: 'PIC',
    email: 'pic@example.com',
    institutionalCode: 'pic',
    roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
    facultyCodes: [],
    majorCodes: [],
    programIds: [],
    createdAt: null,
  };

  beforeEach(() => {
    service = {
      listApplicationsForReviewer: jest.fn(),
      getApplicationDetails: jest.fn(),
      updateAchievementReviewStatus: jest.fn(),
      updateApplicationStatus: jest.fn(),
    } as unknown as jest.Mocked<AchievementsService>;

    controller = new ReviewerApplicationsController(service);
  });

  it('should list applications', async () => {
    service.listApplicationsForReviewer.mockResolvedValue([]);
    const res = await controller.list(user, 'cycle-1', 'SUBMITTED');
    expect(res).toEqual([]);
    expect(service.listApplicationsForReviewer).toHaveBeenCalledWith(user, {
      cycleId: 'cycle-1',
      status: 'SUBMITTED',
    });
  });

  it('should get application by id', async () => {
    const mockApp = { id: 'app-1', studentId: 'student-1', status: 'SUBMITTED', achievements: [] };
    service.getApplicationDetails.mockResolvedValue(mockApp);
    const res = await controller.getById(user, 'app-1');
    expect(res).toEqual(mockApp);
    expect(service.getApplicationDetails).toHaveBeenCalledWith(user, 'app-1');
  });

  it('should review individual achievement', async () => {
    const mockResult = { achievementId: 'ach-1', status: 'APPROVED', comment: 'Valid' };
    service.updateAchievementReviewStatus.mockResolvedValue(mockResult);
    const res = await controller.reviewAchievement(user, 'app-1', 'ach-1', {
      status: 'APPROVED',
      comment: 'Valid',
    });
    expect(res).toEqual(mockResult);
    expect(service.updateAchievementReviewStatus).toHaveBeenCalledWith(user, 'app-1', 'ach-1', {
      status: 'APPROVED',
      comment: 'Valid',
    });
  });

  it('forwards only the reviewer decision to the service', async () => {
    const mockApp = { id: 'app-1', status: 'APPROVED' };
    service.updateApplicationStatus.mockResolvedValue(mockApp);
    const res = await controller.updateStatus(user, 'app-1', { status: 'APPROVED' });
    expect(res).toEqual(mockApp);
    expect(service.updateApplicationStatus).toHaveBeenCalledWith(user, 'app-1', {
      status: 'APPROVED',
    });
  });

  it('protects endpoints using permission metadata', () => {
    const permsFor = (handler: (...args: unknown[]) => unknown) =>
      Reflect.getMetadata(REQUIRED_PERMISSIONS_KEY, handler);

    expect(permsFor(controller.list)).toEqual(
      expect.arrayContaining([expect.objectContaining({ permission: 'PROGRAM_CYCLE_READ' })]),
    );
    expect(permsFor(controller.getById)).toEqual(
      expect.arrayContaining([expect.objectContaining({ permission: 'PROGRAM_CYCLE_READ' })]),
    );
    expect(permsFor(controller.reviewAchievement)).toEqual(
      expect.arrayContaining([expect.objectContaining({ permission: 'PROGRAM_CYCLE_APPROVE' })]),
    );
    expect(permsFor(controller.updateStatus)).toEqual(
      expect.arrayContaining([expect.objectContaining({ permission: 'PROGRAM_CYCLE_APPROVE' })]),
    );
  });
});
