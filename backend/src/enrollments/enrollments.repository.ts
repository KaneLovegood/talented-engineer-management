import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { ClientSession, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import {
  type ProgramClassDocument,
  ProgramClassEntity,
} from '../program-classes/schemas/program-class.schema';
import { type ProgramDocument, ProgramEntity } from '../programs/schemas/program.schema';
import type { AdmissionOutcome } from './enrollments.service';
import {
  type EnrollmentProgressionHistoryDocument,
  EnrollmentProgressionHistoryEntity,
} from './schemas/enrollment-progression-history.schema';
import {
  type ProgramEnrollmentDocument,
  ProgramEnrollmentEntity,
} from './schemas/program-enrollment.schema';

@Injectable()
export class EnrollmentsRepository {
  constructor(
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly enrollmentModel: Model<ProgramEnrollmentDocument>,
    @InjectModel(EnrollmentProgressionHistoryEntity.name)
    private readonly progressionModel: Model<EnrollmentProgressionHistoryDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(ProgramClassEntity.name)
    private readonly programClassModel: Model<ProgramClassDocument>,
  ) {}

  createAdmission(input: AdmissionOutcome & { classId?: string | null }, session?: ClientSession) {
    return this.enrollmentModel
      .findOneAndUpdate(
        { programId: input.programId, status: 'ACTIVE', studentId: input.studentId },
        {
          $setOnInsert: {
            _id: uuidv7(),
            admittedAt: input.effectiveAt,
            classId: input.classId ?? null,
            entryCycleId: input.cycleId,
            programId: input.programId,
            programVersionId: input.programVersionId,
            status: 'ACTIVE',
            studentId: input.studentId,
          },
        },
        { returnDocument: 'after', session, upsert: true },
      )
      .exec();
  }

  async findAdmissionClass(programId: string, session?: ClientSession) {
    const programQuery = this.programModel.findById(programId).select('studentsPerClass');
    if (session) {
      programQuery.session(session);
    }
    const program = await programQuery.lean().exec();

    const classesQuery = this.programClassModel
      .find({ programId })
      .sort({ code: 1 })
      .select('_id capacity');
    if (session) {
      classesQuery.session(session);
    }
    const classes = await classesQuery.lean().exec();
    const members: Array<{ capacity: number | null; classId: string; memberCount: number }> = [];
    for (const programClass of classes) {
      const countQuery = this.enrollmentModel.countDocuments({
        classId: programClass._id,
        status: 'ACTIVE',
      });
      if (session) {
        countQuery.session(session);
      }
      members.push({
        capacity: programClass.capacity ?? program?.studentsPerClass ?? null,
        classId: programClass._id,
        memberCount: await countQuery.exec(),
      });
    }
    return { classes: members };
  }

  findActiveEnrollment(studentId: string, programId: string, session?: ClientSession) {
    const query = this.enrollmentModel.findOne({ programId, status: 'ACTIVE', studentId });
    if (session) {
      query.session(session);
    }
    return query.exec();
  }

  completeEnrollment(enrollment: ProgramEnrollmentDocument, session?: ClientSession) {
    return this.enrollmentModel
      .findOneAndUpdate(
        { _id: enrollment._id, status: 'ACTIVE' },
        { $set: { status: 'COMPLETED' } },
        { returnDocument: 'after', session },
      )
      .exec();
  }

  findEnrollmentById(enrollmentId: string, session?: ClientSession) {
    const query = this.enrollmentModel.findById(enrollmentId);
    if (session) {
      query.session(session);
    }
    return query.exec();
  }

  /** Marks an enrollment as removed from the program without touching its class or cohort. */
  removeEnrollment(enrollmentId: string, session?: ClientSession) {
    return this.enrollmentModel
      .findOneAndUpdate(
        { _id: enrollmentId, status: 'ACTIVE' },
        { $set: { status: 'REMOVED' } },
        { returnDocument: 'after', session },
      )
      .exec();
  }

  completeEnrollmentById(enrollmentId: string, session?: ClientSession) {
    return this.enrollmentModel
      .findOneAndUpdate(
        { _id: enrollmentId, status: 'ACTIVE' },
        { $set: { status: 'COMPLETED' } },
        { returnDocument: 'after', session },
      )
      .exec();
  }

  findProgression(
    enrollmentId: string,
    cycleId: string,
    result: 'PROMOTED' | 'COMPLETED' | 'REMOVED',
    session?: ClientSession,
  ) {
    const query = this.progressionModel.findOne({
      decision: result,
      enrollmentId,
      evaluationCycleId: cycleId,
    });
    if (session) {
      query.session(session);
    }
    return query.exec();
  }

  async createProgression(
    input: {
      cycleId: string;
      decidedByUserId: string;
      effectiveAt: Date;
      enrollment: ProgramEnrollmentDocument;
      fromKstnYear?: number | null;
      result: 'PROMOTED' | 'COMPLETED' | 'REMOVED';
      toKstnYear?: number | null;
    },
    session?: ClientSession,
  ) {
    const enrollment = input.enrollment;
    await this.progressionModel.create(
      [
        {
          _id: uuidv7(),
          decidedByUserId: input.decidedByUserId,
          decision: input.result,
          effectiveAt: input.effectiveAt,
          enrollmentId: enrollment._id,
          evaluationCycleId: input.cycleId,
          fromKstnYear: input.fromKstnYear ?? null,
          toKstnYear: input.toKstnYear ?? null,
        },
      ],
      { session },
    );
  }
}
