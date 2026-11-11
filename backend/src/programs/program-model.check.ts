import 'dotenv/config';

import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import { createConnection } from 'mongoose';

import { type AuditLogDocument, AuditLogSchema } from '../database/schemas/audit-log.schema';
import { EnrollmentsRepository } from '../enrollments/enrollments.repository';
import { type AdmissionOutcome, EnrollmentsService } from '../enrollments/enrollments.service';
import {
  type ProgramEnrollmentDocument,
  ProgramEnrollmentSchema,
} from '../enrollments/schemas/program-enrollment.schema';
import { ProgramClassesRepository } from '../program-classes/program-classes.repository';
import {
  type ProgramClassDocument,
  ProgramClassSchema,
} from '../program-classes/schemas/program-class.schema';
import { ProgramsRepository } from './programs.repository';
import { type ProgramDocument, ProgramSchema } from './schemas/program.schema';

async function check() {
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is required.');
  }
  const connection = await createConnection(process.env.MONGODB_URI, {
    dbName: `kstn_program_check_${randomUUID().slice(0, 8)}`,
    serverSelectionTimeoutMS: 10000,
  }).asPromise();
  try {
    const programs = connection.model<ProgramDocument>('ProgramEntity', ProgramSchema);
    const classes = connection.model<ProgramClassDocument>(
      'ProgramClassEntity',
      ProgramClassSchema,
    );
    const enrollments = connection.model<ProgramEnrollmentDocument>(
      'ProgramEnrollmentEntity',
      ProgramEnrollmentSchema,
    );
    const audits = connection.model<AuditLogDocument>('AuditLogEntity', AuditLogSchema);
    await Promise.all([programs.init(), classes.init(), enrollments.init(), audits.init()]);
    const user = { id: 'major-head', roleCodes: ['MAJOR_HEAD'] } as never;
    const repository = new ProgramsRepository(
      connection,
      {} as never,
      {} as never,
      audits,
      {} as never,
      programs,
      classes,
      enrollments,
    );
    const enrollmentRepository = new EnrollmentsRepository(
      enrollments,
      {} as never,
      programs,
      classes,
      connection,
    );
    const service = new EnrollmentsService(enrollmentRepository);
    const classRepository = new ProgramClassesRepository(
      programs,
      classes,
      enrollments,
      {} as never,
      {} as never,
      audits,
      connection,
    );
    const admission = (studentId: string): AdmissionOutcome => ({
      cycleId: 'cycle',
      decidedByUserId: 'major-head',
      effectiveAt: new Date(),
      programId: 'program',
      result: 'ADMITTED',
      studentId,
      type: 'ADMISSION',
    });
    await programs.create({
      _id: 'program',
      code: 'SE_K18',
      name: 'SE',
      majorCode: 'SE',
      facultyCode: 'FIT',
      entryCohortCode: 'K18',
      entryYear: 2022,
      status: 'DRAFT',
      createdByUserId: 'major-head',
    });
    await repository.updateProgramDetails(
      'program',
      { entryCohortCode: 'K19', entryYear: 2023 },
      user,
    );
    assert.equal((await programs.findById('program').lean())?.entryYear, 2023);
    assert.equal((await programs.findById('program').lean())?.entryCohortCode, 'K19');
    await programs.create({
      code: 'SE_K20',
      name: 'SE',
      majorCode: 'SE',
      facultyCode: 'FIT',
      entryCohortCode: 'K20',
      entryYear: 2024,
      status: 'DRAFT',
      createdByUserId: 'major-head',
    });
    await assert.rejects(
      repository.updateProgramDetails('program', { entryCohortCode: 'K20', entryYear: 2024 }, user),
      { status: 409 },
    );
    await repository.updateProgramStatus('program', 'ACTIVE', 'DRAFT', user);
    const audit = await audits.findOne({ action: 'UPDATE_PROGRAM_STATUS' }).lean();
    assert.deepEqual(audit?.beforeState, { status: 'DRAFT' });
    assert.deepEqual(audit?.afterState, { status: 'ACTIVE' });
    await classes.create([
      { _id: 'a', programId: 'program', code: 'A', name: 'A', capacity: 1 },
      { _id: 'b', programId: 'program', code: 'B', name: 'B', capacity: 25 },
      { _id: 'c', programId: 'program', code: 'C', name: 'C', capacity: 75 },
    ]);
    await enrollments.create({
      studentId: 'existing',
      programId: 'program',
      classId: 'a',
      status: 'ACTIVE',
      entryCycleId: 'previous',
      admittedAt: new Date(),
    });
    await assert.rejects(
      repository.updateProgramDetails('program', { entryCohortCode: 'K21', entryYear: 2025 }, user),
      { status: 409 },
    );
    let reads = 0;
    let writes = 0;
    const loadClasses = enrollmentRepository.findAdmissionClass.bind(enrollmentRepository);
    const insertAdmissions = enrollmentRepository.createAdmissions.bind(enrollmentRepository);
    enrollmentRepository.findAdmissionClass = (...args) => {
      reads++;
      return loadClasses(...args);
    };
    enrollmentRepository.createAdmissions = (...args) => {
      writes++;
      return insertAdmissions(...args);
    };
    const outcomes = Array.from({ length: 100 }, (_, index) => admission(`student-${index}`));
    await service.applyAdmissionOutcomes(outcomes);
    assert.equal(reads, 1);
    assert.equal(writes, 1);
    assert.equal((await enrollments.findOne({ studentId: 'student-0' }).lean())?.classId, 'b');
    assert.equal((await enrollments.findOne({ studentId: 'student-25' }).lean())?.classId, 'c');
    await service.applyAdmissionOutcomes(outcomes);
    assert.equal(await enrollments.countDocuments(), 101);
    await assert.rejects(service.applyAdmissionOutcomes([admission('overflow')]), { status: 409 });
    assert.equal(await enrollments.countDocuments(), 101);

    await Promise.all([classes.deleteMany({}), enrollments.deleteMany({})]);
    await classes.create({
      _id: 'target',
      programId: 'program',
      code: 'A',
      name: 'A',
      capacity: 1,
    });
    await enrollments.create({
      _id: 'moving',
      studentId: 'moving',
      programId: 'program',
      classId: null,
      status: 'ACTIVE',
      entryCycleId: 'previous',
      admittedAt: new Date(),
    });
    const results = await Promise.allSettled([
      service.applyAdmissionOutcomes([admission('new')]),
      classRepository.moveEnrollment('moving', null, 'target', 'program'),
    ]);
    assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
    assert.equal(await enrollments.countDocuments({ classId: 'target', status: 'ACTIVE' }), 1);
    await assert.rejects(classRepository.deleteClass('target', 'program'), { status: 409 });
    await assert.rejects(classRepository.updateClass('target', { capacity: 0 }, 'program'), {
      status: 409,
    });
    const historical = await enrollments.findOneAndUpdate(
      { classId: 'target' },
      { $set: { status: 'COMPLETED' } },
      { returnDocument: 'after' },
    );
    await classRepository.deleteClass('target', 'program');
    const { ApplicationViewService } =
      await import('../achievements/services/application-view.service.js');
    const mapper = Object.assign(Object.create(ApplicationViewService.prototype), {
      applicationAchievementModel: {
        find: () => ({
          sort() {
            return this;
          },
          lean() {
            return this;
          },
          exec: async () => [],
        }),
      },
      evaluationCycleModel: {
        findById: () => ({ exec: async () => ({ name: 'Review', programId: 'program' }) }),
      },
      programModel: programs,
      programEnrollmentModel: enrollments,
    }) as {
      mapApplication(
        input: Record<string, unknown>,
      ): Promise<{ enrollment: { class: unknown; classId: string } }>;
    };
    const detail = await mapper.mapApplication({
      _id: 'historical-application',
      enrollmentId: historical!._id,
    });
    assert.equal(detail.enrollment.class, null);
    assert.equal(detail.enrollment.classId, 'target');
    await programs.updateOne({ _id: 'program' }, { $set: { status: 'INACTIVE' } });
    await classRepository.createClass('program', 'NEW', 'New', 30);
    assert.equal(await classes.countDocuments({ code: 'NEW' }), 1);
    console.log(
      'Passed: draft cohort persistence, uniqueness, status audit, 100-student batch, idempotency, overflow rollback, last-seat concurrency, deleted class history.',
    );
  } finally {
    try {
      if (connection.name.startsWith('kstn_program_check_')) {
        await connection.dropDatabase();
      }
    } finally {
      await connection.close();
    }
  }
}

check().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
