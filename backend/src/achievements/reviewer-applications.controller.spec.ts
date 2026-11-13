import type { AuthUser } from '../auth/auth.types';
import { REQUIRED_PERMISSIONS_KEY } from '../auth/decorators/permissions.decorator';
import { REQUIRED_ROLES_KEY } from '../auth/decorators/roles.decorator';
import { ReviewerApplicationsController } from './reviewer-applications.controller';
import type { ReviewAchievementService } from './services/review-achievement.service';
import type { ReviewConfirmService } from './services/review-confirm.service';
import type { ReviewDecisionService } from './services/review-decision.service';
import type { ReviewUndoService } from './services/review-undo.service';
import type { ReviewerApplicationsService } from './services/reviewer-applications.service';
import type { ReviewerScopeService } from './services/reviewer-scope.service';

describe('ReviewerApplicationsController', () => {
  let controller: ReviewerApplicationsController;
  let reviewerApplications: jest.Mocked<ReviewerApplicationsService>;
  let reviewerScope: jest.Mocked<ReviewerScopeService>;
  let reviewAchievements: jest.Mocked<ReviewAchievementService>;
  let reviewDecisions: jest.Mocked<ReviewDecisionService>;
  let reviewConfirms: jest.Mocked<ReviewConfirmService>;
  let reviewUndos: jest.Mocked<ReviewUndoService>;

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

  const unusedService = () => ({}) as never;

  beforeEach(() => {
    reviewerApplications = {
      listApplicationsForReviewer: jest.fn(),
      getApplicationDetails: jest.fn(),
      getApplicationRevision: jest.fn(),
    } as unknown as jest.Mocked<ReviewerApplicationsService>;
    reviewerScope = {
      getReviewerApplicationStats: jest.fn(),
    } as unknown as jest.Mocked<ReviewerScopeService>;
    reviewAchievements = {
      updateAchievementReviewStatus: jest.fn(),
    } as unknown as jest.Mocked<ReviewAchievementService>;
    reviewDecisions = {
      updateApplicationStatus: jest.fn(),
    } as unknown as jest.Mocked<ReviewDecisionService>;
    reviewConfirms = {
      confirmApplicationOutcome: jest.fn(),
    } as unknown as jest.Mocked<ReviewConfirmService>;
    reviewUndos = {
      undoApplicationTransition: jest.fn(),
    } as unknown as jest.Mocked<ReviewUndoService>;

    controller = new ReviewerApplicationsController(
      reviewerApplications,
      reviewerScope,
      unusedService(),
      unusedService(),
      reviewAchievements,
      reviewDecisions,
      reviewConfirms,
      reviewUndos,
      unusedService(),
    );
  });

  it('should list applications', async () => {
    reviewerApplications.listApplicationsForReviewer.mockResolvedValue([]);
    const res = await controller.list(user, 'cycle-1', 'PENDING');
    expect(res).toEqual([]);
    expect(reviewerApplications.listApplicationsForReviewer).toHaveBeenCalledWith(user, {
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
    reviewerApplications.listApplicationsForReviewer.mockResolvedValue({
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
    expect(reviewerApplications.listApplicationsForReviewer).toHaveBeenCalledWith(user, {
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
    reviewerApplications.listApplicationsForReviewer.mockResolvedValue({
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
    expect(reviewerApplications.listApplicationsForReviewer).toHaveBeenCalledWith(user, {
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
    reviewerScope.getReviewerApplicationStats.mockResolvedValue({
      byCycle: [],
      byStatus: {},
      total: 0,
    });
    const res = await controller.getStats(user, 'cycle-1', undefined);
    expect(res).toEqual({ byCycle: [], byStatus: {}, total: 0 });
    expect(reviewerScope.getReviewerApplicationStats).toHaveBeenCalledWith(user, {
      cycleId: 'cycle-1',
      programId: undefined,
    });
  });

  it('should get application by id', async () => {
    const mockApp = { id: 'app-1', studentId: 'student-1', status: 'PENDING', achievements: [] };
    reviewerApplications.getApplicationDetails.mockResolvedValue(mockApp);
    const res = await controller.getById(user, 'app-1');
    expect(res).toEqual(mockApp);
    expect(reviewerApplications.getApplicationDetails).toHaveBeenCalledWith(user, 'app-1');
  });

  it('should get application revision with the same read permission as detail', async () => {
    const mockRevision = {
      reviewRevision: 2,
      submissionRevision: 3,
      submittedAt: '2026-10-10T00:00:00.000Z',
    };
    reviewerApplications.getApplicationRevision.mockResolvedValue(mockRevision);
    const res = await controller.getRevision(user, 'app-1');
    expect(res).toEqual(mockRevision);
    expect(reviewerApplications.getApplicationRevision).toHaveBeenCalledWith(user, 'app-1');
  });

  it('should review individual achievement', async () => {
    const mockResult = { achievementId: 'ach-1', status: 'APPROVED', comment: 'Valid' };
    reviewAchievements.updateAchievementReviewStatus.mockResolvedValue(mockResult);
    const res = await controller.reviewAchievement(user, 'app-1', 'ach-1', {
      status: 'APPROVED',
      comment: 'Valid',
    });
    expect(res).toEqual(mockResult);
    expect(reviewAchievements.updateAchievementReviewStatus).toHaveBeenCalledWith(
      user,
      'app-1',
      'ach-1',
      {
        status: 'APPROVED',
        comment: 'Valid',
      },
    );
  });

  it('forwards only the reviewer decision to the service', async () => {
    const mockApp = { id: 'app-1', status: 'APPROVED' };
    reviewDecisions.updateApplicationStatus.mockResolvedValue(mockApp);
    const res = await controller.updateStatus(user, 'app-1', { status: 'APPROVED' });
    expect(res).toEqual(mockApp);
    expect(reviewDecisions.updateApplicationStatus).toHaveBeenCalledWith(user, 'app-1', {
      status: 'APPROVED',
    });
  });

  it('forwards confirmation and undo requests to the service', async () => {
    reviewConfirms.confirmApplicationOutcome.mockResolvedValue({
      id: 'app-1',
      status: 'CLASS_ASSIGNED',
    });
    await expect(controller.confirmOutcome(user, 'app-1')).resolves.toEqual({
      id: 'app-1',
      status: 'CLASS_ASSIGNED',
    });
    expect(reviewConfirms.confirmApplicationOutcome).toHaveBeenCalledWith(user, 'app-1');

    reviewUndos.undoApplicationTransition.mockResolvedValue({ id: 'app-1', status: 'APPROVED' });
    await expect(
      controller.undoTransition(user, 'app-1', { transitionId: 'transition-1' }),
    ).resolves.toEqual({ id: 'app-1', status: 'APPROVED' });
    expect(reviewUndos.undoApplicationTransition).toHaveBeenCalledWith(user, 'app-1', {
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
    expect(permsFor(controller.reconcileApplicationAttachedAchievements)).toEqual(
      expect.arrayContaining([expect.objectContaining({ permission: 'PROGRAM_CYCLE_APPROVE' })]),
    );
    expect(
      Reflect.getMetadata(REQUIRED_ROLES_KEY, controller.reconcileApplicationAttachedAchievements),
    ).toEqual(['SYSTEM_ADMINISTRATOR']);
  });
});
