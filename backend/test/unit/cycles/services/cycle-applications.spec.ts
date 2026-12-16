import type { AuthUser } from '../../../../src/auth/auth.types';
import { CycleApplications } from '../../../../src/cycles/services/cycle-applications';

describe('CycleApplications - remindUnsubmittedApplications', () => {
  const user: AuthUser = {
    createdAt: null,
    email: 'manager@example.com',
    facultyCodes: ['FIT'],
    id: 'user-manager-1',
    institutionalCode: 'mgr01',
    majorCodes: ['SE'],
    name: 'Manager',
    permissions: ['PROGRAM_CYCLE_UPDATE'],
    programIds: ['prog-1'],
    roleCodes: ['MAJOR_HEAD'],
  };

  const cycleId = 'cycle-1';
  const cycleDoc = {
    _id: cycleId,
    name: 'Xét tuyển KSTN K18',
    applicationEndAt: new Date('2026-11-01T23:59:59.000Z'),
  };

  it('sends reminder notifications to unsubmitted draft applications and resolves recipient IDs', async () => {
    const mockAccess = {
      requireManagedCycle: jest.fn().mockResolvedValue(cycleDoc),
      requirePaperCycle: jest.fn().mockResolvedValue(cycleDoc),
      requireCycleInReadScope: jest.fn(),
      canManageProgram: jest.fn().mockReturnValue(true),
    };

    const mockApplications = [
      { _id: 'app-1', studentId: 'stu-code-01', status: 'DRAFT', evaluationCycleId: cycleId },
      { _id: 'app-2', studentId: 'stu-id-02', status: 'DRAFT', evaluationCycleId: cycleId },
    ];

    const mockApplicationModel = {
      find: jest.fn().mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockApplications),
        }),
      }),
    };

    const mockAuthUserModel = {
      find: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue([
              { _id: 'resolved-user-id-01', institutionalCode: 'stu-code-01' },
              { _id: 'stu-id-02', institutionalCode: 'stu-code-02' },
            ]),
          }),
        }),
      }),
    };

    const mockNotificationsService = {
      createNotification: jest.fn().mockResolvedValue({}),
    };

    const service = new CycleApplications(
      mockApplicationModel as never,
      mockAuthUserModel as never,
      {} as never,
      {} as never,
      mockAccess as never,
      {} as never,
      mockNotificationsService as never,
    );

    const result = await service.remindUnsubmittedApplications(user, cycleId, {
      customMessage: 'Vui lòng hoàn tất nộp hồ sơ trước thời hạn.',
    });

    expect(result.remindedCount).toBe(2);
    expect(mockNotificationsService.createNotification).toHaveBeenCalledTimes(2);

    expect(mockNotificationsService.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        channel: 'BOTH',
        type: 'APPLICATION_REMINDER',
        recipientUserId: 'resolved-user-id-01',
        data: expect.objectContaining({
          applicationId: 'app-1',
          cycleId,
          cycleName: cycleDoc.name,
        }),
      }),
    );

    expect(mockNotificationsService.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        channel: 'BOTH',
        type: 'APPLICATION_REMINDER',
        recipientUserId: 'stu-id-02',
        data: expect.objectContaining({
          applicationId: 'app-2',
          cycleId,
          cycleName: cycleDoc.name,
        }),
      }),
    );
  });

  it('returns count 0 if no unsubmitted applications found', async () => {
    const mockAccess = {
      requireManagedCycle: jest.fn().mockResolvedValue(cycleDoc),
      requirePaperCycle: jest.fn().mockResolvedValue(cycleDoc),
    };

    const mockApplicationModel = {
      find: jest.fn().mockReturnValue({
        lean: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([]),
        }),
      }),
    };

    const mockNotificationsService = {
      createNotification: jest.fn(),
    };

    const service = new CycleApplications(
      mockApplicationModel as never,
      {} as never,
      {} as never,
      {} as never,
      mockAccess as never,
      {} as never,
      mockNotificationsService as never,
    );

    const result = await service.remindUnsubmittedApplications(user, cycleId, {});
    expect(result.remindedCount).toBe(0);
    expect(mockNotificationsService.createNotification).not.toHaveBeenCalled();
  });
});
