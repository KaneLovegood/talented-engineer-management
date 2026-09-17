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

/**
 * Decision applied to a student already on a program roster. It targets the exact
 * enrollment frozen when the review cycle opened and never changes the class or
 * the entry cohort.
 */
export interface RosterOutcome {
  cycleId: string;
  decidedByUserId: string;
  effectiveAt: Date;
  enrollmentId: string;
  result: 'PROMOTED' | 'COMPLETED' | 'REMOVED';
}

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

      const programClass = assignment.classes.find((item) => item.memberCount < item.capacity!);
      if (!programClass) {
        throw new ConflictException({
          availableSeats: assignment.classes.reduce(
            (total, item) => total + Math.max(0, item.capacity! - item.memberCount),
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

    if (input.type === 'COMPLETION') {
      await this.repository.completeEnrollment(enrollment, session);
    }
    await this.repository.createProgression(
      {
        cycleId: input.cycleId,
        decidedByUserId: input.decidedByUserId,
        effectiveAt: input.effectiveAt,
        enrollment,
        fromKstnYear: null,
        result: input.result,
        toKstnYear: null,
      },
      session,
    );
    return enrollment;
  }

  /**
   * PROMOTED keeps the student enrolled, COMPLETED closes the enrollment and
   * REMOVED drops the student from the program. Re-running the same decision for
   * the same cycle is a no-op so a repeated publish has no extra effect.
   */
  async applyRosterOutcome(input: RosterOutcome, session?: ClientSession): Promise<unknown> {
    const enrollment = await this.repository.findEnrollmentById(input.enrollmentId, session);
    if (!enrollment) {
      throw new ConflictException({
        code: 'ENROLLMENT_NOT_FOUND',
        enrollmentId: input.enrollmentId,
      });
    }
    if (
      await this.repository.findProgression(enrollment._id, input.cycleId, input.result, session)
    ) {
      return enrollment;
    }
    if (enrollment.status !== 'ACTIVE') {
      throw new ConflictException({
        code: 'ENROLLMENT_NOT_ACTIVE',
        enrollmentId: enrollment._id,
        status: enrollment.status,
      });
    }
    if (input.result === 'COMPLETED') {
      await this.repository.completeEnrollmentById(enrollment._id, session);
    } else if (input.result === 'REMOVED') {
      await this.repository.removeEnrollment(enrollment._id, session);
    }
    await this.repository.createProgression(
      {
        cycleId: input.cycleId,
        decidedByUserId: input.decidedByUserId,
        effectiveAt: input.effectiveAt,
        enrollment,
        fromKstnYear: null,
        result: input.result,
        toKstnYear: null,
      },
      session,
    );
    return enrollment;
  }

  async assertAdmissionCapacity(programId: string, requiredSeats: number, session?: ClientSession) {
    const assignment = await this.repository.findAdmissionClass(programId, session);
    if (
      assignment.classes.length === 0 ||
      assignment.classes.some(
        (item) => !Number.isInteger(item.capacity) || item.capacity === null || item.capacity < 1,
      )
    ) {
      throw new ConflictException({ code: 'PROGRAM_CLASS_NOT_CONFIGURED' });
    }
    const availableSeats = assignment.classes.reduce(
      (total, item) => total + Math.max(0, item.capacity! - item.memberCount),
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
