import { ConflictException } from '@nestjs/common';

import type { AchievementsService } from '../../../src/achievements/achievements.service';
import { ReviewerApplicationsService } from '../../../src/achievements/services/reviewer-applications.service';
import type { AuthUser } from '../../../src/auth/auth.types';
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

describe('AchievementsService - undo transitions', () => {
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

  describe('undoApplicationTransition', () => {
    const staff: AuthUser = {
      createdAt: null,
      email: 'reviewer@example.com',
      facultyCodes: [],
      id: 'reviewer-1',
      institutionalCode: 'reviewer',
      majorCodes: [],
      name: 'Reviewer',
      programIds: ['program-1'],
      roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
    };
    const undoCycle = {
      _id: 'cycle-1',
      programId: 'program-1',
      status: 'IN_PROGRESS',
      type: 'ADMISSION',
    };

    function mockUndoWiring(current: any, transition: any, latest: any = transition) {
      applicationModel.findById.mockReturnValue({
        session: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue(current),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(undoCycle),
      });
      applicationTransitionModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(transition),
      });
      applicationTransitionModel.findOne.mockReturnValue({
        sort: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(latest) }),
      });
      applicationTransitionModel.updateOne.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ matchedCount: 1 }),
      });
      (service as any).auditModel = { create: jest.fn().mockResolvedValue(undefined) };
      jest
        .spyOn(ReviewerApplicationsService.prototype as any, 'getApplicationDetails')
        .mockResolvedValue({ id: 'app-1' });
    }

    it('restores the source status of a decision instead of forcing APPROVED', async () => {
      const current: any = {
        _id: 'app-1',
        evaluationCycleId: 'cycle-1',
        status: 'NEEDS_SUPPLEMENT',
        result: 'NEEDS_SUPPLEMENT',
        decisionReason: 'Missing pages',
        totalScore: { toString: () => '4' },
        scoreBreakdown: [],
        decisionEffect: null,
        enrollmentId: null,
        save: jest.fn(),
      };
      const transition = {
        _id: 'transition-1',
        applicationId: 'app-1',
        action: 'DECISION',
        fromStatus: 'PENDING',
        toStatus: 'NEEDS_SUPPLEMENT',
        revertedByTransitionId: null,
        snapshot: {
          before: {
            status: 'PENDING',
            result: 'PENDING',
            decisionReason: null,
            totalScore: '0',
            scoreBreakdown: [],
            decisionEffect: null,
            enrollmentId: null,
          },
        },
      };
      mockUndoWiring(current, transition);

      await service.undoApplicationTransition(staff, 'app-1', { transitionId: 'transition-1' });

      expect(current).toMatchObject({ status: 'PENDING' });
      expect(current.decisionReason).toBeNull();
      expect(current.save).toHaveBeenCalled();
      expect(applicationTransitionModel.create).toHaveBeenCalledWith(
        [
          expect.objectContaining({
            action: 'UNDO',
            fromStatus: 'NEEDS_SUPPLEMENT',
            toStatus: 'PENDING',
            revertsTransitionId: 'transition-1',
          }),
        ],
        { session },
      );
      expect(applicationTransitionModel.updateOne).toHaveBeenCalledWith(
        { _id: 'transition-1', revertedByTransitionId: null },
        expect.objectContaining({ $set: expect.objectContaining({}) }),
        { session },
      );
    });

    it('rejects undo for an unknown transition', async () => {
      applicationModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({ _id: 'app-1', evaluationCycleId: 'cycle-1' }),
      });
      evaluationCycleModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(undoCycle),
      });
      applicationTransitionModel.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(
        service.undoApplicationTransition(staff, 'app-1', { transitionId: 'missing' }),
      ).rejects.toMatchObject({ response: { code: 'APPLICATION_TRANSITION_NOT_FOUND' } });
    });

    it('rejects undo of an already undone transition', async () => {
      const current: any = { _id: 'app-1', evaluationCycleId: 'cycle-1', status: 'APPROVED' };
      const transition = {
        _id: 'transition-1',
        applicationId: 'app-1',
        action: 'DECISION',
        fromStatus: 'PENDING',
        toStatus: 'APPROVED',
        revertedByTransitionId: 'undo-1',
      };
      mockUndoWiring(current, transition);

      await expect(
        service.undoApplicationTransition(staff, 'app-1', { transitionId: 'transition-1' }),
      ).rejects.toMatchObject({
        response: { code: 'APPLICATION_TRANSITION_ALREADY_UNDONE' },
      });
      expect(applicationTransitionModel.create).not.toHaveBeenCalled();
    });

    it('rejects undo of a stale transition when a newer one is still effective', async () => {
      const current: any = { _id: 'app-1', evaluationCycleId: 'cycle-1', status: 'APPROVED' };
      const stale = {
        _id: 'transition-1',
        applicationId: 'app-1',
        action: 'DECISION',
        fromStatus: 'PENDING',
        toStatus: 'NEEDS_SUPPLEMENT',
        revertedByTransitionId: null,
        snapshot: {},
      };
      const newer = {
        _id: 'transition-2',
        applicationId: 'app-1',
        action: 'DECISION',
        fromStatus: 'PENDING',
        toStatus: 'APPROVED',
        revertedByTransitionId: null,
      };
      mockUndoWiring(current, stale, newer);

      await expect(
        service.undoApplicationTransition(staff, 'app-1', { transitionId: 'transition-1' }),
      ).rejects.toMatchObject({ response: { code: 'APPLICATION_TRANSITION_NOT_LATEST' } });
    });

    it('rejects undo when the application moved on after the transition', async () => {
      const current: any = { _id: 'app-1', evaluationCycleId: 'cycle-1', status: 'PENDING' };
      const transition = {
        _id: 'transition-1',
        applicationId: 'app-1',
        action: 'DECISION',
        fromStatus: 'PENDING',
        toStatus: 'NEEDS_SUPPLEMENT',
        revertedByTransitionId: null,
        snapshot: {},
      };
      mockUndoWiring(current, transition);

      await expect(
        service.undoApplicationTransition(staff, 'app-1', { transitionId: 'transition-1' }),
      ).rejects.toMatchObject({ response: { code: 'APPLICATION_UNDO_STATE_CONFLICT' } });
    });

    it('undoes an admission confirmation by removing the created enrollment', async () => {
      const current: any = {
        _id: 'app-1',
        evaluationCycleId: 'cycle-1',
        status: 'CLASS_ASSIGNED',
        result: 'ADMITTED',
        decisionReason: null,
        totalScore: { toString: () => '8' },
        scoreBreakdown: [],
        decisionEffect: null,
        enrollmentId: 'enrollment-1',
        save: jest.fn(),
      };
      const transition = {
        _id: 'transition-2',
        applicationId: 'app-1',
        action: 'CONFIRM_OUTCOME',
        fromStatus: 'APPROVED',
        toStatus: 'CLASS_ASSIGNED',
        revertedByTransitionId: null,
        snapshot: {
          before: {
            status: 'APPROVED',
            result: 'ADMITTED',
            decisionReason: null,
            totalScore: '8',
            scoreBreakdown: [],
            decisionEffect: null,
            enrollmentId: null,
          },
          effect: { kind: 'ADMISSION_ENROLLMENT', created: true, enrollmentId: 'enrollment-1' },
        },
      };
      mockUndoWiring(current, transition);
      const enrollments = { deleteCreatedEnrollment: jest.fn().mockResolvedValue(undefined) };
      (service as any).enrollmentsService = enrollments;

      await service.undoApplicationTransition(staff, 'app-1', { transitionId: 'transition-2' });

      expect(enrollments.deleteCreatedEnrollment).toHaveBeenCalledWith(
        'enrollment-1',
        'app-1',
        session,
      );
      expect(current).toMatchObject({ status: 'APPROVED', enrollmentId: null });
    });

    it('undoes a completion confirmation by reopening the enrollment', async () => {
      const current: any = {
        _id: 'app-1',
        evaluationCycleId: 'cycle-1',
        status: 'COMPLETED',
        result: 'COMPLETED',
        decisionReason: null,
        totalScore: { toString: () => '9' },
        scoreBreakdown: [],
        decisionEffect: null,
        enrollmentId: 'enrollment-1',
        save: jest.fn(),
      };
      const transition = {
        _id: 'transition-3',
        applicationId: 'app-1',
        action: 'CONFIRM_OUTCOME',
        fromStatus: 'APPROVED',
        toStatus: 'COMPLETED',
        revertedByTransitionId: null,
        snapshot: {
          before: {
            status: 'APPROVED',
            result: 'COMPLETED',
            decisionReason: null,
            totalScore: '9',
            scoreBreakdown: [],
            decisionEffect: null,
            enrollmentId: 'enrollment-1',
          },
          effect: { kind: 'ROSTER_OUTCOME', outcome: 'COMPLETED', enrollmentId: 'enrollment-1' },
        },
      };
      mockUndoWiring(current, transition);
      (service as any).programEnrollmentModel = {
        findById: jest.fn().mockReturnValue({
          session: jest.fn().mockReturnThis(),
          exec: jest.fn().mockResolvedValue({ _id: 'enrollment-1', status: 'COMPLETED' }),
        }),
      };
      const enrollments = {
        reopenCompletedEnrollment: jest.fn().mockResolvedValue({}),
        findProgression: jest.fn().mockResolvedValue({ _id: 'progression-1' }),
        deleteProgression: jest.fn().mockResolvedValue(undefined),
      };
      (service as any).enrollmentsService = enrollments;

      await service.undoApplicationTransition(staff, 'app-1', { transitionId: 'transition-3' });

      expect(enrollments.reopenCompletedEnrollment).toHaveBeenCalledWith('enrollment-1', session);
      expect(enrollments.deleteProgression).toHaveBeenCalledWith(
        'enrollment-1',
        'cycle-1',
        'COMPLETED',
        session,
      );
      expect(current.status).toBe('APPROVED');
    });

    it('undoes a class removal by restoring the previous class', async () => {
      const current: any = {
        _id: 'app-1',
        evaluationCycleId: 'cycle-1',
        studentId: 'student-1',
        status: 'APPROVED',
        result: 'ADMITTED',
        decisionReason: null,
        totalScore: { toString: () => '8' },
        scoreBreakdown: [],
        decisionEffect: null,
        enrollmentId: 'enrollment-1',
        save: jest.fn(),
      };
      const transition = {
        _id: 'transition-4',
        applicationId: 'app-1',
        action: 'UNASSIGN_CLASS',
        fromStatus: 'CLASS_ASSIGNED',
        toStatus: 'APPROVED',
        revertedByTransitionId: null,
        snapshot: {
          before: {
            status: 'CLASS_ASSIGNED',
            result: 'ADMITTED',
            decisionReason: null,
            totalScore: '8',
            scoreBreakdown: [],
            decisionEffect: null,
            enrollmentId: 'enrollment-1',
          },
          effect: {
            kind: 'UNASSIGN_CLASS',
            enrollmentId: 'enrollment-1',
            beforeClassId: 'class-1',
          },
        },
      };
      mockUndoWiring(current, transition);
      (service as any).programEnrollmentModel = {
        findById: jest.fn().mockReturnValue({
          session: jest.fn().mockReturnThis(),
          exec: jest.fn().mockResolvedValue({
            _id: 'enrollment-1',
            classId: null,
            programId: 'program-1',
            studentId: 'student-1',
            status: 'ACTIVE',
          }),
        }),
        findOne: jest.fn().mockReturnValue({
          session: jest.fn().mockReturnThis(),
          lean: jest.fn().mockReturnThis(),
          exec: jest.fn().mockResolvedValue(null),
        }),
      };
      const enrollments = {
        restoreClassAssignment: jest.fn().mockResolvedValue({}),
      };
      (service as any).enrollmentsService = enrollments;

      await service.undoApplicationTransition(staff, 'app-1', { transitionId: 'transition-4' });

      expect(enrollments.restoreClassAssignment).toHaveBeenCalledWith(
        'enrollment-1',
        'program-1',
        'class-1',
        session,
      );
      expect(current.status).toBe('CLASS_ASSIGNED');
    });

    it('propagates capacity errors when the previous class is full', async () => {
      const current: any = {
        _id: 'app-1',
        evaluationCycleId: 'cycle-1',
        studentId: 'student-1',
        status: 'APPROVED',
        save: jest.fn(),
      };
      const transition = {
        _id: 'transition-4',
        applicationId: 'app-1',
        action: 'UNASSIGN_CLASS',
        fromStatus: 'CLASS_ASSIGNED',
        toStatus: 'APPROVED',
        revertedByTransitionId: null,
        snapshot: {
          before: { status: 'CLASS_ASSIGNED' },
          effect: {
            kind: 'UNASSIGN_CLASS',
            enrollmentId: 'enrollment-1',
            beforeClassId: 'class-1',
          },
        },
      };
      mockUndoWiring(current, transition);
      (service as any).programEnrollmentModel = {
        findById: jest.fn().mockReturnValue({
          session: jest.fn().mockReturnThis(),
          exec: jest.fn().mockResolvedValue({
            _id: 'enrollment-1',
            classId: null,
            programId: 'program-1',
            studentId: 'student-1',
            status: 'ACTIVE',
          }),
        }),
        findOne: jest.fn().mockReturnValue({
          session: jest.fn().mockReturnThis(),
          lean: jest.fn().mockReturnThis(),
          exec: jest.fn().mockResolvedValue(null),
        }),
      };
      const capacityError = new ConflictException({
        code: 'PROGRAM_CLASS_CAPACITY_EXCEEDED',
      });
      (service as any).enrollmentsService = {
        restoreClassAssignment: jest.fn().mockRejectedValue(capacityError),
      };

      await expect(
        service.undoApplicationTransition(staff, 'app-1', { transitionId: 'transition-4' }),
      ).rejects.toMatchObject({
        response: { code: 'PROGRAM_CLASS_CAPACITY_EXCEEDED' },
      });
      expect(current.save).not.toHaveBeenCalled();
    });
  });
});
