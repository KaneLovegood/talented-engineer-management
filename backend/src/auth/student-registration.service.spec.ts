import { compare } from 'bcrypt';

import { StudentRegistrationService } from './student-registration.service';

jest.mock('bcrypt', () => ({ compare: jest.fn(), hash: jest.fn() }));

describe('StudentRegistrationService', () => {
  it('creates a student profile in the same transaction as the account', async () => {
    jest.mocked(compare).mockResolvedValue(true);
    const transaction = { withTransaction: jest.fn(async (callback) => callback()), endSession: jest.fn() };
    const authUserModel = { create: jest.fn().mockResolvedValue([{ _id: { toString: () => 'user-1' } }]) };
    const studentProfileModel = { create: jest.fn().mockResolvedValue(undefined) };
    const store = {
      clear: jest.fn().mockResolvedValue(undefined),
      getOtp: jest.fn().mockResolvedValue('otp-hash'),
      getPending: jest.fn().mockResolvedValue({
        cohort: 'K22',
        email: 'student@example.edu.vn',
        fullName: 'Student Name',
        majorCode: 'SE',
        majorId: 'major-1',
        passwordHash: 'password-hash',
        studentCode: 'student-1',
      }),
    };
    const service = new StudentRegistrationService(
      store as never,
      { get: jest.fn(), getOrThrow: jest.fn().mockReturnValue('sender@example.edu.vn') } as never,
      { startSession: jest.fn().mockResolvedValue(transaction) } as never,
      authUserModel as never,
      studentProfileModel as never,
      {} as never,
    );

    await service.verify({ otp: '123456', registrationToken: 'registration-token' });

    expect(authUserModel.create).toHaveBeenCalledWith(
      [expect.objectContaining({ personType: 'STUDENT', role: 'STUDENT' })],
      { session: transaction },
    );
    expect(studentProfileModel.create).toHaveBeenCalledWith(
      [expect.objectContaining({ userId: 'user-1' })],
      { session: transaction },
    );
  });
});
