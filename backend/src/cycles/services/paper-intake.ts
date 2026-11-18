import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { ClientSession, Connection, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import { hasSubmittedSuccessfully } from '../../achievements/application-workflow';
import type { AchievementFileDocument } from '../../achievements/schemas/achievement-file.schema';
import type { ApplicationDocument } from '../../achievements/schemas/application.schema';
import type { ApplicationAchievementDocument } from '../../achievements/schemas/application-achievement.schema';
import type { FileDocument } from '../../achievements/schemas/file.schema';
import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { StudentAchievementDocument } from '../../achievements/schemas/student-achievement.schema';
import type { ApplicationLookupService } from '../../achievements/services/application-lookup.service';
import type { AuthUser } from '../../auth/auth.types';
import type { AuthUserDocument } from '../../auth/schemas/auth-user.schema';
import type { ProgramDocument } from '../../programs/schemas/program.schema';
import type { EvaluationCriterionDocument } from '../../scoring/schemas/scoring-criteria.schema';
import { isRosterCycleType } from '../cycle-type';
import type {
  ConfirmPaperApplicationDto,
  RecordPaperApplicationDto,
} from '../dto/record-paper-application.dto';
import type { CycleAccess } from './cycle-access';
import type { CycleAudit } from './cycle-audit';

/** Tiếp nhận + xác nhận hồ sơ giấy, tách từ program-cycles.service.ts (không đổi logic). */
export class PaperIntake {
  constructor(
    private readonly connection: Connection,
    private readonly cycleModel: Model<EvaluationCycleDocument>,
    private readonly programModel: Model<ProgramDocument>,
    private readonly applicationModel: Model<ApplicationDocument>,
    private readonly applicationAchievementModel: Model<ApplicationAchievementDocument>,
    private readonly studentAchievementModel: Model<StudentAchievementDocument>,
    private readonly achievementFileModel: Model<AchievementFileDocument>,
    private readonly fileModel: Model<FileDocument>,
    private readonly criterionModel: Model<EvaluationCriterionDocument>,
    private readonly authUserModel: Model<AuthUserDocument>,
    private readonly applicationLookups: ApplicationLookupService,
    private readonly access: CycleAccess,
    private readonly audit: CycleAudit,
  ) {}

  async recordPaperApplication(user: AuthUser, cycleId: string, dto: RecordPaperApplicationDto) {
    const cycle = await this.access.requirePaperCycle(user, cycleId);
    if (!cycle.allowPaperSubmission) {
      throw new BadRequestException({ code: 'PAPER_SUBMISSION_NOT_ALLOWED' });
    }
    const studentRecord = await this.authUserModel
      .findOne({
        institutionalCode: dto.studentCode.trim().toLowerCase(),
        role: 'STUDENT',
        status: 'ACTIVE',
      })
      .lean()
      .exec();
    if (!studentRecord) {
      throw new NotFoundException('Không tìm thấy sinh viên.');
    }
    const student = this.toAuthUser(studentRecord);
    await this.applicationLookups.loadCycleForStudent(student, cycleId, {
      allowSupplement: true,
    });
    const paperFormFileId = dto.paperFormFileId ?? dto.paperFormAttachmentId;
    if (paperFormFileId) {
      await this.requireAttachment(paperFormFileId);
    }

    const existingApplication = await this.findCurrentApplication(cycleId, student.id, {
      lean: true,
      select: { _id: 1, attemptNumber: 1, status: 1, submittedAt: 1 },
    });
    if (isRosterCycleType(cycle.type) && !existingApplication) {
      throw new NotFoundException({
        code: 'CYCLE_NOT_IN_ROSTER',
        message: 'Sinh viên không thuộc danh sách xét duyện của đợt này.',
      });
    }
    if (existingApplication?.status === 'REJECTED' && !isRosterCycleType(cycle.type)) {
      // A rejected attempt is final on admission cycles. Recording paper onto it would overwrite a
      // closed decision, so the student must go through re-application first.
      throw new ConflictException({
        code: 'APPLICATION_REAPPLY_REQUIRED',
        message:
          'Hồ sơ giấy đã được kết luận không đạt. Hãy để sinh viên sử dụng chức năng "Xét tuyển lại" trước khi ghi nhận bản giấy mới.',
      });
    }
    const updatablePaperStatuses = isRosterCycleType(cycle.type)
      ? ['DRAFT', 'NEEDS_SUPPLEMENT', 'REJECTED']
      : ['DRAFT', 'NEEDS_SUPPLEMENT'];
    if (existingApplication && !updatablePaperStatuses.includes(existingApplication.status)) {
      throw new ConflictException({ code: 'APPLICATION_ALREADY_DECIDED' });
    }

    const session = await this.connection.startSession();
    let applicationId = '';
    try {
      await session.withTransaction(async () => {
        applicationId = existingApplication?._id ?? uuidv7();
        const wasSubmitted = hasSubmittedSuccessfully(existingApplication);
        await this.lockPaperIntake(cycleId, wasSubmitted, session);
        const selections = dto.selections ?? [];
        await this.assertPaperSelections(student.id, cycle, selections, session);
        const paperFields = {
          applicationForm: { ...dto.applicationForm },
          decisionReason: null,
          paperFormFileId: paperFormFileId ?? null,
          paperReceivedAt: new Date(),
          recordedByUserId: user.id,
          requiresCriteriaResubmission: false,
          scoringRuleSetVersionId: cycle.scoringRuleSetVersionId,
          // Hồ sơ giấy (ghi nhận mới hay nộp bổ sung) đều chuẩn hóa về PENDING.
          status: 'PENDING' as const,
          studentProfileSnapshot: { ...dto.applicationForm },
          submissionMethod: 'PAPER' as const,
          submittedAt: new Date(),
          ...(wasSubmitted ? { lastResubmittedAt: new Date() } : {}),
        };
        if (existingApplication) {
          const updated = await this.applicationModel.updateOne(
            { _id: applicationId, status: existingApplication.status },
            {
              $set: paperFields,
              ...(wasSubmitted ? { $inc: { resubmitCount: 1, submissionRevision: 1 } } : {}),
            },
            { session },
          );
          if (updated.matchedCount !== 1) {
            throw new ConflictException({ code: 'APPLICATION_STATUS_CONFLICT' });
          }
          await this.applicationAchievementModel.deleteMany({ applicationId }, { session });
        } else {
          await this.applicationModel.create(
            [
              {
                _id: applicationId,
                evaluationCycleId: cycleId,
                studentId: student.id,
                attachedAchievements: [],
                attachedAchievementsMigratedAt: new Date(),
                ...paperFields,
              },
            ],
            { session },
          );
        }
        await this.createPaperSelectionSnapshots(applicationId, student.id, selections, session);
        await this.audit.createAudit(
          user,
          'RECORD_PAPER_APPLICATION',
          applicationId,
          null,
          null,
          dto.note ?? null,
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    return this.applicationModel.findById(applicationId).lean().exec();
  }

  async confirmPaper(
    user: AuthUser,
    cycleId: string,
    applicationId: string,
    dto: ConfirmPaperApplicationDto,
  ) {
    const cycle = await this.access.requirePaperCycle(user, cycleId);
    if (!cycle.allowPaperSubmission) {
      throw new BadRequestException({ code: 'PAPER_SUBMISSION_NOT_ALLOWED' });
    }
    const application = await this.applicationModel
      .findOne({ _id: applicationId, evaluationCycleId: cycleId, submissionMethod: 'PAPER' })
      .exec();
    if (!application) {
      throw new NotFoundException('Không tìm thấy hồ sơ giấy.');
    }
    if (application.status === 'APPROVED' || application.status === 'REJECTED') {
      throw new ConflictException({ code: 'APPLICATION_DECISION_ALREADY_FINAL' });
    }
    const paperFormFileId = dto.paperFormFileId ?? dto.paperFormAttachmentId;
    if (paperFormFileId) {
      await this.requireAttachment(paperFormFileId);
    }
    const isResubmission = application.requiresCriteriaResubmission === true;
    // A paper record that was already received is not a new submission, so it must
    // keep working while intake is paused.
    const wasReceived = hasSubmittedSuccessfully(application);
    if (isResubmission && (!dto.applicationForm || !dto.selections)) {
      throw new BadRequestException(
        'Hồ sơ giấy cần cập nhật biểu mẫu và tiêu chí trước khi nộp lại.',
      );
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.lockPaperIntake(cycleId, wasReceived, session);
        if (isResubmission) {
          await this.assertPaperSelections(application.studentId, cycle, dto.selections!, session);
          await this.applicationAchievementModel.deleteMany({ applicationId }, { session });
          await this.createPaperSelectionSnapshots(
            applicationId,
            application.studentId,
            dto.selections!,
            session,
          );
        }
        const updated = await this.applicationModel.updateOne(
          { _id: applicationId, status: application.status },
          {
            $set: {
              paperFormFileId: paperFormFileId ?? application.paperFormFileId,
              paperReceivedAt: new Date(),
              ...(isResubmission
                ? {
                    applicationForm: { ...dto.applicationForm! },
                    requiresCriteriaResubmission: false,
                    scoringRuleSetVersionId: cycle.scoringRuleSetVersionId,
                    status: 'PENDING',
                    studentProfileSnapshot: { ...dto.applicationForm! },
                    submittedAt: new Date(),
                  }
                : {}),
            },
          },
          { session },
        );
        if (updated.matchedCount !== 1) {
          throw new ConflictException({ code: 'APPLICATION_STATUS_CONFLICT' });
        }
        await this.audit.createAudit(
          user,
          'CONFIRM_PAPER_APPLICATION',
          applicationId,
          isResubmission ? application.toObject() : null,
          isResubmission ? { status: 'PENDING' } : null,
          dto.note ?? null,
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    return this.applicationModel.findById(applicationId).lean().exec();
  }

  /**
   * Paper intake obeys the same pause rule as online intake: only a first handover
   * is blocked. `hasSubmittedSuccessfully` comes from the record itself, never from
   * the operation the caller expects to perform.
   * Public để facade ủy quyền (spec hiện tại gọi qua `service as any`).
   */
  async lockPaperIntake(cycleId: string, alreadyReceived: boolean, session: ClientSession) {
    const blocksPausedIntake = !alreadyReceived;
    const result = await this.cycleModel.updateOne(
      {
        _id: cycleId,
        status: 'IN_PROGRESS',
        applicationStartAt: { $lte: new Date() },
        applicationEndAt: { $gt: new Date() },
        ...(blocksPausedIntake ? { intakePaused: { $ne: true } } : {}),
      },
      { $inc: { reviewRevision: 1 } },
      { session },
    );
    if (result.matchedCount === 1) {
      return;
    }
    if (!blocksPausedIntake) {
      const relaxed = await this.cycleModel.updateOne(
        {
          _id: cycleId,
          status: 'IN_PROGRESS',
          applicationStartAt: { $lte: new Date() },
        },
        { $inc: { reviewRevision: 1 } },
        { session },
      );
      if (relaxed.matchedCount === 1) {
        return;
      }
    }
    if (blocksPausedIntake) {
      const current = await this.cycleModel
        .findById(cycleId)
        .session(session)
        .select({ intakePaused: 1 })
        .lean()
        .exec();
      if (current?.intakePaused) {
        throw new ConflictException({ code: 'CYCLE_INTAKE_PAUSED' });
      }
    }
    throw new ConflictException({ code: 'CYCLE_NOT_ACCEPTING_APPLICATIONS' });
  }

  /** The student's current attempt inside a cycle, by highest attempt number. */
  private async findCurrentApplication(
    cycleId: string,
    studentId: string,
    options?: { lean?: boolean; select?: Record<string, 1>; session?: ClientSession },
  ) {
    const query = this.applicationModel
      .findOne({ evaluationCycleId: cycleId, studentId })
      .sort({ attemptNumber: -1 });
    if (options?.select) {
      query.select(options.select);
    }
    if (options?.session) {
      query.session(options.session);
    }
    if (options?.lean) {
      query.lean();
    }
    return query.exec();
  }

  private async assertPaperSelections(
    studentId: string,
    cycle: EvaluationCycleDocument,
    selections: Array<{ criterionCode: string; achievementIds: string[] }>,
    session: ClientSession,
  ) {
    const criteria = await this.criterionModel
      .find({ scoringRuleSetVersionId: cycle.scoringRuleSetVersionId })
      .select({ code: 1 })
      .session(session)
      .lean()
      .exec();
    const criterionCodes = new Set(criteria.map((criterion) => criterion.code));
    const achievementIds = [
      ...new Set(selections.flatMap((selection) => selection.achievementIds)),
    ];
    if (selections.some((selection) => !criterionCodes.has(selection.criterionCode))) {
      throw new BadRequestException('Có tiêu chí không thuộc đợt xét tuyển.');
    }
    const owned = await this.studentAchievementModel.countDocuments({
      _id: { $in: achievementIds },
      studentId,
    });
    if (owned !== achievementIds.length) {
      throw new NotFoundException('Không tìm thấy một hoặc nhiều thành tích khả dụng.');
    }
  }

  private async createPaperSelectionSnapshots(
    applicationId: string,
    studentId: string,
    selections: Array<{ criterionCode: string; achievementIds: string[] }>,
    session: ClientSession,
  ) {
    const achievementIds = [
      ...new Set(selections.flatMap((selection) => selection.achievementIds)),
    ];
    if (!achievementIds.length) {
      return;
    }
    const achievements = await this.studentAchievementModel
      .find({ _id: { $in: achievementIds }, studentId })
      .session(session)
      .lean()
      .exec();
    const evidenceLinks = await this.achievementFileModel
      .find({ achievementId: { $in: achievementIds }, deletedAt: null })
      .session(session)
      .lean()
      .exec();
    const files = await this.fileModel
      .find({ _id: { $in: evidenceLinks.map((link) => link.fileId) }, deletedAt: null })
      .session(session)
      .lean()
      .exec();
    const filesByAchievement = new Map<string, Array<Record<string, unknown>>>();
    const fileById = new Map(files.map((file) => [file._id, file]));
    for (const link of evidenceLinks) {
      const file = fileById.get(link.fileId);
      if (!file) {
        continue;
      }
      const snapshots = filesByAchievement.get(link.achievementId) ?? [];
      snapshots.push({
        checksum: file.checksum,
        fileId: file._id,
        originalName: file.originalName,
      });
      filesByAchievement.set(link.achievementId, snapshots);
    }
    const achievementById = new Map(
      achievements.map((achievement) => [achievement._id, achievement]),
    );
    const rows = selections.flatMap((selection) =>
      selection.achievementIds.map((achievementId) => {
        const achievement = achievementById.get(achievementId)!;
        return {
          _id: uuidv7(),
          achievementSnapshot: {
            attributes: achievement.attributes,
            files: filesByAchievement.get(achievementId) ?? [],
            issuedDate: achievement.issuedDate,
            issuer: achievement.issuer,
            level: achievement.level,
            numericValue: achievement.numericValue,
            status: achievement.status,
            textValue: achievement.textValue,
            title: achievement.title,
          },
          applicationId,
          criterionCode: selection.criterionCode.trim().toUpperCase(),
          reviewStatus: 'PENDING',
          sourceAchievementId: achievementId,
        };
      }),
    );
    await this.applicationAchievementModel.insertMany(rows, { session });
    await this.applicationModel.updateOne(
      { _id: applicationId },
      {
        $set: {
          attachedAchievements: rows.map(({ applicationId: _appId, ...r }) => ({
            ...r,
            reviewerComment: null,
            createdAt: new Date(),
          })),
          attachedAchievementsMigratedAt: new Date(),
        },
      },
      { session },
    );
  }

  private async requireAttachment(attachmentId: string) {
    const file = await this.fileModel.findOne({ _id: attachmentId, deletedAt: null }).lean().exec();
    if (!file) {
      throw new NotFoundException('Không tìm thấy tệp đơn giấy.');
    }
  }

  private toAuthUser(user: AuthUserDocument): AuthUser {
    return {
      createdAt: user.createdAt?.toISOString() ?? null,
      email: user.institutionalEmail,
      facultyCodes: user.facultyCodes,
      id: user._id.toString(),
      institutionalCode: user.institutionalCode,
      majorCodes: user.majorCodes,
      name: user.name,
      programIds: user.programIds,
      roleCodes: [user.role],
    };
  }
}
