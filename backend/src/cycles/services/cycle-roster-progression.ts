import { ConflictException } from '@nestjs/common';
import type { ClientSession, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { ApplicationDocument } from '../../achievements/schemas/application.schema';
import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import {
  getEnrollmentProgressionHistory,
  type ProgramEnrollmentDocument,
} from '../../enrollments/schemas/program-enrollment.schema';
import type { ProgramDocument } from '../../programs/schemas/program.schema';

interface Models {
  applicationModel: Model<ApplicationDocument>;
  enrollmentModel: Model<ProgramEnrollmentDocument>;
  programModel?: Model<ProgramDocument>;
}

type Decision = 'PROMOTED' | 'RETAINED' | 'COMPLETED';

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
      status: decision === 'RETAINED' ? 'REJECTED' : 'APPROVED',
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
    const toYear = fromYear + 1;
    if (decision === 'PROMOTED') {
      if (cycle.sourceCycleId) {
        if (
          (cycle.targetKstnYear !== null &&
            cycle.targetKstnYear !== undefined &&
            toYear !== cycle.targetKstnYear) ||
          (cycle.sourceKstnYear !== null &&
            cycle.sourceKstnYear !== undefined &&
            fromYear !== cycle.sourceKstnYear)
        ) {
          throw new ConflictException({
            code: 'ENROLLMENT_YEAR_CONFLICT',
            enrollmentId: app.enrollmentId,
          });
        }
      } else if (
        cycle.sourceKstnYear !== null &&
        cycle.sourceKstnYear !== undefined &&
        fromYear > cycle.sourceKstnYear
      ) {
        throw new ConflictException({
          code: 'ENROLLMENT_YEAR_CONFLICT',
          enrollmentId: app.enrollmentId,
        });
      }
    }
    // Nguyên tắc xét lên lớp: SV không đạt/không nộp KHÔNG bị đuổi khỏi lớp,
    // giữ nguyên status ACTIVE, classId và năm hiện tại (chỉ không lên lớp).
    const now = new Date();
    const progressionEntry = {
      _id: uuidv7(),
      createdAt: now,
      decidedByUserId: actorUserId,
      decision,
      effectiveAt: now,
      evaluationCycleId: cycle._id,
      fromKstnYear: fromYear,
      toKstnYear: decision === 'PROMOTED' ? toYear : decision === 'RETAINED' ? fromYear : null,
    };
    const alreadyRecorded = getEnrollmentProgressionHistory(enrollment).some(
      (entry) => entry.evaluationCycleId === cycle._id && entry.decision === decision,
    );
    if (decision !== 'RETAINED') {
      const changes =
        decision === 'PROMOTED' ? { currentKstnYear: toYear } : { status: 'COMPLETED' };
      const updateDoc: Record<string, unknown> = { $set: changes };
      if (!alreadyRecorded) {
        updateDoc.$push = { progressionHistory: progressionEntry };
      }
      const updated = await models.enrollmentModel.updateOne(
        { _id: enrollment._id, status: 'ACTIVE' },
        updateDoc,
        { session },
      );
      if (updated.matchedCount !== 1) {
        throw new ConflictException({ code: 'ENROLLMENT_STATUS_CONFLICT' });
      }
    } else if (!alreadyRecorded) {
      await models.enrollmentModel.updateOne(
        {
          _id: enrollment._id,
          progressionHistory: {
            $not: { $elemMatch: { decision, evaluationCycleId: cycle._id } },
          },
        },
        { $push: { progressionHistory: progressionEntry } },
        { session },
      );
    }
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

export function retainUnapprovedRosterApplications(
  cycle: EvaluationCycleDocument,
  models: Models,
  session: ClientSession,
  actorUserId?: string,
) {
  return applyOutcomes(cycle, models, session, 'RETAINED', actorUserId);
}
