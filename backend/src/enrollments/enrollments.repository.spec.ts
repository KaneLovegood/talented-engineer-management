import { model } from 'mongoose';

import { EnrollmentsRepository } from './enrollments.repository';
import { ProgramEnrollmentSchema } from './schemas/program-enrollment.schema';

describe('EnrollmentsRepository', () => {
  it('creates admissions without a KSTN year', () => {
    const exec = jest.fn();
    const findOneAndUpdate = jest.fn().mockReturnValue({ exec });
    const repository = new EnrollmentsRepository(
      { findOneAndUpdate } as never,
      {} as never,
      {} as never,
      {} as never,
    );

    repository.createAdmission({
      cycleId: 'cycle-1',
      decidedByUserId: 'user-1',
      effectiveAt: new Date('2026-09-08T00:00:00.000Z'),
      programId: 'program-1',
      programVersionId: 'version-1',
      result: 'ADMITTED',
      studentId: 'student-1',
      type: 'ADMISSION',
    });

    expect(findOneAndUpdate.mock.calls[0][1].$setOnInsert).not.toHaveProperty('currentKstnYear');
  });

  it('validates a new enrollment without a KSTN year', async () => {
    const ProgramEnrollment = model('ProgramEnrollmentWithoutKstnYear', ProgramEnrollmentSchema);
    const enrollment = new ProgramEnrollment({
      admittedAt: new Date('2026-09-08T00:00:00.000Z'),
      entryCycleId: 'cycle-1',
      programId: 'program-1',
      programVersionId: 'version-1',
      status: 'ACTIVE',
      studentId: 'student-1',
    });

    await expect(enrollment.validate()).resolves.toBeUndefined();
  });
});
