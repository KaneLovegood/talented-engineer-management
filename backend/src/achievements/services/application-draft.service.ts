import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type ClientSession, Connection, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../../auth/auth.types';
import { isRosterCycleType } from '../../cycles/cycle-type';
import { type EvaluationCriterionDocument } from '../../scoring/schemas/scoring-criteria.schema';
import type { StudentApplicationResponse } from '../achievement.types';
import { isAdmissionCycleType } from '../application-eligibility';
import { APPLICATION_SUBMISSION_CHANGED } from '../application-submission';
import {
  hasSubmittedSuccessfully as hasSubmittedSuccessfullyFor,
  RESUBMITTABLE_APPLICATION_STATUSES,
} from '../application-workflow';
import { SaveApplicationDraftDto } from '../dto/save-application-draft.dto';
import { assertStudent } from '../lib/achievement-utils';
import {
  type AchievementFileDocument,
  AchievementFileEntity,
} from '../schemas/achievement-file.schema';
import {
  type ApplicationDocument,
  ApplicationEntity,
  type ApplicationStatus,
  type AttachedAchievement,
} from '../schemas/application.schema';
import {
  type ApplicationAchievementDocument,
  ApplicationAchievementEntity,
} from '../schemas/application-achievement.schema';
import { type FileDocument, FileEntity } from '../schemas/file.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../schemas/program-cycle.schema';
import {
  type StudentAchievementDocument,
  StudentAchievementEntity,
} from '../schemas/student-achievement.schema';
import { ApplicationLockService } from './application-lock.service';
import { ApplicationLookupService } from './application-lookup.service';
import { ApplicationViewService } from './application-view.service';

/**
 * Lưu nháp hồ sơ sinh viên: validate selections theo tiêu chí đợt và ghi
 * selection/form nháp tách khỏi bản đã nộp. Được AchievementsService
 * (facade) khởi tạo nội bộ và ủy quyền toàn bộ API lưu nháp.
 */
@Injectable()
export class ApplicationDraftService {
  constructor(
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(StudentAchievementEntity.name)
    private readonly studentAchievementModel: Model<StudentAchievementDocument>,
    @InjectModel(ApplicationAchievementEntity.name)
    private readonly applicationAchievementModel: Model<ApplicationAchievementDocument>,
    @InjectModel(AchievementFileEntity.name)
    private readonly achievementFileModel: Model<AchievementFileDocument>,
    @InjectModel(FileEntity.name)
    private readonly fileModel: Model<FileDocument>,
    private readonly connection: Connection,
    private readonly applicationLookups: ApplicationLookupService,
    private readonly applicationLocks: ApplicationLockService,
    private readonly applicationViews: ApplicationViewService,
  ) {}

