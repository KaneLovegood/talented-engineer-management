import { ConflictException } from '@nestjs/common';
import type { ClientSession, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { ApplicationDocument } from '../../achievements/schemas/application.schema';
import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { EnrollmentProgressionHistoryDocument } from '../../enrollments/schemas/enrollment-progression-history.schema';
import type { ProgramEnrollmentDocument } from '../../enrollments/schemas/program-enrollment.schema';
import type { ProgramDocument } from '../../programs/schemas/program.schema';

interface Models {
  applicationModel: Model<ApplicationDocument>;
  enrollmentModel: Model<ProgramEnrollmentDocument>;
  progressionHistoryModel?: Model<EnrollmentProgressionHistoryDocument>;
  programModel?: Model<ProgramDocument>;
}

type Decision = 'PROMOTED' | 'COMPLETED' | 'REMOVED';

async function applyOutcomes(
  cycle: EvaluationCycleDocument,
  models: Models,
  session: ClientSession,
  decision: Decision,
  actorUserId = 'SYSTEM',
) {
  const applications = await models.applicationModel
    .find({
      evaluationCycleId: cycle._id,
      status: decision === 'REMOVED' ? 'REJECTED' : 'APPROVED',
    })
    .session(session)
    .exec();
  for (const app of applications) {
    if (!app.enrollmentId) {
      throw new ConflictException({ code: 'ENROLLMENT_NOT_FOUND' });
    }
    const outcome =
      decision === 'PROMOTED' ? 'CONTINUED' : decision === 'COMPLETED' ? 'COMPLETED' : null;
    // Already-confirmed legacy applications must never be applied a second time.
    if (outcome && app.outcomeStatus === outcome) {
      continue;
    }
    const enrollment = await models.enrollmentModel
      .findById(app.enrollmentId)
      .session(session)
      .exec();
    if (
      !enrollment ||
      enrollment.status !== 'ACTIVE' ||
      enrollment.programId !== cycle.programId ||
      enrollment.studentId !== app.studentId
    ) {
      throw new ConflictException({
        code: 'ENROLLMENT_NOT_ACTIVE',
        enrollmentId: app.enrollmentId,
      });
    }
    const fromYear = enrollment.currentKstnYear || 1;
    const toYear = cycle.targetKstnYear ?? fromYear + 1;
    if (
      decision === 'PROMOTED' &&
      (toYear !== fromYear + 1 ||
        (cycle.sourceKstnYear !== null &&
          cycle.sourceKstnYear !== undefined &&
          fromYear !== cycle.sourceKstnYear))
    ) {
      throw new ConflictException({
        code: 'ENROLLMENT_YEAR_CONFLICT',
        enrollmentId: app.enrollmentId,
      });
    }
    const changes =
      decision === 'PROMOTED'
        ? { currentKstnYear: toYear }
        : decision === 'COMPLETED'
          ? { status: 'COMPLETED' }
          : { classId: null, lastClassId: enrollment.classId ?? enrollment.lastClassId ?? null };
    const updated = await models.enrollmentModel.updateOne(
      { _id: enrollment._id, status: 'ACTIVE' },
      { $set: changes },
      { session },
    );
    if (updated.matchedCount !== 1) {
      throw new ConflictException({ code: 'ENROLLMENT_STATUS_CONFLICT' });
    }
    await models.progressionHistoryModel?.create(
      [
        {
          _id: uuidv7(),
          decidedByUserId: actorUserId,
          decision,
          effectiveAt: new Date(),
          enrollmentId: String(enrollment._id),
          evaluationCycleId: cycle._id,
          fromKstnYear: fromYear,
          toKstnYear: decision === 'PROMOTED' ? toYear : null,
        },
      ],
      { session },
    );
    if (outcome) {
      await models.applicationModel.updateOne(
        { _id: app._id },
        { $set: { outcomeStatus: outcome } },
        { session },
      );
    }
    if (decision === 'PROMOTED') {
      await models.programModel?.updateOne(
        { _id: cycle.programId },
        { $max: { talentedEngineerYear: toYear } },
        { session },
      );
    }
  }
}

export function promoteApprovedRosterApplications(
  cycle: EvaluationCycleDocument,
  models: Models,
  session: ClientSession,
  actorUserId?: string,
) {
  return applyOutcomes(cycle, models, session, 'PROMOTED', actorUserId);
}

export function completeApprovedRosterApplications(
  cycle: EvaluationCycleDocument,
  models: Models,
  session: ClientSession,
  actorUserId?: string,
) {
  return applyOutcomes(cycle, models, session, 'COMPLETED', actorUserId);
}

export function unassignUnapprovedRosterApplications(
  cycle: EvaluationCycleDocument,
  models: Models,
  session: ClientSession,
  actorUserId?: string,
) {
  return applyOutcomes(cycle, models, session, 'REMOVED', actorUserId);
}
