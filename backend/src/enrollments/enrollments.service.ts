import { Injectable } from '@nestjs/common';
import type { ClientSession } from 'mongoose';

import type { EnrollmentsRepository } from './enrollments.repository';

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
    if (input.type === 'ADMISSION') return this.repository.createAdmission(input, session);

    const enrollment = await this.repository.findActiveEnrollment(input.studentId, input.programId, session);
    if (!enrollment) throw new Error('Active enrollment not found.');
    if (await this.repository.findProgression(enrollment._id, input.cycleId, input.result, session)) {
      return enrollment;
    }

    const fromKstnYear = enrollment.currentKstnYear;
    const toKstnYear = input.type === 'PROMOTION' ? input.targetKstnYear : fromKstnYear;
    if (input.type === 'PROMOTION') {
      await this.repository.advanceEnrollment(enrollment, toKstnYear, session);
    } else {
      await this.repository.completeEnrollment(enrollment, session);
    }
    await this.repository.createProgression({
      cycleId: input.cycleId,
      decidedByUserId: input.decidedByUserId,
      effectiveAt: input.effectiveAt,
      enrollment,
      fromKstnYear,
      result: input.result,
      toKstnYear,
    }, session);
    return enrollment;
  }
}
