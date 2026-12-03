import { ConflictException, NotFoundException } from '@nestjs/common';
import type { ClientSession, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { ApplicationDocument } from '../../achievements/schemas/application.schema';
import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { ProgramEnrollmentDocument } from '../../enrollments/schemas/program-enrollment.schema';
import type { ProgramDocument } from '../../programs/schemas/program.schema';

export interface MandatoryRosterSeedDeps {
  applicationModel: Model<ApplicationDocument>;
  cycleModel: Model<EvaluationCycleDocument>;
  enrollmentModel: Model<ProgramEnrollmentDocument>;
  programModel: Model<ProgramDocument>;
}

/**
 * Freezes or re-seeds mandatory DRAFT applications for PROMOTION/COMPLETION cycles
 * (used both on initial cycle opening and when re-seeding after active-edit completion).
 */
export async function seedMandatoryRosterForCycle(
  cycle: EvaluationCycleDocument,
  deps: MandatoryRosterSeedDeps,
  session: ClientSession,
): Promise<number> {
  const existingCount = await deps.applicationModel
    .countDocuments({ evaluationCycleId: cycle._id })
    .session(session)
    .exec();
  if (existingCount > 0) {
    return existingCount;
  }

  const program = await deps.programModel.findById(cycle.programId).session(session).exec();
  if (!program) {
    throw new NotFoundException('Program not found');
  }

  const selectedIds = cycle.rosterEnrollmentIds ?? [];
  if (cycle.sourceCycleId) {
    const source = await deps.cycleModel.findById(cycle.sourceCycleId).session(session).exec();
    if (
      !source ||
      source.status !== 'ENDED' ||
      source.endReason === 'CANCELLED' ||
      source.type !== cycle.type ||
      source.programId !== cycle.programId ||
      !selectedIds.length
    ) {
      throw new ConflictException({ code: 'INVALID_SUPPLEMENTARY_ROSTER' });
    }
    const eligible = await deps.applicationModel
      .find({
        evaluationCycleId: source._id,
        status: 'REJECTED',
        enrollmentId: { $in: selectedIds },
      })
      .session(session)
      .exec();
    if (new Set(eligible.map((app) => app.enrollmentId)).size !== selectedIds.length) {
      throw new ConflictException({ code: 'INVALID_SUPPLEMENTARY_ROSTER' });
    }
    cycle.sourceKstnYear = source.sourceKstnYear;
    cycle.targetKstnYear = source.targetKstnYear;
    if (cycle.type === 'PROMOTION' && !cycle.targetKstnYear) {
      throw new ConflictException({ code: 'SOURCE_CYCLE_YEAR_MISSING' });
    }
  } else {
    if (selectedIds.length) {
      throw new ConflictException({ code: 'SOURCE_CYCLE_REQUIRED' });
    }
    cycle.sourceKstnYear = program.talentedEngineerYear || 1;
    cycle.targetKstnYear = cycle.type === 'PROMOTION' ? cycle.sourceKstnYear + 1 : null;
  }

  const yearFilter = cycle.sourceKstnYear
    ? selectedIds.length
      ? {
          $or: [
            { currentKstnYear: cycle.sourceKstnYear },
            ...(cycle.sourceKstnYear === 1
              ? [{ currentKstnYear: null }, { currentKstnYear: { $exists: false } }]
              : []),
          ],
        }
      : {
          $or: [
            { currentKstnYear: { $lte: cycle.sourceKstnYear } },
            { currentKstnYear: null },
            { currentKstnYear: { $exists: false } },
          ],
        }
    : {};

  const enrollments = await deps.enrollmentModel
    .find({
      programId: cycle.programId,
      status: 'ACTIVE',
      ...(selectedIds.length ? { _id: { $in: selectedIds } } : {}),
      ...yearFilter,
    })
    .session(session)
    .lean()
    .exec();

  if (selectedIds.length && enrollments.length !== selectedIds.length) {
    throw new ConflictException({ code: 'ENROLLMENT_YEAR_CONFLICT' });
  }
  if (!enrollments.length) {
    throw new ConflictException({
      code: 'CYCLE_ROSTER_EMPTY',
      message: 'Chương trình chưa có sinh viên đang học để lập danh sách xét duyệt bắt buộc.',
    });
  }

  await deps.applicationModel.insertMany(
    enrollments.map((enrollment) => ({
      _id: uuidv7(),
      enrollmentId: enrollment._id,
      evaluationCycleId: cycle._id,
      scoringRuleSetVersionId: cycle.scoringRuleSetVersionId,
      status: 'DRAFT',
      studentId: enrollment.studentId,
      submissionMethod: 'ONLINE',
      attachedAchievements: [],
    })),
    { ordered: true, session },
  );
  return enrollments.length;
}
