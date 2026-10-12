import type { AchievementsService } from './achievements.service';
import { createFacadeHarness } from './achievements-facade-test-setup';
import { ReviewerApplicationsService } from './services/reviewer-applications.service';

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

describe('AchievementsService - confirmation', () => {
  let service: AchievementsService;
  let evaluationCycleModel: any;
  let applicationModel: any;
  let applicationTransitionModel: any;
  let session: any;

  beforeEach(() => {
    const harness = createFacadeHarness();
    service = harness.service;
    evaluationCycleModel = harness.evaluationCycleModel;
    applicationModel = harness.applicationModel;
    applicationTransitionModel = harness.applicationTransitionModel;
    session = harness.session;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('confirmation outcomes', () => {
    const confirmCycle = (type: string) => ({
      _id: 'cycle-1',
      programId: 'program-1',
      type,
      status: 'IN_PROGRESS',
      applicationEndAt: new Date(Date.now() + 86400000),
      scoringRuleSetVersionId: null,
    });

    it.each([
      ['PROMOTION', 'PROMOTED', 'CONTINUED', 'ACTIVE'],
      ['COMPLETION', 'COMPLETED', 'COMPLETED', 'COMPLETED'],
    ])(
      'confirms %s with roster outcome %s without deciding twice',
      async (type, outcome, status, afterStatus) => {
        const current: any = {
          _id: 'application-1',
          evaluationCycleId: 'cycle-1',
          studentId: 'student-1',
          status: 'APPROVED',
          result: outcome,
          decisionReason: null,
          decisionEffect: null,
          enrollmentId: 'enrollment-1',
          save: jest.fn(),
        };
        applicationModel.findById.mockReturnValue({
          session: jest.fn().mockReturnThis(),
          exec: jest.fn().mockResolvedValue(current),
        });
        evaluationCycleModel.findById.mockReturnValue({
          exec: jest.fn().mockResolvedValue(confirmCycle(type)),
        });
        (service as any).programEnrollmentModel = {
          findById: jest.fn().mockReturnValue({
            session: jest.fn().mockReturnThis(),
            exec: jest.fn().mockResolvedValue({
              _id: 'enrollment-1',
              classId: 'class-1',
              programId: 'program-1',
              studentId: 'student-1',
              status: 'ACTIVE',
            }),
          }),
        };
        const enrollments = {
          applyRosterOutcome: jest.fn().mockResolvedValue({}),
          findProgression: jest.fn().mockResolvedValue(null),
        };
        (service as any).enrollmentsService = enrollments;
        (service as any).auditModel = { create: jest.fn().mockResolvedValue(undefined) };
        jest
          .spyOn(ReviewerApplicationsService.prototype as any, 'getApplicationDetails')
          .mockResolvedValue({});

        await service.confirmApplicationOutcome(
          { id: 'reviewer-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as never,
          'application-1',
        );

        expect(enrollments.applyRosterOutcome).toHaveBeenCalledWith(
          expect.objectContaining({ enrollmentId: 'enrollment-1', result: outcome }),
          session,
        );
        expect(current.status).toBe('APPROVED');
        expect(current.outcomeStatus).toBe(status);
        expect(applicationTransitionModel.create).toHaveBeenCalledWith(
          [
            expect.objectContaining({
              action: 'CONFIRM_OUTCOME',
              fromStatus: 'APPROVED',
              toStatus: 'APPROVED',
            }),
          ],
          { session },
        );
        void afterStatus;
      },
    );

    it('refuses to confirm an application that is not approved', async () => {
      applicationModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'application-1',
          evaluationCycleId: 'cycle-1',
          status: 'PENDING',
        }),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(confirmCycle('ADMISSION')),
      });

      await expect(
        service.confirmApplicationOutcome(
          { id: 'reviewer-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as never,
          'application-1',
        ),
      ).rejects.toMatchObject({
        response: { code: 'APPLICATION_NOT_APPROVED_FOR_CONFIRMATION' },
      });
    });

    it('requires undoing the confirmation before editing the conclusion', async () => {
      const application = {
        evaluationCycleId: 'cycle-1',
        save: jest.fn(),
        status: 'CLASS_ASSIGNED',
      };
      applicationModel.findById.mockReturnValue({
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(application),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(confirmCycle('ADMISSION')),
      });

      await expect(
        service.updateApplicationStatus(
          { id: 'reviewer-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as never,
          'application-1',
          { status: 'REJECTED' },
        ),
      ).rejects.toMatchObject({
        response: { code: 'APPLICATION_CONFIRMATION_MUST_BE_UNDONE_FIRST' },
      });
      expect(application.save).not.toHaveBeenCalled();
    });

    it('rejects a conclusion change that the transition table does not allow', async () => {
      const application = {
        evaluationCycleId: 'cycle-1',
        save: jest.fn(),
        status: 'REJECTED',
      };
      applicationModel.findById.mockReturnValue({
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(application),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(confirmCycle('ADMISSION')),
      });

      await expect(
        service.updateApplicationStatus(
          { id: 'reviewer-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as never,
          'application-1',
          { status: 'NEEDS_SUPPLEMENT', reason: 'Cần bổ sung' },
        ),
      ).rejects.toMatchObject({
        response: { code: 'APPLICATION_TRANSITION_NOT_ALLOWED' },
      });
      expect(application.save).not.toHaveBeenCalled();
    });
  });
});
