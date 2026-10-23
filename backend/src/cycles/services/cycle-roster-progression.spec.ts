import {
  completeApprovedRosterApplications,
  promoteApprovedRosterApplications,
} from './cycle-roster-progression';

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
    };

    const mockEnrollment = {
      _id: 'enroll-1',
      status: 'ACTIVE',
      currentKstnYear: 1,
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
      updateOne: jest.fn().mockResolvedValue({}),
    } as any;

    const progressionHistoryModel = {
      create: jest.fn().mockResolvedValue([]),
    } as any;

    const programModel = {
      updateOne: jest.fn().mockResolvedValue({}),
    } as any;

    await promoteApprovedRosterApplications(
      cycle,
      {
        applicationModel,
        enrollmentModel,
        progressionHistoryModel,
        programModel,
      },
      {} as any,
      'user-1',
    );

    expect(enrollmentModel.updateOne).toHaveBeenCalledWith(
      { _id: 'enroll-1' },
      { $set: { currentKstnYear: 2 } },
      { session: {} },
    );
    expect(progressionHistoryModel.create).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          decision: 'PROMOTED',
          enrollmentId: 'enroll-1',
          fromKstnYear: 1,
          toKstnYear: 2,
        }),
      ]),
      { session: {} },
    );
    expect(programModel.updateOne).toHaveBeenCalledWith(
      { _id: 'prog-1' },
      { $set: { talentedEngineerYear: 2 } },
      { session: {} },
    );
    expect(applicationModel.updateOne).toHaveBeenCalledWith(
      { _id: 'app-1' },
      { $set: { outcomeStatus: 'CONTINUED', result: 'PROMOTED' } },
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
      updateOne: jest.fn().mockResolvedValue({}),
    } as any;

    const progressionHistoryModel = {
      create: jest.fn().mockResolvedValue([]),
    } as any;

    await completeApprovedRosterApplications(
      cycle,
      {
        applicationModel,
        enrollmentModel,
        progressionHistoryModel,
      },
      {} as any,
      'user-1',
    );

    expect(enrollmentModel.updateOne).toHaveBeenCalledWith(
      { _id: 'enroll-2' },
      { $set: { status: 'COMPLETED' } },
      { session: {} },
    );
    expect(applicationModel.updateOne).toHaveBeenCalledWith(
      { _id: 'app-2' },
      { $set: { outcomeStatus: 'COMPLETED', result: 'COMPLETED' } },
      { session: {} },
    );
  });
});
