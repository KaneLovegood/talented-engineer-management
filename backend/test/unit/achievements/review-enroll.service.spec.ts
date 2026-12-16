import { ApplicationLockService } from '../../../src/achievements/services/application-lock.service';
import type { ApplicationTransitionHistoryService } from '../../../src/achievements/services/application-transition-history.service';
import { ReviewEnrollService } from '../../../src/achievements/services/review-enroll.service';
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

describe('ReviewEnrollService', () => {
  let service: ReviewEnrollService;
  let mocks: AchievementsTestMocks;
  let applicationModel: any;
  let evaluationCycleModel: any;

  const admin = { id: 'reviewer-1', roleCodes: ['SYSTEM_ADMINISTRATOR'] } as never;

  const approvedApp = {
    _id: 'application-1',
    evaluationCycleId: 'cycle-1',
    result: 'ADMITTED',
    status: 'APPROVED',
    studentId: 'student-1',
  };

  const admissionCycle = {
    _id: 'cycle-1',
    programId: 'program-1',
    type: 'ADMISSION',
    status: 'IN_PROGRESS',
    applicationEndAt: new Date(Date.now() + 86400000),
  };

  beforeEach(() => {
    mocks = createAchievementsMocks();
    ({ applicationModel, evaluationCycleModel } = mocks);
    applicationModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({ ...approvedApp }),
    });
    evaluationCycleModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({ ...admissionCycle }),
    });
    service = new ReviewEnrollService(
      mocks.applicationModel as never,
      mocks.evaluationCycleModel as never,
      mocks.connection as never,
      mocks.enrollmentsService as never,
      { canReviewProgram: jest.fn().mockResolvedValue(true) } as never,
      new ApplicationLockService(mocks.authUserModel as never, mocks.evaluationCycleModel as never),
      {
        createSystemAdminReviewAudit: jest.fn().mockResolvedValue(undefined),
      } as unknown as ApplicationTransitionHistoryService,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('enrolls an approved application through the explicit enroll step', async () => {
    const enrollments = {
      applyAdmissionOutcomes: jest.fn().mockResolvedValue([]),
      assignClassToUnassignedEnrollment: jest.fn(),
      findActiveEnrollment: jest.fn().mockResolvedValue(null),
    };
    (service as any).enrollmentsService = enrollments;
    const result = await service.enrollApplication(admin, 'application-1');
    expect(enrollments.applyAdmissionOutcomes).toHaveBeenCalledWith(
      [expect.objectContaining({ studentId: 'student-1', programId: 'program-1' })],
      expect.anything(),
    );
    expect(result).toMatchObject({ applicationId: 'application-1', enrolled: true });
  });

  it('reassigns a class instead of silently skipping when the enrollment has no class', async () => {
    const enrollments = {
      applyAdmissionOutcomes: jest.fn(),
      assignClassToUnassignedEnrollment: jest.fn().mockResolvedValue({ classId: 'class-1' }),
      findActiveEnrollment: jest
        .fn()
        .mockResolvedValue({ _id: 'enrollment-1', classId: null, status: 'ACTIVE' }),
      relinkAdmissionSource: jest.fn().mockResolvedValue(null),
    };
    (service as any).enrollmentsService = enrollments;
    const result = await service.enrollApplication(admin, 'application-1');
    expect(enrollments.assignClassToUnassignedEnrollment).toHaveBeenCalledWith(
      'enrollment-1',
      'program-1',
      expect.anything(),
    );
    expect(enrollments.applyAdmissionOutcomes).not.toHaveBeenCalled();
    expect(result).toMatchObject({ applicationId: 'application-1', enrolled: true });
  });

  it('refuses to enroll an application that is not approved', async () => {
    applicationModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue({
        _id: 'application-1',
        evaluationCycleId: 'cycle-1',
        result: 'PENDING',
        status: 'PENDING',
        studentId: 'student-1',
      }),
    });
    (service as any).enrollmentsService = { applyAdmissionOutcomes: jest.fn() };
    await expect(service.enrollApplication(admin, 'application-1')).rejects.toMatchObject({
      response: { code: 'APPLICATION_NOT_APPROVED_FOR_ENROLLMENT' },
    });
    expect((service as any).enrollmentsService.applyAdmissionOutcomes).not.toHaveBeenCalled();
  });
});
