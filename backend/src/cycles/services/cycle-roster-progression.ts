import type { ClientSession, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { ApplicationDocument } from '../../achievements/schemas/application.schema';
import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { EnrollmentProgressionHistoryDocument } from '../../enrollments/schemas/enrollment-progression-history.schema';
import type { ProgramEnrollmentDocument } from '../../enrollments/schemas/program-enrollment.schema';
import type { ProgramDocument } from '../../programs/schemas/program.schema';

export async function promoteApprovedRosterApplications(
  cycle: EvaluationCycleDocument,
  models: {
    applicationModel: Model<ApplicationDocument>;
    enrollmentModel: Model<ProgramEnrollmentDocument>;
    progressionHistoryModel?: Model<EnrollmentProgressionHistoryDocument>;
    programModel: Model<ProgramDocument>;
  },
  session: ClientSession,
  actorUserId?: string,
) {
  if (typeof models.applicationModel?.find !== 'function') {
    return;
  }
  const approvedApps = await models.applicationModel
    .find({ evaluationCycleId: cycle._id, status: 'APPROVED' })
    .session(session)
    .exec();
  let targetYear = 2;
  let hasPromoted = false;
  for (const app of approvedApps) {
    if (
      !app.enrollmentId ||
      app.outcomeStatus === 'CONTINUED' ||
      (app as any).result === 'PROMOTED' ||
      typeof models.enrollmentModel?.findById !== 'function'
    ) {
      continue;
    }
    const enrollment = await models.enrollmentModel
      .findById(app.enrollmentId)
      .session(session)
      .exec();
    if (enrollment && enrollment.status === 'ACTIVE') {
      const fromKstnYear = enrollment.currentKstnYear || 1;
      const toKstnYear = fromKstnYear + 1;
      targetYear = Math.max(targetYear, toKstnYear);
      if (typeof models.enrollmentModel?.updateOne === 'function') {
        await models.enrollmentModel.updateOne(
          { _id: enrollment._id },
          { $set: { currentKstnYear: toKstnYear } },
          { session },
        );
      }
      if (typeof models.progressionHistoryModel?.create === 'function') {
        try {
          await models.progressionHistoryModel.create(
            [
              {
                _id: uuidv7(),
                decidedByUserId: actorUserId || 'SYSTEM',
                decision: 'PROMOTED',
                effectiveAt: new Date(),
                enrollmentId: String(enrollment._id),
                evaluationCycleId: cycle._id,
                fromKstnYear,
                toKstnYear,
              },
            ],
            { session },
          );
        } catch {
          /* ignore duplicate progression */
        }
      }
      if (typeof models.applicationModel?.updateOne === 'function') {
        await models.applicationModel.updateOne(
          { _id: app._id },
          { $set: { outcomeStatus: 'CONTINUED', result: 'PROMOTED' } },
          { session },
        );
      }
      hasPromoted = true;
    }
  }
  if (hasPromoted && cycle.programId && typeof models.programModel?.updateOne === 'function') {
    await models.programModel.updateOne(
      { _id: cycle.programId },
      { $set: { talentedEngineerYear: targetYear } },
      { session },
    );
  }
}

export async function completeApprovedRosterApplications(
  cycle: EvaluationCycleDocument,
  models: {
    applicationModel: Model<ApplicationDocument>;
    enrollmentModel: Model<ProgramEnrollmentDocument>;
    progressionHistoryModel?: Model<EnrollmentProgressionHistoryDocument>;
  },
  session: ClientSession,
  actorUserId?: string,
) {
  if (typeof models.applicationModel?.find !== 'function') {
    return;
  }
  const approvedApps = await models.applicationModel
    .find({ evaluationCycleId: cycle._id, status: 'APPROVED' })
    .session(session)
    .exec();
  for (const app of approvedApps) {
    if (
      !app.enrollmentId ||
      app.outcomeStatus === 'COMPLETED' ||
      (app as any).result === 'COMPLETED'
    ) {
      continue;
    }
    if (typeof models.enrollmentModel?.updateOne === 'function') {
      await models.enrollmentModel.updateOne(
        { _id: app.enrollmentId },
        { $set: { status: 'COMPLETED' } },
        { session },
      );
    }
    if (typeof models.progressionHistoryModel?.create === 'function') {
      try {
        await models.progressionHistoryModel.create(
          [
            {
              _id: uuidv7(),
              decidedByUserId: actorUserId || 'SYSTEM',
              decision: 'COMPLETED',
              effectiveAt: new Date(),
              enrollmentId: String(app.enrollmentId),
              evaluationCycleId: cycle._id,
              fromKstnYear: null,
              toKstnYear: null,
            },
          ],
          { session },
        );
      } catch {
        /* ignore duplicate */
      }
    }
    if (typeof models.applicationModel?.updateOne === 'function') {
      await models.applicationModel.updateOne(
        { _id: app._id },
        { $set: { outcomeStatus: 'COMPLETED', result: 'COMPLETED' } },
        { session },
      );
    }
  }
}

export async function unassignUnapprovedRosterApplications(
  cycle: EvaluationCycleDocument,
  models: {
    applicationModel: Model<ApplicationDocument>;
    enrollmentModel: Model<ProgramEnrollmentDocument>;
    progressionHistoryModel?: Model<EnrollmentProgressionHistoryDocument>;
  },
  session: ClientSession,
  actorUserId?: string,
) {
  if (typeof models.applicationModel?.find !== 'function') {
    return;
  }
  const unapprovedApps = await models.applicationModel
    .find({
      evaluationCycleId: cycle._id,
      status: { $in: ['REJECTED', 'DRAFT'] },
    })
    .session(session)
    .exec();

  for (const app of unapprovedApps) {
    if (!app.enrollmentId || typeof models.enrollmentModel?.findById !== 'function') {
      continue;
    }
    const enrollment = await models.enrollmentModel
      .findById(app.enrollmentId)
      .session(session)
      .exec();

    if (enrollment && enrollment.status === 'ACTIVE' && enrollment.classId) {
      const oldClassId = enrollment.classId;
      if (typeof models.enrollmentModel?.updateOne === 'function') {
        await models.enrollmentModel.updateOne(
          { _id: enrollment._id },
          {
            $set: {
              classId: null,
              lastClassId: oldClassId,
            },
          },
          { session },
        );
      }
      if (typeof models.progressionHistoryModel?.create === 'function') {
        try {
          await models.progressionHistoryModel.create(
            [
              {
                _id: uuidv7(),
                decidedByUserId: actorUserId || 'SYSTEM',
                decision: 'REMOVED',
                effectiveAt: new Date(),
                enrollmentId: String(enrollment._id),
                evaluationCycleId: cycle._id,
                fromKstnYear: enrollment.currentKstnYear || 1,
                toKstnYear: null,
              },
            ],
            { session },
          );
        } catch {
          /* ignore duplicate */
        }
      }
      if (typeof models.applicationModel?.updateOne === 'function') {
        await models.applicationModel.updateOne(
          { _id: app._id },
          { $set: { outcomeStatus: 'REMOVED', result: 'REMOVED' } },
          { session },
        );
      }
    }
  }
}
