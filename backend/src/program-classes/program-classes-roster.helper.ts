import { ConflictException } from '@nestjs/common';
import type { ClientSession, Connection, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { ApplicationDocument } from '../achievements/schemas/application.schema';
import type { ApplicationStatusTransitionDocument } from '../achievements/schemas/application-status-transition.schema';
import type { EvaluationCycleDocument } from '../achievements/schemas/program-cycle.schema';
import type { AuthUserDocument, EmbeddedStudentProfile } from '../auth/schemas/auth-user.schema';
import type { ProgramEnrollmentDocument } from '../enrollments/schemas/program-enrollment.schema';

export function mapEmbeddedStudentProfile(
  accountId: string,
  profile?: EmbeddedStudentProfile | null,
) {
  if (!profile) {
    return null;
  }
  return {
    accountId,
    className: profile.className,
    cohort: profile.cohort,
    dateOfBirth: profile.dateOfBirth,
    phone: profile.phone,
    placeOfBirth: profile.placeOfBirth,
    publishedFields: profile.publishedFields ?? [],
    specialization: profile.specialization,
  };
}

export async function markSourceApplicationUnassigned(options: {
  actorUserId: string | null;
  applicationModel?: Model<ApplicationDocument>;
  applicationTransitionModel?: Model<ApplicationStatusTransitionDocument>;
  enrollmentId: string;
  entryCycleId: string;
  linkedApplicationId: string | null;
  previousClassId: string | null;
  session: ClientSession;
  studentId: string;
}): Promise<void> {
  const {
    actorUserId,
    applicationModel,
    applicationTransitionModel,
    enrollmentId,
    entryCycleId,
    linkedApplicationId,
    previousClassId,
    session,
    studentId,
  } = options;
  if (!applicationModel || !applicationTransitionModel) {
    return;
  }
  const candidates = await applicationModel
    .find({
      evaluationCycleId: entryCycleId,
      studentId,
      $or: [{ status: 'APPROVED', outcomeStatus: 'CLASS_ASSIGNED' }, { status: 'CLASS_ASSIGNED' }],
    })
    .sort({ attemptNumber: -1 })
    .session(session)
    .lean()
    .exec();
  if (candidates.length === 0) {
    return;
  }
  const byLink = linkedApplicationId
    ? candidates.filter((item) => String(item._id) === linkedApplicationId)
    : [];
  const byEnrollment = candidates.filter(
    (item) => String(item.enrollmentId ?? '') === enrollmentId,
  );
  const chosen =
    byLink.length === 1
      ? byLink[0]
      : byEnrollment.length === 1 && byLink.length === 0
        ? byEnrollment[0]
        : candidates.length === 1
          ? candidates[0]
          : null;
  if (!chosen) {
    throw new ConflictException({
      code: 'APPLICATION_UNASSIGN_AMBIGUOUS',
      message: 'Có nhiều hồ sơ đã xếp lớp phù hợp, không thể tự chọn để trả về.',
    });
  }
  const updated = await applicationModel
    .updateOne(
      { _id: chosen._id, status: chosen.status },
      { $set: { status: 'APPROVED', outcomeStatus: null } },
      { session },
    )
    .exec();
  if (updated.matchedCount !== 1) {
    throw new ConflictException({ code: 'APPLICATION_STATUS_CONFLICT' });
  }
  await applicationTransitionModel.create(
    [
      {
        _id: uuidv7(),
        action: 'UNASSIGN_CLASS',
        actorUserId,
        applicationId: String(chosen._id),
        applicationVersion: null,
        fromStatus: chosen.status,
        reason: null,
        revertedByTransitionId: null,
        revertsTransitionId: null,
        snapshot: {
          after: { status: 'APPROVED', outcomeStatus: null },
          before: {
            decisionEffect: (chosen as { decisionEffect?: unknown }).decisionEffect ?? null,
            decisionReason: (chosen as { decisionReason?: unknown }).decisionReason ?? null,
            enrollmentId: (chosen as { enrollmentId?: unknown }).enrollmentId ?? enrollmentId,
            result: (chosen as { result?: unknown }).result ?? null,
            scoreBreakdown: (chosen as { scoreBreakdown?: unknown }).scoreBreakdown ?? [],
            status: chosen.status,
            outcomeStatus: 'CLASS_ASSIGNED',
            totalScore: String(
              (chosen as { totalScore?: unknown }).totalScore?.toString?.() ?? '0',
            ),
          },
          effect: {
            afterClassId: null,
            beforeClassId: previousClassId,
            enrollmentId,
            kind: 'UNASSIGN_CLASS',
          },
        },
        toStatus: 'APPROVED',
      },
    ],
    { session },
  );
}

export async function assertProgramClassReadyToAnnounce(options: {
  applicationModel?: Model<ApplicationDocument>;
  classId: string;
  connection?: Connection;
  cycleModel?: Model<EvaluationCycleDocument>;
  enrollmentModel: Model<ProgramEnrollmentDocument>;
  programId: string;
}): Promise<void> {
  const { applicationModel, classId, connection, cycleModel, enrollmentModel, programId } = options;
  if (!cycleModel && typeof connection?.collection !== 'function') {
    return;
  }

  const enrollments = await enrollmentModel
    .find({ classId, status: 'ACTIVE' })
    .select('entryCycleId')
    .lean()
    .exec();
  const entryCycleIds = [
    ...new Set(
      enrollments
        .map((item) => item.entryCycleId)
        .filter((id): id is string => Boolean(id && String(id).trim())),
    ),
  ];

  const loadCycles = async (filter: Record<string, unknown>) => {
    if (cycleModel) {
      return cycleModel.find(filter).select('_id name proposal publishedAt type').lean().exec();
    }
    return connection!
      .collection('program_cycles')
      .find(filter as never, {
        projection: { _id: 1, name: 1, proposal: 1, publishedAt: 1, type: 1 },
      })
      .toArray() as Promise<any[]>;
  };

  if (entryCycleIds.length > 0) {
    const linkedCycles = await loadCycles({ _id: { $in: entryCycleIds } });
    const unapproved = linkedCycles.filter(
      (cycle) =>
        (!cycle.type || cycle.type === 'ADMISSION') &&
        cycle.proposal?.status !== 'APPROVED_BY_RECTOR',
    );
    if (unapproved.length > 0) {
      throw new ConflictException({
        code: 'CLASS_ANNOUNCE_REQUIRES_RECTOR_APPROVAL',
        message:
          'Chỉ có thể công bố lớp sau khi danh sách trúng tuyển đã được Ban Giám hiệu phê duyệt.',
      });
    }

    const now = new Date();
    for (const cycle of linkedCycles) {
      if (cycle.proposal?.status === 'APPROVED_BY_RECTOR' && !cycle.publishedAt && cycleModel) {
        await cycleModel
          .updateOne(
            { _id: cycle._id },
            {
              $set: {
                publishedAt: now,
                'proposal.publishedAt': cycle.proposal?.publishedAt ?? now,
              },
            },
          )
          .exec();
        if (applicationModel) {
          await applicationModel
            .updateMany(
              {
                evaluationCycleId: cycle._id,
                publishedAt: null,
                $or: [
                  { status: 'APPROVED', outcomeStatus: 'CLASS_ASSIGNED' },
                  { status: 'CLASS_ASSIGNED' },
                ],
              },
              { $set: { publishedAt: now } },
            )
            .exec();
        }
      }
    }
    return;
  }

  const programAdmissionCycles = await loadCycles({
    programId,
    $or: [{ type: 'ADMISSION' }, { type: { $exists: false } }],
  });
  if (
    programAdmissionCycles.length > 0 &&
    !programAdmissionCycles.some((cycle) => cycle.proposal?.status === 'APPROVED_BY_RECTOR')
  ) {
    throw new ConflictException({
      code: 'CLASS_ANNOUNCE_REQUIRES_RECTOR_APPROVAL',
      message:
        'Chỉ có thể công bố lớp sau khi danh sách trúng tuyển đã được Ban Giám hiệu phê duyệt.',
    });
  }
}

export async function queryClassEnrollmentsPage(options: {
  applicationModel?: Model<ApplicationDocument>;
  classId: string;
  cycleModel?: Model<EvaluationCycleDocument>;
  enrollmentModel: Model<ProgramEnrollmentDocument>;
  limit: number;
  page: number;
  search?: string;
  userModel: Model<AuthUserDocument>;
}) {
  const { applicationModel, classId, cycleModel, enrollmentModel, limit, page, search, userModel } =
    options;
  const filter: Record<string, unknown> = { classId, status: 'ACTIVE' };
  if (search) {
    const matchingUsers = await userModel
      .find({
        $or: [{ institutionalCode: new RegExp(search, 'i') }, { name: new RegExp(search, 'i') }],
      })
      .select('_id')
      .lean()
      .exec();
    filter.studentId = { $in: matchingUsers.map((item) => item._id) };
  }
  const total = await enrollmentModel.countDocuments(filter).exec();
  const enrollments = await enrollmentModel
    .find(filter)
    .sort({ createdAt: 1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .lean()
    .exec();
  const users = await userModel
    .find({ _id: { $in: enrollments.map((item) => item.studentId) } })
    .select('+avatarStorageKey avatarUrl institutionalCode institutionalEmail name studentProfile')
    .lean()
    .exec();
  const usersById = new Map(users.map((item) => [item._id.toString(), item]));
  const visibleEnrollments = enrollments.filter((item) => usersById.has(item.studentId));

  const programId = visibleEnrollments[0]?.programId;
  const evaluationStatusByEnrollmentId = new Map<string, 'APPROVED' | 'REJECTED' | 'UNSUBMITTED'>();
  if (programId && cycleModel && applicationModel) {
    const endedPromotionCycle = await cycleModel
      .findOne({ programId, type: 'PROMOTION', status: 'ENDED' })
      .sort({ endedAt: -1, createdAt: -1 })
      .select('_id')
      .lean()
      .exec();
    if (endedPromotionCycle) {
      const apps = await applicationModel
        .find({
          evaluationCycleId: endedPromotionCycle._id,
          enrollmentId: { $in: visibleEnrollments.map((e) => e._id) },
        })
        .select('enrollmentId outcomeStatus status submittedAt')
        .lean()
        .exec();
      for (const app of apps) {
        if (app.enrollmentId) {
          let evalStatus: 'APPROVED' | 'REJECTED' | 'UNSUBMITTED' = 'UNSUBMITTED';
          if (
            app.status === 'APPROVED' ||
            app.status === 'CONTINUED' ||
            app.outcomeStatus === 'CONTINUED'
          ) {
            evalStatus = 'APPROVED';
          } else if (app.status === 'REJECTED' && !app.submittedAt) {
            evalStatus = 'UNSUBMITTED';
          } else if (app.status === 'REJECTED') {
            evalStatus = 'REJECTED';
          } else if (app.status === 'DRAFT') {
            evalStatus = 'UNSUBMITTED';
          }
          evaluationStatusByEnrollmentId.set(String(app.enrollmentId), evalStatus);
        }
      }
    }
  }

  return {
    items: visibleEnrollments.map((enrollment) => {
      const user = usersById.get(enrollment.studentId)!;
      return {
        enrollment,
        evaluationStatus: evaluationStatusByEnrollmentId.get(String(enrollment._id)) ?? null,
        profile: mapEmbeddedStudentProfile(String(user._id), user.studentProfile),
        user,
      };
    }),
    total,
  };
}
