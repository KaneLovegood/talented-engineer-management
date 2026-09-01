import { EnrollmentsService } from './enrollments.service';
import { EnrollmentsRepository } from './enrollments.repository';

class InMemoryEnrollmentsRepository {
  readonly enrollments: Array<Record<string, unknown>> = [];

  async createAdmission(input: Record<string, unknown>) {
    const existing = this.enrollments.find(
      (enrollment) =>
        enrollment.studentId === input.studentId &&
        enrollment.programId === input.programId &&
        enrollment.status === 'ACTIVE',
    );
    if (existing) return { created: false, enrollment: existing };

    const enrollment = {
      admittedAt: input.effectiveAt,
      classId: null,
      currentKstnYear: 1,
      entryCycleId: input.cycleId,
      programId: input.programId,
      programVersionId: input.programVersionId,
      status: 'ACTIVE',
      studentId: input.studentId,
    };
    this.enrollments.push(enrollment);
    return { created: true, enrollment };
  }
}

class InMemoryProgressionRepository extends InMemoryEnrollmentsRepository {
  readonly progressionHistory: Array<Record<string, unknown>> = [];

  constructor() {
    super();
    this.enrollments.push({
      currentKstnYear: 1,
      programId: '01991f90-5f6b-7000-8000-000000000002',
      status: 'ACTIVE',
      studentId: '01991f90-5f6b-7000-8000-000000000004',
    });
  }

  async findActiveEnrollment(studentId: string, programId: string) {
    return this.enrollments.find(
      (enrollment) => enrollment.studentId === studentId && enrollment.programId === programId,
    );
  }

  async advanceEnrollment(enrollment: Record<string, unknown>, toKstnYear: number) {
    enrollment.currentKstnYear = toKstnYear;
    return enrollment;
  }

  async createProgression(input: Record<string, unknown>) {
    this.progressionHistory.push(input);
  }

  async findProgression(enrollmentId: string, cycleId: string, result: string) {
    return this.progressionHistory.find(
      (history) =>
        (history.enrollment as { _id?: string })._id === enrollmentId &&
        history.cycleId === cycleId &&
        history.result === result,
    );
  }

  async completeEnrollment(enrollment: Record<string, unknown>) {
    enrollment.status = 'COMPLETED';
    return enrollment;
  }
}

describe('EnrollmentsService', () => {
  it('retains EnrollmentsRepository as the runtime DI token', () => {
    expect(Reflect.getMetadata('design:paramtypes', EnrollmentsService)).toEqual([
      EnrollmentsRepository,
    ]);
  });

  it('creates one active year-one enrollment for a published admission result', async () => {
    const repository = new InMemoryEnrollmentsRepository();
    const service = new EnrollmentsService(repository as never);
    const input = {
      cycleId: '01991f90-5f6b-7000-8000-000000000001',
      decidedByUserId: '01991f90-5f6b-7000-8000-000000000099',
      effectiveAt: new Date('2026-08-31T00:00:00.000Z'),
      programId: '01991f90-5f6b-7000-8000-000000000002',
      programVersionId: '01991f90-5f6b-7000-8000-000000000003',
      result: 'ADMITTED' as const,
      studentId: '01991f90-5f6b-7000-8000-000000000004',
      type: 'ADMISSION' as const,
    };

    await service.applyPublishedOutcome(input);
    await service.applyPublishedOutcome(input);

    expect(repository.enrollments).toEqual([
      {
        admittedAt: new Date('2026-08-31T00:00:00.000Z'),
        classId: null,
        currentKstnYear: 1,
        entryCycleId: '01991f90-5f6b-7000-8000-000000000001',
        programId: '01991f90-5f6b-7000-8000-000000000002',
        programVersionId: '01991f90-5f6b-7000-8000-000000000003',
        status: 'ACTIVE',
        studentId: '01991f90-5f6b-7000-8000-000000000004',
      },
    ]);
  });

  it('advances the active enrollment once for a published promotion result', async () => {
    const repository = new InMemoryProgressionRepository();
    const service = new EnrollmentsService(repository as never);
    const input = {
      cycleId: '01991f90-5f6b-7000-8000-000000000005',
      decidedByUserId: '01991f90-5f6b-7000-8000-000000000099',
      effectiveAt: new Date('2027-08-31T00:00:00.000Z'),
      programId: '01991f90-5f6b-7000-8000-000000000002',
      result: 'PROMOTED' as const,
      studentId: '01991f90-5f6b-7000-8000-000000000004',
      targetKstnYear: 2,
      type: 'PROMOTION' as const,
    };

    await service.applyPublishedOutcome(input as never);
    await service.applyPublishedOutcome(input as never);

    expect(repository.enrollments[0]).toMatchObject({ currentKstnYear: 2, status: 'ACTIVE' });
    expect(repository.progressionHistory).toEqual([
      {
        cycleId: '01991f90-5f6b-7000-8000-000000000005',
        decidedByUserId: '01991f90-5f6b-7000-8000-000000000099',
        effectiveAt: new Date('2027-08-31T00:00:00.000Z'),
        enrollment: repository.enrollments[0],
        fromKstnYear: 1,
        result: 'PROMOTED',
        toKstnYear: 2,
      },
    ]);
  });

  it('completes the active enrollment once for a published completion result', async () => {
    const repository = new InMemoryProgressionRepository();
    const service = new EnrollmentsService(repository as never);
    const input = {
      cycleId: '01991f90-5f6b-7000-8000-000000000006',
      decidedByUserId: '01991f90-5f6b-7000-8000-000000000099',
      effectiveAt: new Date('2028-08-31T00:00:00.000Z'),
      programId: '01991f90-5f6b-7000-8000-000000000002',
      result: 'COMPLETED' as const,
      studentId: '01991f90-5f6b-7000-8000-000000000004',
      type: 'COMPLETION' as const,
    };

    await service.applyPublishedOutcome(input as never);
    await service.applyPublishedOutcome(input as never);

    expect(repository.enrollments[0]).toMatchObject({ currentKstnYear: 1, status: 'COMPLETED' });
    expect(repository.progressionHistory).toEqual([
      {
        cycleId: '01991f90-5f6b-7000-8000-000000000006',
        decidedByUserId: '01991f90-5f6b-7000-8000-000000000099',
        effectiveAt: new Date('2028-08-31T00:00:00.000Z'),
        enrollment: repository.enrollments[0],
        fromKstnYear: 1,
        result: 'COMPLETED',
        toKstnYear: 1,
      },
    ]);
  });
});
