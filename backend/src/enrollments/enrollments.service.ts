import { ConflictException, Injectable } from '@nestjs/common';
import type { ClientSession } from 'mongoose';

import { EnrollmentsRepository } from './enrollments.repository';

export interface AdmissionOutcome {
  cycleId: string;
  decidedByUserId: string;
  effectiveAt: Date;
  programId: string;
  programVersionId: string;
  result: 'ADMITTED';
  studentId: string;
  type: 'ADMISSION';
}

export interface PromotionOutcome {
  cycleId: string;
  decidedByUserId: string;
  effectiveAt: Date;
  programId: string;
  result: 'PROMOTED';
  studentId: string;
  targetKstnYear: number;
  type: 'PROMOTION';
}

export interface CompletionOutcome {
  cycleId: string;
  decidedByUserId: string;
  effectiveAt: Date;
  programId: string;
  result: 'COMPLETED';
  studentId: string;
  type: 'COMPLETION';
}

export type PublishedOutcome = AdmissionOutcome | PromotionOutcome | CompletionOutcome;

@Injectable()
export class EnrollmentsService {
  constructor(private readonly repository: EnrollmentsRepository) {}

  async applyPublishedOutcome(input: PublishedOutcome, session?: ClientSession): Promise<unknown> {
    if (input.type === 'ADMISSION') {
      const existing = await this.repository.findActiveEnrollment(
        input.studentId,
        input.programId,
        session,
      );
      if (existing) {
        return existing;
      }

      const assignment = await this.assertAdmissionCapacity(input.programId, 1, session);

      const programClass = assignment.classes.find(
        (item) => item.memberCount < assignment.studentsPerClass!,
      );
      if (!programClass) {
        throw new ConflictException({
          availableSeats: assignment.classes.reduce(
            (total, item) => total + Math.max(0, assignment.studentsPerClass! - item.memberCount),
            0,
          ),
          code: 'PROGRAM_CLASS_CAPACITY_EXCEEDED',
          requiredSeats: 1,
        });
      }
      return this.repository.createAdmission({ ...input, classId: programClass.classId }, session);
    }

    const enrollment = await this.repository.findActiveEnrollment(
      input.studentId,
      input.programId,
      session,
    );
    if (!enrollment) {
      throw new Error('Active enrollment not found.');
    }
    if (
      await this.repository.findProgression(enrollment._id, input.cycleId, input.result, session)
    ) {
      return enrollment;
    }

    const fromKstnYear = enrollment.currentKstnYear;
    const toKstnYear = input.type === 'PROMOTION' ? input.targetKstnYear : fromKstnYear;
    if (input.type === 'PROMOTION') {
      await this.repository.advanceEnrollment(enrollment, toKstnYear, session);
    } else {
      await this.repository.completeEnrollment(enrollment, session);
    }
    await this.repository.createProgression(
      {
        cycleId: input.cycleId,
        decidedByUserId: input.decidedByUserId,
        effectiveAt: input.effectiveAt,
        enrollment,
        fromKstnYear,
        result: input.result,
        toKstnYear,
      },
      session,
    );
    return enrollment;
  }

  async assertAdmissionCapacity(programId: string, requiredSeats: number, session?: ClientSession) {
    const assignment = await this.repository.findAdmissionClass(programId, session);
    if (assignment.classes.length === 0 || assignment.studentsPerClass === null) {
      throw new ConflictException({ code: 'PROGRAM_CLASS_NOT_CONFIGURED' });
    }
    const availableSeats = assignment.classes.reduce(
      (total, item) => total + Math.max(0, assignment.studentsPerClass! - item.memberCount),
      0,
    );
    if (availableSeats < requiredSeats) {
      throw new ConflictException({
        availableSeats,
        code: 'PROGRAM_CLASS_CAPACITY_EXCEEDED',
        requiredSeats,
      });
    }
    return assignment;
  }
}
