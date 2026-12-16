import { model } from 'mongoose';

import { EnrollmentsRepository } from '../../../src/enrollments/enrollments.repository';
import { ProgramEnrollmentSchema } from '../../../src/enrollments/schemas/program-enrollment.schema';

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
          progressionHistory: [],
          status: 'ACTIVE',
        }),
      ),
      deleteOne: jest.fn().mockResolvedValue({ deletedCount: 1 }),
    };
    const repository = new EnrollmentsRepository(
      enrollmentModel as never,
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
          progressionHistory: [
            {
              _id: 'later-1',
              decidedByUserId: 'user-1',
              decision: 'PROMOTED',
              effectiveAt: new Date('2026-10-01T00:00:00.000Z'),
              evaluationCycleId: 'cycle-2',
              fromKstnYear: 1,
              toKstnYear: 2,
            },
          ],
          status: 'ACTIVE',
        }),
      ),
      deleteOne: jest.fn(),
    };
    const repository = new EnrollmentsRepository(
      enrollmentModel as never,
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
          progressionHistory: [],
          studentId: 'student-1',
          status: 'REMOVED',
        }),
      ),
      updateOne: jest.fn(),
    };
    const repository = new EnrollmentsRepository(
      enrollmentModel as never,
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
  });

  it('creates admissions starting at KSTN year 1', () => {
    const exec = jest.fn();
    const insertMany = jest.fn().mockReturnValue({ exec });
    const repository = new EnrollmentsRepository({ insertMany } as never, {} as never, {} as never);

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

  it('reads admission classes from embedded Program.classes and manages embedded progressionHistory', async () => {
    const programModel = {
      findById: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue({
          _id: 'program-1',
          classes: [
            { _id: 'c2', capacity: 30, code: 'B', name: 'B' },
            { _id: 'c1', capacity: 25, code: 'A', name: 'A' },
          ],
        }),
      }),
    };
    const enrollmentModel = {
      aggregate: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue([{ _id: 'c1', memberCount: 5 }]),
      }),
      findById: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnThis(),
        lean: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue({
          _id: 'enrollment-1',
          progressionHistory: [
            {
              _id: 'prog-1',
              decidedByUserId: 'user-1',
              decision: 'PROMOTED',
              effectiveAt: new Date('2026-09-08T00:00:00.000Z'),
              evaluationCycleId: 'cycle-1',
              fromKstnYear: 1,
              toKstnYear: 2,
            },
          ],
        }),
      }),
      updateOne: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
      }),
    };
    const repository = new EnrollmentsRepository(
      enrollmentModel as never,
      programModel as never,
      {} as never,
    );

    await expect(repository.findAdmissionClass('program-1')).resolves.toEqual({
      classes: [
        { capacity: 25, classId: 'c1', memberCount: 5 },
        { capacity: 30, classId: 'c2', memberCount: 0 },
      ],
    });
    await expect(
      repository.findProgression('enrollment-1', 'cycle-1', 'PROMOTED'),
    ).resolves.toMatchObject({ _id: 'prog-1', decision: 'PROMOTED', enrollmentId: 'enrollment-1' });
    await repository.createProgression({
      cycleId: 'cycle-2',
      decidedByUserId: 'user-1',
      effectiveAt: new Date('2027-09-08T00:00:00.000Z'),
      enrollment: { _id: 'enrollment-1' } as never,
      fromKstnYear: 2,
      result: 'PROMOTED',
      toKstnYear: 3,
    });
    expect(enrollmentModel.updateOne).toHaveBeenCalledWith(
      { _id: 'enrollment-1' },
      {
        $push: {
          progressionHistory: expect.objectContaining({
            decision: 'PROMOTED',
            evaluationCycleId: 'cycle-2',
            fromKstnYear: 2,
            toKstnYear: 3,
          }),
        },
      },
      { session: undefined },
    );
    await repository.deleteProgression('enrollment-1', 'cycle-1', 'PROMOTED', {} as never);
    expect(enrollmentModel.updateOne).toHaveBeenCalledWith(
      {
        _id: 'enrollment-1',
        progressionHistory: { $elemMatch: { decision: 'PROMOTED', evaluationCycleId: 'cycle-1' } },
      },
      { $pull: { progressionHistory: { decision: 'PROMOTED', evaluationCycleId: 'cycle-1' } } },
      { session: expect.anything() },
    );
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
