import {
  completeApprovedRosterApplications,
  promoteApprovedRosterApplications,
  retainUnapprovedRosterApplications,
} from '../../../../src/cycles/services/cycle-roster-progression';

describe('cycle-roster-progression', () => {
  it('promotes approved applications and updates program year', async () => {
    const cycle = {
      _id: 'cycle-1',
      type: 'PROMOTION',
      programId: 'prog-1',
    } as any;

    const mockApp = {
      _id: 'app-1',
      enrollmentId: 'enroll-1',
      status: 'APPROVED',
      studentId: 'student-1',
    };

    const mockEnrollment = {
      _id: 'enroll-1',
      status: 'ACTIVE',
      currentKstnYear: 1,
      programId: 'prog-1',
      studentId: 'student-1',
    };

    const applicationModel = {
      find: jest.fn().mockReturnValue({
        session: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([mockApp]),
        }),
      }),
      updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
    } as any;

    const enrollmentModel = {
      findById: jest.fn().mockReturnValue({
        session: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockEnrollment),
        }),
      }),
      updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
    } as any;

    const programModel = {
      updateOne: jest.fn().mockResolvedValue({}),
    } as any;

    await promoteApprovedRosterApplications(
      cycle,
      {
        applicationModel,
        enrollmentModel,
        programModel,
      },
      {} as any,
      'user-1',
    );

    expect(enrollmentModel.updateOne).toHaveBeenCalledWith(
      { _id: 'enroll-1', status: 'ACTIVE' },
      {
        $set: { currentKstnYear: 2 },
        $push: {
          progressionHistory: expect.objectContaining({
            createdAt: expect.any(Date),
            decidedByUserId: 'user-1',
            decision: 'PROMOTED',
            effectiveAt: expect.any(Date),
            evaluationCycleId: 'cycle-1',
            fromKstnYear: 1,
            toKstnYear: 2,
          }),
        },
      },
      { session: {} },
    );
    expect(programModel.updateOne).toHaveBeenCalledWith(
      { _id: 'prog-1' },
      { $max: { talentedEngineerYear: 2 } },
      { session: {} },
    );
    expect(applicationModel.updateOne).toHaveBeenCalledWith(
      { _id: 'app-1' },
      { $set: { outcomeStatus: 'CONTINUED' } },
      { session: {} },
    );
  });

  it('completes approved applications for COMPLETION cycle', async () => {
    const cycle = {
      _id: 'cycle-2',
      type: 'COMPLETION',
      programId: 'prog-1',
    } as any;

    const mockApp = {
      _id: 'app-2',
      enrollmentId: 'enroll-2',
      status: 'APPROVED',
      studentId: 'student-2',
    };

    const mockEnrollment = {
      _id: 'enroll-2',
      currentKstnYear: 4,
      programId: 'prog-1',
      status: 'ACTIVE',
      studentId: 'student-2',
    };

    const applicationModel = {
      find: jest.fn().mockReturnValue({
        session: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([mockApp]),
        }),
      }),
      updateOne: jest.fn().mockResolvedValue({}),
    } as any;

    const enrollmentModel = {
      findById: jest.fn().mockReturnValue({
        session: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockEnrollment),
        }),
      }),
      updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
    } as any;

    await completeApprovedRosterApplications(
      cycle,
      {
        applicationModel,
        enrollmentModel,
      },
      {} as any,
      'user-1',
    );

    expect(enrollmentModel.updateOne).toHaveBeenCalledWith(
      { _id: 'enroll-2', status: 'ACTIVE' },
      {
        $set: { status: 'COMPLETED' },
        $push: {
          progressionHistory: expect.objectContaining({
            createdAt: expect.any(Date),
            decidedByUserId: 'user-1',
            decision: 'COMPLETED',
            effectiveAt: expect.any(Date),
            evaluationCycleId: 'cycle-2',
            fromKstnYear: 4,
            toKstnYear: null,
          }),
        },
      },
      { session: {} },
    );
    expect(applicationModel.updateOne).toHaveBeenCalledWith(
      { _id: 'app-2' },
      { $set: { outcomeStatus: 'COMPLETED' } },
      { session: {} },
    );
  });

  it('retains unapproved and unsubmitted applications in their class without promoting year', async () => {
    const cycle = {
      _id: 'cycle-3',
      type: 'PROMOTION',
      programId: 'prog-1',
    } as any;

    const mockUnapprovedApp = {
      _id: 'app-3',
      enrollmentId: 'enroll-3',
      status: 'REJECTED',
      studentId: 'student-3',
    };

    const mockEnrollment = {
      _id: 'enroll-3',
      classId: 'class-1',
      currentKstnYear: 1,
      programId: 'prog-1',
      progressionHistory: [],
      status: 'ACTIVE',
      studentId: 'student-3',
    };

    const applicationModel = {
      find: jest.fn().mockReturnValue({
        session: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([mockUnapprovedApp]),
        }),
      }),
      updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
    } as any;

    const enrollmentModel = {
      findById: jest.fn().mockReturnValue({
        session: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockEnrollment),
        }),
      }),
      updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
    } as any;

    await retainUnapprovedRosterApplications(
      cycle,
      {
        applicationModel,
        enrollmentModel,
      },
      {} as any,
      'user-1',
    );

    expect(enrollmentModel.updateOne).toHaveBeenCalledWith(
      {
        _id: 'enroll-3',
        progressionHistory: {
          $not: { $elemMatch: { decision: 'RETAINED', evaluationCycleId: 'cycle-3' } },
        },
      },
      {
        $push: {
          progressionHistory: expect.objectContaining({
            createdAt: expect.any(Date),
            decidedByUserId: 'user-1',
            decision: 'RETAINED',
            effectiveAt: expect.any(Date),
            evaluationCycleId: 'cycle-3',
            fromKstnYear: 1,
            toKstnYear: 1,
          }),
        },
      },
      { session: {} },
    );
    expect(enrollmentModel.updateOne.mock.calls[0][1]).not.toHaveProperty('$set');
    expect(applicationModel.updateOne).not.toHaveBeenCalled();
  });

  it('does not push duplicate RETAINED progression history entry for the same cycle', async () => {
    const cycle = {
      _id: 'cycle-3',
      type: 'PROMOTION',
      programId: 'prog-1',
    } as any;

    const mockUnapprovedApp = {
      _id: 'app-3',
      enrollmentId: 'enroll-3',
      status: 'REJECTED',
      studentId: 'student-3',
    };

    const mockEnrollment = {
      _id: 'enroll-3',
      classId: 'class-1',
      currentKstnYear: 1,
      programId: 'prog-1',
      progressionHistory: [
        {
          _id: 'prog-existing',
          decidedByUserId: 'user-1',
          decision: 'RETAINED',
          effectiveAt: new Date(),
          evaluationCycleId: 'cycle-3',
          fromKstnYear: 1,
          toKstnYear: 1,
        },
      ],
      status: 'ACTIVE',
      studentId: 'student-3',
    };

    const applicationModel = {
      find: jest.fn().mockReturnValue({
        session: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([mockUnapprovedApp]),
        }),
      }),
      updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
    } as any;

    const enrollmentModel = {
      findById: jest.fn().mockReturnValue({
        session: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockEnrollment),
        }),
      }),
      updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
    } as any;

    await retainUnapprovedRosterApplications(
      cycle,
      {
        applicationModel,
        enrollmentModel,
      },
      {} as any,
      'user-1',
    );

    expect(enrollmentModel.updateOne).not.toHaveBeenCalled();
  });

  it('promotes a previously retained student from year 1 to year 2 during a year 2 cycle', async () => {
    const cycle = {
      _id: 'cycle-4',
      programId: 'prog-1',
      sourceKstnYear: 2,
      targetKstnYear: 3,
      type: 'PROMOTION',
    } as any;

    const mockApp = {
      _id: 'app-4',
      enrollmentId: 'enroll-4',
      status: 'APPROVED',
      studentId: 'student-4',
    };

    const mockEnrollment = {
      _id: 'enroll-4',
      classId: 'class-1',
      currentKstnYear: 1,
      programId: 'prog-1',
      status: 'ACTIVE',
      studentId: 'student-4',
    };

    const applicationModel = {
      find: jest.fn().mockReturnValue({
        session: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue([mockApp]),
        }),
      }),
      updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
    } as any;

    const enrollmentModel = {
      findById: jest.fn().mockReturnValue({
        session: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockEnrollment),
        }),
      }),
      updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
    } as any;

    await promoteApprovedRosterApplications(
      cycle,
      {
        applicationModel,
        enrollmentModel,
      },
      {} as any,
      'user-1',
    );

    expect(enrollmentModel.updateOne).toHaveBeenCalledWith(
      { _id: 'enroll-4', status: 'ACTIVE' },
      {
        $set: { currentKstnYear: 2 },
        $push: {
          progressionHistory: expect.objectContaining({
            createdAt: expect.any(Date),
            decidedByUserId: 'user-1',
            decision: 'PROMOTED',
            effectiveAt: expect.any(Date),
            evaluationCycleId: 'cycle-4',
            fromKstnYear: 1,
            toKstnYear: 2,
          }),
        },
      },
      { session: {} },
    );
  });
});
