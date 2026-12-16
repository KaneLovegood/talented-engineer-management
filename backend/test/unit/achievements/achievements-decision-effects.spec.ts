import type { AchievementsService } from '../../../src/achievements/achievements.service';
import { ReviewerApplicationsService } from '../../../src/achievements/services/reviewer-applications.service';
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

describe('AchievementsService - decision effects', () => {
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

  describe('immediate decision effects', () => {
    it('does not enroll on approval: admitting is a separate explicit step', async () => {
      const current = {
        _id: 'application-1',
        evaluationCycleId: 'cycle-1',
        studentId: 'student-1',
        status: 'PENDING',
        result: 'PENDING',
        decisionReason: null,
        decisionEffect: null,
        save: jest.fn(),
      };
      applicationModel.findById.mockReturnValue({
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(current),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'cycle-1',
          programId: 'program-1',
          type: 'ADMISSION',
          status: 'IN_PROGRESS',
          applicationEndAt: new Date(Date.now() + 86400000),
          scoringRuleSetVersionId: null,
        }),
      });
      const enrollments = {
        findActiveEnrollment: jest.fn(),
        applyAdmissionOutcomes: jest.fn(),
      };
      (service as any).enrollmentsService = enrollments;
      (service as any).auditModel = { create: jest.fn().mockResolvedValue(undefined) };
      (service as any).notificationsService = {
        notifyApplicationApproved: jest.fn().mockResolvedValue(undefined),
        notifyApplicationNeedsSupplement: jest.fn().mockResolvedValue(undefined),
        notifyApplicationRejected: jest.fn().mockResolvedValue(undefined),
        notifyApplicationSubmitted: jest.fn().mockResolvedValue(undefined),
      };
      jest
        .spyOn(ReviewerApplicationsService.prototype as any, 'getApplicationDetails')
        .mockResolvedValue({});

      await service.updateApplicationStatus(
        { id: 'admin-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as never,
        'application-1',
        { status: 'APPROVED', sendEmail: true },
      );

      expect((service as any).notificationsService.notifyApplicationApproved).toHaveBeenCalledWith(
        'application-1',
        0,
        { sendEmail: true },
      );

      current.status = 'PENDING';
      current.result = 'PENDING';
      await service.updateApplicationStatus(
        { id: 'admin-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as never,
        'application-1',
        { status: 'REJECTED', reason: 'Thiếu minh chứng', sendEmail: true },
      );
      expect((service as any).notificationsService.notifyApplicationRejected).toHaveBeenCalledWith(
        'application-1',
        'Thiếu minh chứng',
        { sendEmail: true },
      );

      expect(enrollments.applyAdmissionOutcomes).not.toHaveBeenCalled();
      expect(current.decisionEffect).toBeNull();
      expect(applicationTransitionModel.create).toHaveBeenCalledWith(
        [
          expect.objectContaining({
            action: 'DECISION',
            fromStatus: 'PENDING',
            toStatus: 'APPROVED',
          }),
        ],
        { session },
      );
    });

    it('saves an approval without attempting enrollment (capacity is checked at enroll time)', async () => {
      const current = {
        _id: 'application-1',
        evaluationCycleId: 'cycle-1',
        studentId: 'student-1',
        status: 'PENDING',
        result: 'PENDING',
        decisionReason: null,
        decisionEffect: null,
        save: jest.fn(),
      };
      applicationModel.findById.mockReturnValue({
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(current),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'cycle-1',
          programId: 'program-1',
          type: 'ADMISSION',
          status: 'IN_PROGRESS',
          applicationEndAt: new Date(Date.now() + 86400000),
          scoringRuleSetVersionId: null,
        }),
      });
      const enrollments = {
        findActiveEnrollment: jest.fn().mockResolvedValue(null),
        applyAdmissionOutcomes: jest.fn(),
      };
      (service as any).enrollmentsService = enrollments;
      (service as any).auditModel = { create: jest.fn().mockResolvedValue(undefined) };
      (service as any).notificationsService = {
        notifyApplicationApproved: jest.fn().mockResolvedValue(undefined),
        notifyApplicationNeedsSupplement: jest.fn().mockResolvedValue(undefined),
        notifyApplicationRejected: jest.fn().mockResolvedValue(undefined),
        notifyApplicationSubmitted: jest.fn().mockResolvedValue(undefined),
      };
      jest
        .spyOn(ReviewerApplicationsService.prototype as any, 'getApplicationDetails')
        .mockResolvedValue({});
      await service.updateApplicationStatus(
        { id: 'admin-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as never,
        'application-1',
        { status: 'APPROVED' },
      );
      expect(enrollments.applyAdmissionOutcomes).not.toHaveBeenCalled();
      expect(applicationModel.updateOne).toHaveBeenCalled();
    });

    it('rechecks mandatory evidence after acquiring the cycle write lock', async () => {
      const current = {
        _id: 'application-1',
        evaluationCycleId: 'cycle-1',
        studentId: 'student-1',
        status: 'PENDING',
        result: 'PENDING',
        decisionReason: null,
        decisionEffect: null,
        save: jest.fn(),
      };
      const query = (result: unknown) => ({
        select: jest.fn().mockReturnThis(),
        session: jest.fn().mockReturnThis(),
        lean: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(result),
      });
      applicationModel.findById
        .mockReturnValueOnce(
          query({
            ...current,
            attachedAchievements: [{ criterionCode: 'GPA', reviewStatus: 'APPROVED' }],
          }),
        )
        .mockReturnValue(
          query({
            ...current,
            attachedAchievements: [{ criterionCode: 'GPA', reviewStatus: 'REJECTED' }],
          }),
        );
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'cycle-1',
          programId: 'program-1',
          type: 'ADMISSION',
          status: 'IN_PROGRESS',
          applicationEndAt: new Date(Date.now() + 86400000),
          scoringRuleSetVersionId: 'version-1',
        }),
      });
      (service as any).ruleSetVersionModel = {
        findById: jest.fn().mockReturnValue(
          query({
            _id: 'version-1',
            criteria: [{ code: 'GPA', isMandatory: true, name: 'GPA' }],
          }),
        ),
      };
      await expect(
        service.updateApplicationStatus(
          { id: 'admin-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as never,
          'application-1',
          { status: 'APPROVED' },
        ),
      ).rejects.toMatchObject({ response: { code: 'MANDATORY_CRITERION_NOT_APPROVED' } });
      expect(current.save).not.toHaveBeenCalled();
    });

    it('does not apply or audit the same decision twice', async () => {
      const current = {
        _id: 'application-1',
        evaluationCycleId: 'cycle-1',
        studentId: 'student-1',
        status: 'APPROVED',
        result: 'ADMITTED',
        decisionReason: null,
        save: jest.fn(),
      };
      applicationModel.findById.mockReturnValue({
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(current),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'cycle-1',
          programId: 'program-1',
          type: 'ADMISSION',
          status: 'IN_PROGRESS',
          applicationEndAt: new Date(Date.now() + 86400000),
          scoringRuleSetVersionId: null,
        }),
      });
      const enrollments = { applyAdmissionOutcomes: jest.fn() };
      const auditModel = { create: jest.fn() };
      (service as any).enrollmentsService = enrollments;
      (service as any).auditModel = auditModel;
      jest
        .spyOn(ReviewerApplicationsService.prototype as any, 'getApplicationDetails')
        .mockResolvedValue({});
      await service.updateApplicationStatus(
        { id: 'admin-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as never,
        'application-1',
        { status: 'APPROVED' },
      );
      expect(enrollments.applyAdmissionOutcomes).not.toHaveBeenCalled();
      expect(auditModel.create).not.toHaveBeenCalled();
      expect(current.save).not.toHaveBeenCalled();
    });
  });
});
