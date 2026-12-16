import { EnrollmentsRepository } from '../../../src/enrollments/enrollments.repository';
import { EnrollmentsService } from '../../../src/enrollments/enrollments.service';

class ClassCapacityRepository {
  readonly enrollments: Array<Record<string, unknown>> = [];

  async withTransaction<T>(work: (session: never) => Promise<T>) {
    return work({} as never);
  }
  async lockAllocation() {
    return undefined;
  }
  async findActiveEnrollments(programId: string, studentIds: string[]) {
    return this.enrollments.filter(
      (enrollment) =>
        enrollment.programId === programId &&
        enrollment.status === 'ACTIVE' &&
        studentIds.includes(enrollment.studentId as string),
    );
  }
  async createAdmissions(inputs: Array<Record<string, unknown>>) {
    return Promise.all(inputs.map((input) => this.createAdmission(input)));
  }

  constructor(readonly classes: Array<{ capacity: number; classId: string }>) {}

  async createAdmission(input: Record<string, unknown>) {
    const existing = this.enrollments.find(
      (enrollment) =>
        enrollment.studentId === input.studentId &&
        enrollment.programId === input.programId &&
        enrollment.status === 'ACTIVE',
    );
    if (existing) {
      return { created: false, enrollment: existing };
    }

    const enrollment = {
      admittedAt: input.effectiveAt,
      classId: input.classId ?? null,
      currentKstnYear: 1,
      entryCycleId: input.cycleId,
      programId: input.programId,
      status: 'ACTIVE',
      studentId: input.studentId,
    };
    this.enrollments.push(enrollment);
    return { created: true, enrollment };
  }

  async findActiveEnrollment(studentId: string, programId: string) {
    return this.enrollments.find(
      (enrollment) => enrollment.studentId === studentId && enrollment.programId === programId,
    );
  }

  async findAdmissionClass(programId: string) {
    const classes = this.classes.map((programClass) => ({
      ...programClass,
      memberCount: this.enrollments.filter(
        (enrollment) =>
          enrollment.programId === programId && enrollment.classId === programClass.classId,
      ).length,
    }));
    return { classes };
  }
}

class InMemoryEnrollmentsRepository {
  readonly enrollments: Array<Record<string, unknown>> = [];

  async withTransaction<T>(work: (session: never) => Promise<T>) {
    return work({} as never);
  }
  async lockAllocation() {
    return undefined;
  }
  async findActiveEnrollments(programId: string, studentIds: string[]) {
    return this.enrollments.filter(
      (enrollment) =>
        enrollment.programId === programId &&
        enrollment.status === 'ACTIVE' &&
        studentIds.includes(enrollment.studentId as string),
    );
  }
  async createAdmissions(inputs: Array<Record<string, unknown>>) {
    return Promise.all(inputs.map((input) => this.createAdmission(input)));
  }

  async createAdmission(input: Record<string, unknown>) {
    const existing = this.enrollments.find(
      (enrollment) =>
        enrollment.studentId === input.studentId &&
        enrollment.programId === input.programId &&
        enrollment.status === 'ACTIVE',
    );
    if (existing) {
      return { created: false, enrollment: existing };
    }

    const enrollment = {
      admittedAt: input.effectiveAt,
      classId: null,
      currentKstnYear: 1,
      entryCycleId: input.cycleId,
      programId: input.programId,
      status: 'ACTIVE',
      studentId: input.studentId,
    };
    this.enrollments.push(enrollment);
    return { created: true, enrollment };
  }

  async findActiveEnrollment(studentId: string, programId: string) {
    return this.enrollments.find(
      (enrollment) => enrollment.studentId === studentId && enrollment.programId === programId,
    );
  }

  async findAdmissionClass() {
    return { classes: [], studentsPerClass: null };
  }
}

class InMemoryProgressionRepository extends InMemoryEnrollmentsRepository {
  readonly progressionHistory: Array<Record<string, unknown>> = [];

