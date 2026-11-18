import { model } from 'mongoose';

import { EnrollmentsRepository } from './enrollments.repository';
import { ProgramEnrollmentSchema } from './schemas/program-enrollment.schema';

describe('EnrollmentsRepository', () => {
  const chain = (value: unknown) => ({
    session: jest.fn().mockReturnThis(),
    exec: jest.fn().mockResolvedValue(value),
  });

  it('reverses only the enrollment created by an admission decision', async () => {
    const enrollmentModel = {
      findById: jest.fn().mockReturnValue(
        chain({
          _id: 'enrollment-1',
          classId: 'class-1',
          entryCycleId: 'cycle-1',
          status: 'ACTIVE',
        }),
      ),
      deleteOne: jest.fn().mockResolvedValue({ deletedCount: 1 }),
    };
    const progressionModel = {
      exists: jest.fn().mockReturnValue({ session: jest.fn().mockResolvedValue(null) }),
    };
    const repository = new EnrollmentsRepository(
      enrollmentModel as never,
      progressionModel as never,
      {} as never,
      {} as never,
      {} as never,
    );
    await repository.reverseDecisionEffect(
      {
        enrollmentId: 'enrollment-1',
        classId: 'class-1',
        beforeStatus: null,
        afterStatus: 'ACTIVE',
        progressionDecision: null,
        appliedAt: new Date('2026-09-08T00:00:00.000Z'),
      },
      'cycle-1',
      {} as never,
    );
    expect(enrollmentModel.deleteOne).toHaveBeenCalledWith(
      { _id: 'enrollment-1', status: 'ACTIVE' },
      { session: expect.anything() },
    );
  });

  it('blocks reversal when a later cycle depends on the enrollment', async () => {
    const enrollmentModel = {
      findById: jest.fn().mockReturnValue(
        chain({
          _id: 'enrollment-1',
          classId: 'class-1',
          entryCycleId: 'cycle-1',
          status: 'ACTIVE',
        }),
      ),
      deleteOne: jest.fn(),
    };
    const progressionModel = {
      exists: jest
        .fn()
        .mockReturnValue({ session: jest.fn().mockResolvedValue({ _id: 'later-1' }) }),
    };
    const repository = new EnrollmentsRepository(
      enrollmentModel as never,
      progressionModel as never,
      {} as never,
      {} as never,
      {} as never,
    );
    await expect(
      repository.reverseDecisionEffect(
        {
          enrollmentId: 'enrollment-1',
          classId: 'class-1',
          beforeStatus: null,
          afterStatus: 'ACTIVE',
          progressionDecision: null,
          appliedAt: new Date('2026-09-08T00:00:00.000Z'),
        },
        'cycle-1',
        {} as never,
      ),
    ).rejects.toMatchObject({ response: { code: 'DECISION_HAS_DEPENDENT_PROGRESSION' } });
    expect(enrollmentModel.deleteOne).not.toHaveBeenCalled();
  });

  it('keeps a removed enrollment unchanged when its former class is full', async () => {
    const enrollmentModel = {
      findById: jest.fn().mockReturnValue(
        chain({
          _id: 'enrollment-1',
          classId: 'class-1',
          programId: 'program-1',
          studentId: 'student-1',
          status: 'REMOVED',
        }),
      ),
      updateOne: jest.fn(),
    };
    const progressionModel = {
      exists: jest.fn().mockReturnValue({ session: jest.fn().mockResolvedValue(null) }),
      deleteOne: jest.fn(),
    };
    const repository = new EnrollmentsRepository(
      enrollmentModel as never,
      progressionModel as never,
      {} as never,
      {} as never,
      {} as never,
    );
    jest.spyOn(repository, 'lockAllocation').mockResolvedValue(undefined);
    jest.spyOn(repository, 'findActiveEnrollment').mockResolvedValue(null);
    jest
      .spyOn(repository, 'findAdmissionClass')
      .mockResolvedValue({ classes: [{ classId: 'class-1', capacity: 1, memberCount: 1 }] });
    await expect(
      repository.reverseDecisionEffect(
        {
          enrollmentId: 'enrollment-1',
          classId: 'class-1',
          beforeStatus: 'ACTIVE',
          afterStatus: 'REMOVED',
          progressionDecision: 'REMOVED',
          appliedAt: new Date('2026-09-08T00:00:00.000Z'),
        },
        'cycle-1',
        {} as never,
      ),
    ).rejects.toMatchObject({ response: { code: 'DECISION_RESTORE_CLASS_FULL' } });
    expect(enrollmentModel.updateOne).not.toHaveBeenCalled();
    expect(progressionModel.deleteOne).not.toHaveBeenCalled();
  });
  it('creates admissions starting at KSTN year 1', () => {
    const exec = jest.fn();
    const insertMany = jest.fn().mockReturnValue({ exec });
    const repository = new EnrollmentsRepository(
      { insertMany } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );

    repository.createAdmissions(
      [
        {
          classId: 'class-1',
          cycleId: 'cycle-1',
          decidedByUserId: 'user-1',
          effectiveAt: new Date('2026-09-08T00:00:00.000Z'),
          programId: 'program-1',
          result: 'ADMITTED',
          studentId: 'student-1',
          type: 'ADMISSION',
        },
      ],
      {} as never,
    );

    expect(insertMany.mock.calls[0][0][0]).toHaveProperty('currentKstnYear', 1);
  });

  it('validates a new enrollment without a KSTN year', async () => {
    const ProgramEnrollment = model('ProgramEnrollmentWithoutKstnYear', ProgramEnrollmentSchema);
    const enrollment = new ProgramEnrollment({
      admittedAt: new Date('2026-09-08T00:00:00.000Z'),
      entryCycleId: 'cycle-1',
      programId: 'program-1',
      status: 'ACTIVE',
      studentId: 'student-1',
    });

    await expect(enrollment.validate()).resolves.toBeUndefined();
  });
});
