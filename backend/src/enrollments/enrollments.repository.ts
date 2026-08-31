import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { ClientSession, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AdmissionOutcome } from './enrollments.service';
import {
  EnrollmentProgressionHistoryEntity,
  type EnrollmentProgressionHistoryDocument,
} from './schemas/enrollment-progression-history.schema';
import {
  ProgramEnrollmentEntity,
  type ProgramEnrollmentDocument,
} from './schemas/program-enrollment.schema';

@Injectable()
export class EnrollmentsRepository {
  constructor(
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly enrollmentModel: Model<ProgramEnrollmentDocument>,
    @InjectModel(EnrollmentProgressionHistoryEntity.name)
    private readonly progressionModel: Model<EnrollmentProgressionHistoryDocument>,
  ) {}

  createAdmission(input: AdmissionOutcome, session?: ClientSession) {
    return this.enrollmentModel
      .findOneAndUpdate(
        { programId: input.programId, status: 'ACTIVE', studentId: input.studentId },
        {
          $setOnInsert: {
            _id: uuidv7(),
            admittedAt: input.effectiveAt,
            classId: null,
            currentKstnYear: 1,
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

  findActiveEnrollment(studentId: string, programId: string, session?: ClientSession) {
    const query = this.enrollmentModel.findOne({ programId, status: 'ACTIVE', studentId });
    if (session) query.session(session);
    return query.exec();
  }

  advanceEnrollment(enrollment: ProgramEnrollmentDocument, toKstnYear: number, session?: ClientSession) {
    return this.enrollmentModel
      .findOneAndUpdate(
        { _id: enrollment._id, status: 'ACTIVE' },
        { $set: { currentKstnYear: toKstnYear } },
        { returnDocument: 'after', session },
      )
      .exec();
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

  findProgression(
    enrollmentId: string,
    cycleId: string,
    result: 'PROMOTED' | 'COMPLETED',
    session?: ClientSession,
  ) {
    const query = this.progressionModel.findOne({
      decision: result,
      enrollmentId,
      evaluationCycleId: cycleId,
    });
    if (session) query.session(session);
    return query.exec();
  }

  async createProgression(
    input: {
      cycleId: string;
      decidedByUserId: string;
      effectiveAt: Date;
      enrollment: ProgramEnrollmentDocument;
      fromKstnYear: number;
      result: 'PROMOTED' | 'COMPLETED';
      toKstnYear: number;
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
          fromKstnYear: input.fromKstnYear,
          toKstnYear: input.toKstnYear,
        },
      ],
      { session },
    );
  }
}