  async saveApplicationDraft(
    user: AuthUser,
    cycleId: string,
    dto: SaveApplicationDraftDto,
  ): Promise<StudentApplicationResponse> {
    assertStudent(user);
    const student =
      typeof this.connection.collection === 'function'
        ? await this.connection.collection('students').findOne({ accountId: user.id })
        : null;
    if (student) {
      const hasPhone = Boolean((student.phone as string | undefined)?.trim());
      const hasDob = Boolean(student.dateOfBirth);
      const hasClass = Boolean((student.className as string | undefined)?.trim());
      if (!hasPhone || !hasDob || !hasClass) {
        throw new BadRequestException({
          code: 'STUDENT_PROFILE_INCOMPLETE',
          message:
            'Vui lòng cập nhật đầy đủ thông tin cá nhân (Số điện thoại, Ngày sinh, Lớp sinh hoạt) trước khi nộp hồ sơ xét tuyển.',
        });
      }
    }
    const cycle = await this.applicationLookups.loadCycleForStudent(user, cycleId, {
      allowSupplement: true,
      checkUniqueActiveProgramApplication: true,
    });
    if (isAdmissionCycleType(cycle.type)) {
      const currentAssignment = await this.applicationLookups.findCurrentClassAssignment(user.id);
      if (currentAssignment) {
        throw new ForbiddenException({
          code: 'ADMISSION_BLOCKED_BY_CLASS_ASSIGNMENT',
          message:
            'Bạn đang có lớp KSTN nên không thể nộp hồ sơ xét tuyển đầu vào. Hồ sơ lịch sử vẫn xem được.',
        });
      }
    }
    const { profile, selections } = await this.validateSelections(user.id, cycle, dto);
    void profile;
    if (dto.applicationPdfFileId) {
      await this.validateApplicationPdfFile(dto.applicationPdfFileId, user.id);
    }
    const existing = await this.applicationLookups.findCurrentApplication(cycle._id, user.id);
    if (existing && !this.applicationLookups.isApplicationEditable(existing)) {
      throw new ConflictException('Hồ sơ đã nộp không thể chỉnh sửa.');
    }
    if (
      existing &&
      dto.expectedDraftRevision !== undefined &&
      (existing as any).draftRevision !== undefined &&
      (existing as any).draftRevision !== dto.expectedDraftRevision
    ) {
      throw new ConflictException({
        code: APPLICATION_SUBMISSION_CHANGED,
        message: 'Bản nháp vừa thay đổi ở nơi khác. Vui lòng tải lại trước khi lưu.',
      });
    }
    // A record already in review keeps its status while the student corrects it, so a
    // paused intake cannot downgrade it to a draft and lose the right to submit.
    const keepsProcessingStatus = RESUBMITTABLE_APPLICATION_STATUSES.includes(
      existing?.status as ApplicationStatus,
    );
    const draftStatus: ApplicationStatus = keepsProcessingStatus
      ? (existing!.status as ApplicationStatus)
      : 'DRAFT';
    let rosterEnrollmentId: string | null = (existing as any)?.enrollmentId ?? null;
    if (!existing && isRosterCycleType(cycle.type)) {
      const activeEnrollment = await this.connection
        .collection('program_enrollments')
        .findOne({ programId: cycle.programId, studentId: user.id, status: 'ACTIVE' });
      if (!activeEnrollment) {
        throw new ForbiddenException({
          code: 'CYCLE_NOT_IN_ROSTER',
          message: 'Bạn không thuộc danh sách xét duyệt của đợt này.',
        });
      }
      rosterEnrollmentId = String(activeEnrollment._id);
    }
    const submissionMethod = dto.submissionMethod ?? existing?.submissionMethod ?? 'ONLINE';
    if (submissionMethod === 'PAPER' && !cycle.allowPaperSubmission) {
      throw new BadRequestException({ code: 'PAPER_SUBMISSION_NOT_ALLOWED' });
    }
    const applicationId = existing?._id ?? uuidv7();
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.applicationLocks.lockStudentSubmission(user.id, session);
        await this.applicationLocks.lockCycleSubmission(
          cycle._id,
          {
            hasSubmittedSuccessfully: hasSubmittedSuccessfullyFor(existing),
            operation: 'SAVE_DRAFT',
          },
          session,
        );
        const currentCycle = await this.evaluationCycleModel
          .findById(cycle._id)
          .session(session)
          .exec();
        if (
          !currentCycle ||
          currentCycle.scoringRuleSetVersionId !== cycle.scoringRuleSetVersionId
        ) {
          throw new ConflictException({
            code: 'CYCLE_CRITERIA_VERSION_CONFLICT',
            message: 'Bộ tiêu chí của đợt đã thay đổi. Vui lòng tải lại hồ sơ.',
          });
        }
        if (!existing) {
          await this.applicationModel.create(
            [
              {
                _id: applicationId,
                studentId: user.id,
                enrollmentId: rosterEnrollmentId,
                evaluationCycleId: cycle._id,
                applicationForm: dto.applicationForm ? { ...dto.applicationForm } : null,
                draftApplicationForm: dto.applicationForm ? { ...dto.applicationForm } : null,
                draftSelections: selections.map((selection) => ({ ...selection })),
                studyPlan: dto.studyPlan ? { ...dto.studyPlan } : null,
                applicationPdfFileId: dto.applicationPdfFileId ?? null,
                currentStepId: dto.currentStepId ?? 'personal-info',
                lastSavedAt: new Date(),
                status: draftStatus,
                submissionMethod,
                attachedAchievements: [],
                attachedAchievementsMigratedAt: new Date(),
              },
            ],
            { session },
          );
        }
        // Lưu nháp tách khỏi bản nộp: chỉ ghi selection nháp + form nháp trên
        // application và tăng draftRevision. application_achievements giữ bản
        // đã nộp hiện hành nên lưu nháp không hủy quyết định và không thay
        // đổi dữ liệu giảng viên đang xem.
        const draftUpdate = await this.applicationModel.updateOne(
          { _id: applicationId, status: existing?.status ?? draftStatus },
          {
            $set: {
              applicationForm:
                existing && hasSubmittedSuccessfullyFor(existing)
                  ? existing.applicationForm
                  : (dto.applicationForm ?? existing?.applicationForm ?? null),
              draftApplicationForm:
                dto.applicationForm ?? (existing as any)?.draftApplicationForm ?? null,
              draftSelections: selections.map((selection) => ({ ...selection })),
              studyPlan: dto.studyPlan ?? existing?.studyPlan ?? null,
              applicationPdfFileId:
                dto.applicationPdfFileId ?? existing?.applicationPdfFileId ?? null,
              currentStepId: dto.currentStepId ?? existing?.currentStepId ?? 'personal-info',
              lastSavedAt: new Date(),
              status: draftStatus,
              submissionMethod,
              updatedAt: new Date(),
            },
            $inc: { draftRevision: 1 },
          },
          { session },
        );
        if (draftUpdate.matchedCount !== 1) {
          throw new ConflictException({ code: 'APPLICATION_STATUS_CONFLICT' });
        }
      });
    } finally {
      await session.endSession();
    }
    const saved = await this.applicationModel.findById(applicationId).lean().exec();
    return this.applicationViews.mapApplication(saved!, { user });
  }

  async validateSelections(
    studentId: string,
    cycle: EvaluationCycleDocument,
    dto: SaveApplicationDraftDto,
  ): Promise<{
    profile: EvaluationCriterionDocument[];
    selections: Array<{ criterionCode: string; achievementIds: string[] }>;
  }> {
    const profile = await this.applicationLookups.getCycleCriteria(cycle);
    if (!profile) {
      throw new ConflictException('Bộ tiêu chí của đợt xét tuyển không còn tồn tại.');
    }
    const allowedCodes = new Set(profile.map((item) => item.code));

    const seenCodes = new Set<string>();
    const seenPairs = new Set<string>();
    const selections = dto.selections.map((selection) => ({
      criterionCode: selection.criterionCode.trim().toUpperCase(),
      achievementIds: [...new Set(selection.achievementIds)],
    }));
    for (const selection of selections) {
      if (!allowedCodes.has(selection.criterionCode)) {
        throw new BadRequestException(
          `Tiêu chí ${selection.criterionCode} không thuộc đợt xét tuyển.`,
        );
      }
      if (seenCodes.has(selection.criterionCode)) {
        throw new BadRequestException(`Tiêu chí ${selection.criterionCode} bị khai báo lặp.`);
      }
      seenCodes.add(selection.criterionCode);
      if (selection.achievementIds.length > 1) {
        throw new BadRequestException({
          code: 'CRITERION_SINGLE_DECLARATION_ONLY',
          criterionCode: selection.criterionCode,
          message: `Tiêu chí ${selection.criterionCode} chỉ được khai báo tối đa 1 thành tích.`,
        });
      }
      for (const id of selection.achievementIds) {
        const pair = `${selection.criterionCode}:${id}`;
        if (seenPairs.has(pair)) {
          throw new BadRequestException('Thành tích bị chọn trùng.');
        }
        seenPairs.add(pair);
      }
    }
    const achievementIds = [...new Set(selections.flatMap((item) => item.achievementIds))];
    const ownedCount = await this.studentAchievementModel.countDocuments({
      _id: { $in: achievementIds },
      studentId,
    });
    if (ownedCount !== achievementIds.length) {
      throw new NotFoundException('Không tìm thấy một hoặc nhiều thành tích khả dụng.');
    }
    const customCriteria = new Map(
      profile
        .filter((criterion) => criterion.achievementTypeId)
        .map((criterion) => [criterion.code, criterion.achievementTypeId]),
    );
    if (customCriteria.size) {
      const achievements = await this.studentAchievementModel
        .find({ _id: { $in: achievementIds }, studentId })
        .select({ _id: 1, achievementTypeId: 1 })
        .lean()
        .exec();
      const typeByAchievementId = new Map(
        achievements.map((achievement) => [achievement._id, achievement.achievementTypeId]),
      );
      for (const selection of selections) {
        const requiredTypeId = customCriteria.get(selection.criterionCode);
        if (
          requiredTypeId &&
          selection.achievementIds.some((id) => typeByAchievementId.get(id) !== requiredTypeId)
        ) {
          throw new BadRequestException(
            `Tiêu chí ${selection.criterionCode} chỉ nhận thành tích khai báo theo đúng biểu mẫu của tiêu chí.`,
          );
        }
      }
    }
    return { profile, selections };
  }

  async replaceApplicationSelections(
    applicationId: string,
    studentId: string,
    profile: EvaluationCriterionDocument[],
    selections: Array<{ criterionCode: string; achievementIds: string[] }>,
    session: ClientSession,
  ): Promise<void> {
    const existingApp = await this.applicationModel
      .findById(applicationId)
      .select({ attachedAchievements: 1 })
      .session(session)
      .lean()
      .exec();
    const existingById = new Map<string, AttachedAchievement>();
    for (const item of (existingApp?.attachedAchievements ?? []) as AttachedAchievement[]) {
      existingById.set(`${item.criterionCode}_${item.sourceAchievementId}`, item);
    }

    const rows: Array<Record<string, unknown>> = [];
    const attachedRows: AttachedAchievement[] = [];
    const criterionByCode = new Map(profile.map((criterion) => [criterion.code, criterion]));

    // Batch fetch achievements and files upfront to eliminate N+1 queries
    const allAchievementIds = [
      ...new Set(selections.flatMap((s) => s.achievementIds).filter(Boolean)),
    ];
    let achievementMap = new Map<string, any>();
    const linksByAchievementId = new Map<string, any[]>();
    let fileMap = new Map<string, any>();

    if (allAchievementIds.length > 0 && typeof this.studentAchievementModel.find === 'function') {
      const [achievements, allLinks] = await Promise.all([
        this.studentAchievementModel
          .find({ _id: { $in: allAchievementIds }, studentId })
          .session(session)
          .lean()
          .exec(),
        this.achievementFileModel
          .find({ achievementId: { $in: allAchievementIds } })
          .session(session)
          .lean()
          .exec(),
      ]);

      achievementMap = new Map((achievements || []).map((a: any) => [a._id, a]));
      for (const link of allLinks || []) {
        const list = linksByAchievementId.get(link.achievementId) || [];
        list.push(link);
        linksByAchievementId.set(link.achievementId, list);
      }

      const allFileIds = [...new Set((allLinks || []).map((l: any) => l.fileId))];
      const files = allFileIds.length
        ? await this.fileModel
            .find({ _id: { $in: allFileIds }, deletedAt: null })
            .session(session)
            .lean()
            .exec()
        : [];

      fileMap = new Map((files || []).map((f: any) => [f._id, f]));
    }

    for (const selection of selections) {
      const criterion = criterionByCode.get(selection.criterionCode);
      for (const achievementId of selection.achievementIds) {
        let achievement = achievementMap.get(achievementId);
        if (!achievement) {
          achievement = await this.studentAchievementModel
            .findOne({ _id: achievementId, studentId })
            .session(session)
            .lean()
            .exec();
        }
        if (!achievement) {
          throw new ConflictException('Thành tích vừa bị thay đổi.');
        }

        let links = linksByAchievementId.get(achievementId);
        if (!links) {
          links = await this.achievementFileModel
            .find({ achievementId })
            .session(session)
            .lean()
            .exec();
        }
        const fileIds = (links || []).map((link: any) => link.fileId);
        let files = fileIds.map((fId: string) => fileMap.get(fId)).filter(Boolean);
        if (files.length === 0 && fileIds.length > 0) {
          files = await this.fileModel
            .find({ _id: { $in: fileIds }, deletedAt: null })
            .session(session)
            .lean()
            .exec();
        }
        const pairKey = `${selection.criterionCode}_${achievementId}`;
        const prev = existingById.get(pairKey);
        const rowId = prev?._id ?? uuidv7();
        const snapshot = {
          title: achievement.title,
          issuer: achievement.issuer,
          issuedDate: achievement.issuedDate,
          numericValue: achievement.numericValue,
          textValue: achievement.textValue,
          level: achievement.level,
          attributes: achievement.attributes,
          attributesSchemaVersion: achievement.attributesSchemaVersion ?? 1,
          criterionInputSchema: criterion?.inputSchema ?? [],
          achievementTypeId: achievement.achievementTypeId,
          status: achievement.status,
          files: files.map((file) => ({
            fileId: file._id,
            originalName: file.originalName,
            url: `/api/achievements/files/${file._id}`,
            checksum: file.checksum,
          })),
        };

        const createdAt = prev?.createdAt ? new Date(prev.createdAt) : new Date();
        const baseRow = {
          _id: rowId,
          sourceAchievementId: achievementId,
          criterionCode: selection.criterionCode,
          achievementSnapshot: snapshot,
          reviewStatus: 'PENDING' as const,
          reviewerComment: null,
          createdAt,
        };
        attachedRows.push({
          ...baseRow,
          contentFingerprint: null,
          isResubmitted: false,
          lastChangedSubmissionRevision: null,
          reviewedSubmissionRevision: null,
        });
        rows.push({ ...baseRow, applicationId });
      }
    }

    // Dual-write to applicationAchievementModel for backward compatibility
    await this.applicationAchievementModel.deleteMany({ applicationId }, { session });
    if (rows.length) {
      await this.applicationAchievementModel.insertMany(rows, { session });
    }

    // Embed directly in application document
    await this.applicationModel.updateOne(
      { _id: applicationId },
      { $set: { attachedAchievements: attachedRows, attachedAchievementsMigratedAt: new Date() } },
      { session },
    );
  }

  private async validateApplicationPdfFile(fileId: string, userId: string): Promise<void> {
    const file = await this.fileModel.findOne({ _id: fileId, deletedAt: null }).lean().exec();
    if (!file) {
      throw new NotFoundException({
        code: 'APPLICATION_PDF_NOT_FOUND',
        message: 'Không tìm thấy tệp đơn đăng ký.',
      });
    }
    if (file.uploadedByUserId !== userId) {
      throw new ForbiddenException({
        code: 'APPLICATION_PDF_FORBIDDEN',
        message: 'Bạn không có quyền sử dụng tệp này.',
      });
    }
  }
}
