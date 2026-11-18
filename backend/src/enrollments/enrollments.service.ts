import { ConflictException, Injectable } from '@nestjs/common';
import type { ClientSession } from 'mongoose';

import type { ApplicationDecisionEffect } from '../achievements/schemas/application.schema';
import { EnrollmentsRepository } from './enrollments.repository';

export interface AdmissionOutcome {
  cycleId: string;
  decidedByUserId: string;
  effectiveAt: Date;
  programId: string;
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
  result: 'PROMOTED' | 'RETAINED' | 'COMPLETED' | 'REMOVED';
}

@Injectable()
export class EnrollmentsService {
  constructor(private readonly repository: EnrollmentsRepository) {}

  reverseDecisionEffect(
    effect: ApplicationDecisionEffect,
    cycleId: string,
    session: ClientSession,
  ) {
    return this.repository.reverseDecisionEffect(effect, cycleId, session);
  }

  findActiveEnrollment(studentId: string, programId: string, session?: ClientSession) {
    return this.repository.findActiveEnrollment(studentId, programId, session);
  }

  async applyAdmissionOutcomes(
    inputs: AdmissionOutcome[],
    session?: ClientSession,
  ): Promise<unknown> {
    if (!inputs.length) {
      return [];
    }
    if (!session) {
      return this.repository.withTransaction((transaction) =>
        this.applyAdmissionOutcomes(inputs, transaction),
      );
    }
    const programId = inputs[0].programId;
    if (inputs.some((input) => input.programId !== programId)) {
      throw new ConflictException('Không thể phân lớp cho nhiều chương trình trong một đợt.');
    }
    await this.repository.lockAllocation(programId, session);
    const existing = await this.repository.findActiveEnrollments(
      programId,
      inputs.map((input) => input.studentId),
      session,
    );
    const seen = new Set(existing.map((enrollment) => enrollment.studentId));
    const pending = inputs.filter((input) => {
      if (seen.has(input.studentId)) {
        return false;
      }
      seen.add(input.studentId);
      return true;
    });
    if (!pending.length) {
      return existing;
    }
    const assignment = await this.assertAdmissionCapacity(programId, pending.length, session);
    let classIndex = 0;
    const admissions = pending.map((input) => {
      while (
        assignment.classes[classIndex].memberCount >= assignment.classes[classIndex].capacity
      ) {
        classIndex++;
      }
      const programClass = assignment.classes[classIndex];
      programClass.memberCount++;
      return { ...input, classId: programClass.classId };
    });
    return this.repository.createAdmissions(admissions, session);
  }

  /**
   * Nút "Cho vào lớp" cho SV đã có enrollment ACTIVE nhưng chưa có lớp
   * (từng bị Bỏ khỏi lớp): xếp lại vào lớp còn chỗ thay vì no-op im lặng
   * như applyAdmissionOutcomes (vốn lọc bỏ SV đã có enrollment).
   */ async assignClassToUnassignedEnrollment(
    enrollmentId: string,
    programId: string,
    session?: ClientSession,
  ): Promise<unknown> {
    if (!session) {
      return this.repository.withTransaction((transaction) =>
        this.assignClassToUnassignedEnrollment(enrollmentId, programId, transaction),
      );
    }
    return this.repository.assignClassToUnassigned(enrollmentId, programId, session);
  }

  async applyPublishedOutcome(input: PublishedOutcome, session?: ClientSession): Promise<unknown> {
    if (input.type === 'ADMISSION') {
      return this.applyAdmissionOutcomes([input], session);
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

    let fromKstnYear: number | null = null;
    let toKstnYear: number | null = null;
    if (input.type === 'PROMOTION') {
      fromKstnYear = enrollment.currentKstnYear || 1;
      toKstnYear = fromKstnYear + 1;
      await this.repository.promoteEnrollment(enrollment, toKstnYear, session);
    } else if (input.type === 'COMPLETION') {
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

  /**
   * PROMOTED keeps the student enrolled, COMPLETED closes the enrollment and
   * REMOVED drops the student from the program. Re-running the same decision for
   * the same cycle is a no-op so a repeated decision has no extra effect.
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
    let fromKstnYear: number | null = null;
    let toKstnYear: number | null = null;
    if (input.result === 'PROMOTED') {
      fromKstnYear = enrollment.currentKstnYear || 1;
      toKstnYear = fromKstnYear + 1;
      await this.repository.promoteEnrollment(enrollment, toKstnYear, session);
    } else if (input.result === 'RETAINED') {
      // Không đạt xét lên lớp: giữ nguyên lớp, giữ ACTIVE và giữ nguyên năm hiện tại.
      fromKstnYear = enrollment.currentKstnYear || 1;
      toKstnYear = fromKstnYear;
    } else if (input.result === 'COMPLETED') {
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

  linkAdmissionApplication(enrollmentId: string, applicationId: string, session: ClientSession) {
    return this.repository.linkAdmissionApplication(enrollmentId, applicationId, session);
  }

  relinkAdmissionSource(
    enrollmentId: string,
    source: { admissionApplicationId: string | null; entryCycleId: string },
    session: ClientSession,
  ) {
    return this.repository.relinkAdmissionSource(enrollmentId, source, session);
  }

  deleteCreatedEnrollment(enrollmentId: string, applicationId: string, session: ClientSession) {
    return this.repository.deleteCreatedEnrollment(enrollmentId, applicationId, session);
  }

  reopenCompletedEnrollment(enrollmentId: string, session: ClientSession) {
    return this.repository.reopenCompletedEnrollment(enrollmentId, session);
  }

  restoreClassAssignment(
    enrollmentId: string,
    programId: string,
    classId: string,
    session: ClientSession,
  ) {
    return this.repository.restoreClassAssignment(enrollmentId, programId, classId, session);
  }

  findProgression(
    enrollmentId: string,
    cycleId: string,
    result: 'PROMOTED' | 'RETAINED' | 'COMPLETED' | 'REMOVED',
    session?: ClientSession,
  ) {
    return this.repository.findProgression(enrollmentId, cycleId, result, session);
  }

  deleteProgression(
    enrollmentId: string,
    cycleId: string,
    result: 'PROMOTED' | 'RETAINED' | 'COMPLETED' | 'REMOVED',
    session: ClientSession,
  ) {
    return this.repository.deleteProgression(enrollmentId, cycleId, result, session);
  }
}
