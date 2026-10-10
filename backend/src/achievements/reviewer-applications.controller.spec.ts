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
      getReviewerApplicationStats: jest.fn(),
      getApplicationDetails: jest.fn(),
      getApplicationRevision: jest.fn(),
      updateAchievementReviewStatus: jest.fn(),
      updateApplicationStatus: jest.fn(),
      confirmApplicationOutcome: jest.fn(),
      undoApplicationTransition: jest.fn(),
    } as unknown as jest.Mocked<AchievementsService>;

    controller = new ReviewerApplicationsController(service);
  });

  it('should list applications', async () => {
    service.listApplicationsForReviewer.mockResolvedValue([]);
    const res = await controller.list(user, 'cycle-1', 'PENDING');
    expect(res).toEqual([]);
    expect(service.listApplicationsForReviewer).toHaveBeenCalledWith(user, {
      criterionCode: undefined,
      criterionStatus: undefined,
      cursor: undefined,
      cycleId: 'cycle-1',
      decisionGroup: undefined,
      limit: undefined,
      order: undefined,
      programId: undefined,
      q: undefined,
      sortBy: undefined,
      status: 'PENDING',
      submissionMethod: undefined,
    });
  });

  it('should forward filter/sort/pagination params', async () => {
    service.listApplicationsForReviewer.mockResolvedValue({
      hasMore: false,
      items: [],
      nextCursor: null,
      total: 0,
    });
    const res = await controller.list(
      user,
      'cycle-1',
      undefined,
      undefined,
      'khang',
      'ONLINE',
      'name',
      'asc',
      '20',
      'cursor-1',
      'PENDING',
    );
    expect(res).toEqual({ hasMore: false, items: [], nextCursor: null, total: 0 });
    expect(service.listApplicationsForReviewer).toHaveBeenCalledWith(user, {
      criterionCode: undefined,
      criterionStatus: undefined,
      cursor: 'cursor-1',
      cycleId: 'cycle-1',
      decisionGroup: 'PENDING',
      limit: 20,
      order: 'asc',
      programId: undefined,
      q: 'khang',
      sortBy: 'name',
      status: undefined,
      submissionMethod: 'ONLINE',
    });
  });

  it('should forward criterion filter/sort params', async () => {
    service.listApplicationsForReviewer.mockResolvedValue({
      hasMore: false,
      items: [],
      nextCursor: null,
      total: 0,
    });
    await controller.list(
      user,
      'cycle-1',
      undefined,
      undefined,
      undefined,
      undefined,
      'criterionScore',
      'desc',
      '50',
      undefined,
      'PENDING',
      'GPA',
      'APPROVED',
    );
    expect(service.listApplicationsForReviewer).toHaveBeenCalledWith(user, {
      criterionCode: 'GPA',
      criterionStatus: 'APPROVED',
      cursor: undefined,
      cycleId: 'cycle-1',
      decisionGroup: 'PENDING',
      limit: 50,
      order: 'desc',
      programId: undefined,
      q: undefined,
      sortBy: 'criterionScore',
      status: undefined,
      submissionMethod: undefined,
    });
  });

  it('should return reviewer application stats', async () => {
    service.getReviewerApplicationStats.mockResolvedValue({ byCycle: [], byStatus: {}, total: 0 });
    const res = await controller.getStats(user, 'cycle-1', undefined);
    expect(res).toEqual({ byCycle: [], byStatus: {}, total: 0 });
    expect(service.getReviewerApplicationStats).toHaveBeenCalledWith(user, {
      cycleId: 'cycle-1',
      programId: undefined,
    });
  });

  it('should get application by id', async () => {
    const mockApp = { id: 'app-1', studentId: 'student-1', status: 'PENDING', achievements: [] };
    service.getApplicationDetails.mockResolvedValue(mockApp);
    const res = await controller.getById(user, 'app-1');
    expect(res).toEqual(mockApp);
    expect(service.getApplicationDetails).toHaveBeenCalledWith(user, 'app-1');
  });

  it('should get application revision with the same read permission as detail', async () => {
    const mockRevision = {
      reviewRevision: 2,
      submissionRevision: 3,
      submittedAt: '2026-10-10T00:00:00.000Z',
    };
    service.getApplicationRevision.mockResolvedValue(mockRevision);
    const res = await controller.getRevision(user, 'app-1');
    expect(res).toEqual(mockRevision);
    expect(service.getApplicationRevision).toHaveBeenCalledWith(user, 'app-1');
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

  it('forwards confirmation and undo requests to the service', async () => {
    service.confirmApplicationOutcome.mockResolvedValue({ id: 'app-1', status: 'CLASS_ASSIGNED' });
    await expect(controller.confirmOutcome(user, 'app-1')).resolves.toEqual({
      id: 'app-1',
      status: 'CLASS_ASSIGNED',
    });
    expect(service.confirmApplicationOutcome).toHaveBeenCalledWith(user, 'app-1');

    service.undoApplicationTransition.mockResolvedValue({ id: 'app-1', status: 'APPROVED' });
    await expect(
      controller.undoTransition(user, 'app-1', { transitionId: 'transition-1' }),
    ).resolves.toEqual({ id: 'app-1', status: 'APPROVED' });
    expect(service.undoApplicationTransition).toHaveBeenCalledWith(user, 'app-1', {
      transitionId: 'transition-1',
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
    expect(permsFor(controller.getRevision)).toEqual(
      expect.arrayContaining([expect.objectContaining({ permission: 'PROGRAM_CYCLE_READ' })]),
    );
    expect(permsFor(controller.reviewAchievement)).toEqual(
      expect.arrayContaining([expect.objectContaining({ permission: 'PROGRAM_CYCLE_APPROVE' })]),
    );
    expect(permsFor(controller.updateStatus)).toEqual(
      expect.arrayContaining([expect.objectContaining({ permission: 'PROGRAM_CYCLE_APPROVE' })]),
    );
    expect(permsFor(controller.confirmOutcome)).toEqual(
      expect.arrayContaining([expect.objectContaining({ permission: 'PROGRAM_CYCLE_APPROVE' })]),
    );
    expect(permsFor(controller.undoTransition)).toEqual(
      expect.arrayContaining([expect.objectContaining({ permission: 'PROGRAM_CYCLE_APPROVE' })]),
    );
  });
});