  constructor() {
    super();
    this.enrollments.push({
      _id: 'enrollment-1',
      classId: 'class-a',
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

  async findEnrollmentById(enrollmentId: string) {
    return this.enrollments.find((enrollment) => enrollment._id === enrollmentId);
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

  async promoteEnrollment(enrollment: Record<string, unknown>, nextKstnYear: number) {
    enrollment.currentKstnYear = nextKstnYear;
    return enrollment;
  }

  async completeEnrollmentById(enrollmentId: string) {
    const enrollment = await this.findEnrollmentById(enrollmentId);
    if (enrollment) {
      enrollment.status = 'COMPLETED';
    }
    return enrollment;
  }

  async removeEnrollment(enrollmentId: string) {
    const enrollment = await this.findEnrollmentById(enrollmentId);
    if (enrollment) {
      enrollment.status = 'REMOVED';
    }
    return enrollment;
  }
}

describe('EnrollmentsService', () => {
  it('retains EnrollmentsRepository as the runtime DI token', () => {
    expect(Reflect.getMetadata('design:paramtypes', EnrollmentsService)).toEqual([
      EnrollmentsRepository,
    ]);
  });

  it('rejects admission when classes are not configured', async () => {
    const repository = new InMemoryEnrollmentsRepository();
    const service = new EnrollmentsService(repository as never);
    const input = {
      cycleId: '01991f90-5f6b-7000-8000-000000000001',
      decidedByUserId: '01991f90-5f6b-7000-8000-000000000099',
      effectiveAt: new Date('2026-08-31T00:00:00.000Z'),
      programId: '01991f90-5f6b-7000-8000-000000000002',
      result: 'ADMITTED' as const,
      studentId: '01991f90-5f6b-7000-8000-000000000004',
      type: 'ADMISSION' as const,
    };

    await expect(service.applyPublishedOutcome(input)).rejects.toMatchObject({
      response: { code: 'PROGRAM_CLASS_NOT_CONFIGURED' },
    });
  });

  it('skips a full smaller class, assigns the next class, and sums unequal available seats', async () => {
    const repository = new ClassCapacityRepository([
      { capacity: 1, classId: 'class-a' },
      { capacity: 3, classId: 'class-b' },
    ]);
    repository.enrollments.push(
      { classId: 'class-a', programId: 'program-1', status: 'ACTIVE', studentId: 'student-a' },
      { classId: 'class-b', programId: 'program-1', status: 'ACTIVE', studentId: 'student-b' },
    );
    const service = new EnrollmentsService(repository as never);
    const base = {
      cycleId: '01991f90-5f6b-7000-8000-000000000001',
      decidedByUserId: '01991f90-5f6b-7000-8000-000000000099',
      effectiveAt: new Date('2026-08-31T00:00:00.000Z'),
      programId: 'program-1',
      result: 'ADMITTED' as const,
      type: 'ADMISSION' as const,
    };

    await expect(service.assertAdmissionCapacity('program-1', 3)).rejects.toMatchObject({
      response: { availableSeats: 2, code: 'PROGRAM_CLASS_CAPACITY_EXCEEDED', requiredSeats: 3 },
    });
    await service.applyPublishedOutcome({ ...base, studentId: 'student-1' });

    expect(repository.enrollments.map((enrollment) => enrollment.classId)).toEqual([
      'class-a',
      'class-b',
      'class-b',
    ]);
  });

  it('rejects admission when class capacity is not configured', async () => {
    const repository = {
      enrollments: [] as any[],
      async withTransaction(work: (session: never) => Promise<unknown>) {
        return work({} as never);
      },
      async lockAllocation() {
        return undefined;
      },
      async findActiveEnrollments() {
        return [];
      },
      async createAdmission(input: any) {
        const enrollment = { ...input, status: 'ACTIVE', currentKstnYear: 1 };
        this.enrollments.push(enrollment);
        return enrollment;
      },
      async findActiveEnrollment() {
        return null;
      },
      async findAdmissionClass() {
        return {
          classes: [
            { classId: 'class-b', memberCount: 2 },
            { classId: 'class-a', memberCount: 0 },
          ],
          studentsPerClass: null,
        };
      },
    };
    const service = new EnrollmentsService(repository as never);
    await expect(
      service.applyPublishedOutcome({
        cycleId: 'cycle-1',
        decidedByUserId: 'user-1',
        effectiveAt: new Date(),
        programId: 'program-1',
        result: 'ADMITTED',
        studentId: 'student-1',
        type: 'ADMISSION',
      }),
    ).rejects.toMatchObject({
      response: { code: 'PROGRAM_CLASS_NOT_CONFIGURED' },
    });
  });

  it('rejects an admission when every configured class is full', async () => {
    const repository = new ClassCapacityRepository([{ capacity: 1, classId: 'class-a' }]);
    const service = new EnrollmentsService(repository as never);
    const base = {
      cycleId: '01991f90-5f6b-7000-8000-000000000001',
      decidedByUserId: '01991f90-5f6b-7000-8000-000000000099',
      effectiveAt: new Date('2026-08-31T00:00:00.000Z'),
      programId: '01991f90-5f6b-7000-8000-000000000002',
      result: 'ADMITTED' as const,
      type: 'ADMISSION' as const,
    };

    await service.applyPublishedOutcome({ ...base, studentId: 'student-1' });

    await expect(
      service.applyPublishedOutcome({ ...base, studentId: 'student-2' }),
    ).rejects.toMatchObject({
      response: {
        availableSeats: 0,
        code: 'PROGRAM_CLASS_CAPACITY_EXCEEDED',
        requiredSeats: 1,
      },
    });
  });

  it('records a roster promotion and increments KSTN year', async () => {
    const repository = new InMemoryProgressionRepository();
    const service = new EnrollmentsService(repository as never);

    await service.applyRosterOutcome({
      cycleId: 'cycle-1',
      decidedByUserId: 'major-head-1',
      effectiveAt: new Date('2026-09-08T00:00:00.000Z'),
      enrollmentId: 'enrollment-1',
      result: 'PROMOTED',
    });

    expect(repository.enrollments[0]).toMatchObject({
      classId: 'class-a',
      currentKstnYear: 2,
      status: 'ACTIVE',
    });
    expect(repository.progressionHistory[0]).toMatchObject({
      fromKstnYear: 1,
      result: 'PROMOTED',
      toKstnYear: 2,
    });
  });

  it('increments the enrollment year for a published promotion result', async () => {
    const repository = new InMemoryProgressionRepository();
    const service = new EnrollmentsService(repository as never);
    const input = {
      cycleId: '01991f90-5f6b-7000-8000-000000000005',
      decidedByUserId: '01991f90-5f6b-7000-8000-000000000099',
      effectiveAt: new Date('2027-08-31T00:00:00.000Z'),
      programId: '01991f90-5f6b-7000-8000-000000000002',
      result: 'PROMOTED' as const,
      studentId: '01991f90-5f6b-7000-8000-000000000004',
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
        fromKstnYear: null,
        result: 'COMPLETED',
        toKstnYear: null,
      },
    ]);
  });
});
