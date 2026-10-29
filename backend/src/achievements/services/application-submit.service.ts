import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { Connection, Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import { ApplicationFormDto } from '../../cycles/dto/application-form.dto';
import { NotificationsService } from '../../notifications/notifications.service';
import { scoreCriterion } from '../../scoring/criterion-scoring';
import { toDecimal128 } from '../../scoring/decimal-score.util';
import {
  type ScoringRuleSetVersionDocument,
  ScoringRuleSetVersionEntity,
} from '../../scoring/schemas/scoring-set-version.schema';
import type { StudentApplicationResponse } from '../achievement.types';
import { isAdmissionCycleType } from '../application-eligibility';
import {
  APPLICATION_SUBMISSION_CHANGED,
  type SubmitApplicationPayload,
} from '../application-submission';
import {
  canSubmitApplication,
  hasSubmittedSuccessfully as hasSubmittedSuccessfullyFor,
  submissionPermissionFilter,
} from '../application-workflow';
import type { SubmitApplicationDto } from '../dto/submit-application.dto';
import { assertStudent } from '../lib/achievement-utils';
import { computeResubmissionDiff } from '../lib/resubmission-diff';
import {
  type ApplicationDocument,
  ApplicationEntity,
  type ApplicationStatus,
  isApplicationAchievementsMigrated,
} from '../schemas/application.schema';
import {
  type ApplicationAchievementDocument,
  ApplicationAchievementEntity,
} from '../schemas/application-achievement.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../schemas/program-cycle.schema';
import { ApplicationLockService } from './application-lock.service';
import { ApplicationLookupService } from './application-lookup.service';
import { ApplicationViewService } from './application-view.service';
import { SubmissionContentService } from './submission-content.service';
import { SubmissionLinesService } from './submission-lines.service';
import { SubmissionValidationService } from './submission-validation.service';

/**
 * Nộp hồ sơ: validate form/selections, khóa transaction, diff nộp lại bằng
 * fingerprint, lưu snapshot revision, thay bản nộp và chốt PENDING. Được
 * AchievementsService (facade) khởi tạo nội bộ và ủy quyền API nộp bài.
 */
@Injectable()
export class ApplicationSubmitService {
  private readonly logger = new Logger(ApplicationSubmitService.name);

  constructor(
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(ApplicationAchievementEntity.name)
    private readonly applicationAchievementModel: Model<ApplicationAchievementDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(ScoringRuleSetVersionEntity.name)
    private readonly ruleSetVersionModel: Model<ScoringRuleSetVersionDocument>,
    private readonly connection: Connection,
    private readonly notificationsService: NotificationsService,
    private readonly applicationLookups: ApplicationLookupService,
    private readonly applicationLocks: ApplicationLockService,
    private readonly submissionLines: SubmissionLinesService,
    private readonly submissionValidation: SubmissionValidationService,
    private readonly applicationViews: ApplicationViewService,
    private readonly submissionContent: SubmissionContentService,
  ) {}

  /**
   * Mỗi tiêu chí chỉ được gắn tối đa 1 thành tích (kể cả bản nháp cũ còn
   * lưu 2 id): chặn cả đường nộp trực tiếp lẫn đường suy ra từ links cũ.
   */
  private assertSingleAchievementPerCriterion(
    selections: Array<{ achievementIds: string[]; criterionCode: string }>,
  ): void {
    for (const selection of selections) {
      if (selection.achievementIds.length > 1) {
        throw new BadRequestException({
          code: 'CRITERION_SINGLE_DECLARATION_ONLY',
          criterionCode: selection.criterionCode,
          message: `Tiêu chí ${selection.criterionCode} chỉ được khai báo tối đa 1 thành tích.`,
        });
      }
    }
  }

  async submitApplication(
    user: AuthUser,
    cycleId: string,
    dto: SubmitApplicationDto | SubmitApplicationPayload = {},
  ): Promise<StudentApplicationResponse> {
    assertStudent(user);
    const cycle = await this.applicationLookups.loadCycleForStudent(user, cycleId, {
      allowSupplement: true,
      checkUniqueActiveProgramApplication: true,
    });
    const profile = await this.applicationLookups.getCycleCriteria(cycle);
    if (!profile) {
      throw new ConflictException('Bộ tiêu chí của đợt xét tuyển không còn tồn tại.');
    }

    const application = await this.applicationLookups.findCurrentApplication(cycle._id, user.id);
    if (!application) {
      throw new BadRequestException('Vui lòng lưu hồ sơ nháp trước khi nộp.');
    }
    if (!canSubmitApplication(application)) {
      throw new ConflictException({
        code: 'APPLICATION_NOT_SUBMITTABLE',
        message: 'Hồ sơ này không còn ở trạng thái có thể nộp.',
      });
    }
    const alreadySubmitted = hasSubmittedSuccessfullyFor(application);
    if (cycle.intakePaused && !alreadySubmitted) {
      throw new ConflictException({ code: 'CYCLE_INTAKE_PAUSED' });
    }
    // Nội dung nộp: bản nháp đang sửa nếu có, ngược lại suy ra từ bản đã nộp
    // hiện hành (tương thích client cũ). Không tin danh sách ảnh hưởng do
    // client tính; server tự diff bằng fingerprint trong transaction.
    const draftSelections =
      ((application as any).draftSelections as Array<{
        achievementIds: string[];
        criterionCode: string;
      }> | null) ?? null;
    const submissionSelections =
      draftSelections ?? (await this.submissionLines.linkSelectionsOf(application));
    const rawForm = (
      draftSelections
        ? ((application as any).draftApplicationForm ?? application.applicationForm ?? {})
        : (application.applicationForm ?? {})
    ) as Record<string, unknown>;
    // Backward-compatible alias: canonical `cohort` (matches `students.cohort`),
    // legacy `cohortCode` kept. Resolve before validation so either is accepted.
    const resolvedCohort =
      (rawForm.cohort as string | undefined) ?? (rawForm.cohortCode as string | undefined);
    const formErrors = validateSync(
      plainToInstance(ApplicationFormDto, { ...rawForm, cohort: resolvedCohort }),
    );
    if (!resolvedCohort || formErrors.length) {
      throw new BadRequestException({
        code: 'APPLICATION_FORM_INCOMPLETE',
        message:
          'Vui lòng điền đầy đủ tất cả thông tin bắt buộc và xác nhận cam kết trong Đơn xin xét tuyển (PHỤ LỤC 1).',
      });
    }
    if (
      application.studyPlan &&
      Array.isArray((application.studyPlan as Record<string, unknown>).items)
    ) {
      const items = (application.studyPlan as { items: Array<Record<string, unknown>> }).items;
      for (const item of items) {
        if (item.startDate && item.endDate) {
          const start = new Date(String(item.startDate));
          const end = new Date(String(item.endDate));
          if (!isNaN(start.getTime()) && !isNaN(end.getTime()) && start > end) {
            throw new BadRequestException({
              code: 'STUDY_PLAN_INVALID_DATES',
              message: 'Kế hoạch học tập: "Từ ngày" phải nhỏ hơn hoặc bằng "Đến ngày".',
            });
          }
        }
      }
    }
    if (application.submissionMethod === 'PAPER' && !cycle.allowPaperSubmission) {
      throw new BadRequestException({ code: 'PAPER_SUBMISSION_NOT_ALLOWED' });
    }
    const normalizedSubmissionSelections = submissionSelections.map((selection) => ({
      achievementIds: [...new Set(selection.achievementIds)],
      criterionCode: selection.criterionCode.trim().toUpperCase(),
    }));
    this.assertSingleAchievementPerCriterion(normalizedSubmissionSelections);
    const selectedCodes = new Set(
      normalizedSubmissionSelections.map((selection) => selection.criterionCode),
    );
    const missing = profile.filter((item) => item.isMandatory && !selectedCodes.has(item.code));
    if (missing.length) {
      throw new BadRequestException({
        code: 'MANDATORY_CRITERIA_MISSING',
        message: `Vui lòng bổ sung tiêu chí bắt buộc: ${missing.map((item) => item.name).join(', ')}.`,
        missingCriteria: missing.map((item) => ({ code: item.code, name: item.name })),
      });
    }

    let submittedRevision = (application as any).submissionRevision ?? 0;
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const lockedApplication = await this.applicationModel
          .findOne({
            _id: application._id,
            evaluationCycleId: cycle._id,
            studentId: user.id,
          })
          .session(session)
          .exec();
        if (!lockedApplication || !canSubmitApplication(lockedApplication)) {
          throw new ConflictException({
            code: 'APPLICATION_NOT_SUBMITTABLE',
            message: 'Hồ sơ này không còn ở trạng thái có thể nộp.',
          });
        }
        if (
          dto.expectedSubmissionRevision !== undefined &&
          ((lockedApplication as any).submissionRevision ?? 0) !== dto.expectedSubmissionRevision
        ) {
          throw new ConflictException({
            code: APPLICATION_SUBMISSION_CHANGED,
            message: 'Hồ sơ vừa có bản nộp mới. Vui lòng tải lại trước khi nộp.',
          });
        }
        const lockedAlreadySubmitted = hasSubmittedSuccessfullyFor(lockedApplication);
        // Tuần tự hóa với xếp lớp theo studentId: chia sẻ khóa studentId với
        // mọi đường xác nhận/xếp lớp trong transaction nên hai thao tác đồng
        // thời ở hai đợt khác nhau không thể cùng thắng.
        await this.applicationLocks.lockStudentSubmission(user.id, session);
        await this.applicationLocks.lockCycleSubmission(
          cycle._id,
          { hasSubmittedSuccessfully: lockedAlreadySubmitted, operation: 'SUBMIT' },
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
        const currentLinks = isApplicationAchievementsMigrated(lockedApplication)
          ? ((lockedApplication.attachedAchievements ?? []) as any[])
          : await this.applicationAchievementModel
              .find({ applicationId: lockedApplication._id })
              .session(session)
              .lean()
              .exec();

        // Nội dung nộp trong transaction: bản nháp đã khóa, hoặc bản đã nộp
        // hiện hành khi không còn nháp tách biệt (client cũ).
        const lockedRawSelections = (
          (lockedApplication as any).draftSelections as Array<{
            achievementIds: string[];
            criterionCode: string;
          }> | null
        )?.length
          ? ((lockedApplication as any).draftSelections as Array<{
              achievementIds: string[];
              criterionCode: string;
            }>)
          : null;
        const lockedSelections = (lockedRawSelections ?? []).map((selection) => ({
          achievementIds: [...new Set(selection.achievementIds)],
          criterionCode: selection.criterionCode.trim().toUpperCase(),
        }));
        const lockedSelectionSource =
          lockedSelections.length > 0
            ? lockedSelections
            : (() => {
                const grouped = new Map<string, string[]>();
                for (const link of currentLinks) {
                  const items = grouped.get(link.criterionCode) ?? [];
                  items.push(link.sourceAchievementId);
                  grouped.set(link.criterionCode, items);
                }
                return [...grouped].map(([criterionCode, achievementIds]) => ({
                  achievementIds,
                  criterionCode,
                }));
              })();
        this.assertSingleAchievementPerCriterion(lockedSelectionSource);
        const submissionLines = await this.submissionLines.buildSubmissionLines(
          user.id,
          profile,
          lockedSelectionSource,
          session,
          cycleId,
        );

        const currentSelectedCodes = new Set(submissionLines.map((link) => link.criterionCode));
        const txMissing = profile.filter(
          (item) => item.isMandatory && !currentSelectedCodes.has(item.code),
        );
        if (txMissing.length) {
          throw new BadRequestException({
            code: 'MANDATORY_CRITERIA_MISSING',
            message: `Vui lòng bổ sung tiêu chí bắt buộc: ${txMissing.map((item) => item.name).join(', ')}.`,
            missingCriteria: txMissing.map((item) => ({ code: item.code, name: item.name })),
          });
        }

        const version =
          cycle.scoringRuleSetVersionId && typeof this.ruleSetVersionModel?.findById === 'function'
            ? await this.ruleSetVersionModel
                .findById(cycle.scoringRuleSetVersionId)
                .session(session)
                .lean()
                .exec()
            : null;
        const policy = version?.scoringPolicy ?? 'LEGACY';

        await this.submissionValidation.validateSubmissionLines({
          policy,
          profile,
          session,
          submissionLines,
          submissionMethod: lockedApplication.submissionMethod,
          userId: user.id,
        });

        // Hệ thống chấm ngay khi nộp để danh sách của GV (cột HỆ THỐNG CHẤM)
        // hiển thị đúng mà không cần mở chi tiết từng hồ sơ.
        const submitAutoTotal = profile.reduce((sum, criterion) => {
          const matches = submissionLines.filter((link) => link.criterionCode === criterion.code);
          return (
            sum + (Number(scoreCriterion(criterion as any, matches as any, policy).score) || 0)
          );
        }, 0);
        const currentRevision = (lockedApplication as any).submissionRevision ?? 0;
        const diff = computeResubmissionDiff({
          acknowledgeInvalidation: dto.acknowledgeInvalidation,
          currentLinks,
          currentRevision,
          lockedAlreadySubmitted,
          lockedApplicationStatus: lockedApplication.status,
          resubmitAchievementIds: dto.resubmitAchievementIds,
          submissionLines,
        });
        const { changedKeys, explicitKeys, nextRevision, previousByKey } = diff;
        // Lưu revision snapshot bất biến trước khi thay thế (form, selections,
        // minh chứng và quyết định). Nộp lần đầu chưa có bản đã nộp nên bỏ qua.
        if (lockedAlreadySubmitted) {
          await this.submissionContent.saveRevisionSnapshot({
            currentLinks,
            currentRevision,
            lockedApplication,
            session,
            userId: user.id,
          });
        }
        const submittedForm = (
          lockedRawSelections !== null
            ? ((lockedApplication as any).draftApplicationForm ??
              lockedApplication.applicationForm ??
              {})
            : (lockedApplication.applicationForm ?? {})
        ) as Record<string, unknown>;
        // Thay bản đã nộp hiện hành bằng nội dung vừa nộp; giữ ID dòng cho
        // thành tích không đổi.
        await this.submissionContent.replaceSubmittedContent({
          changedKeys,
          currentRevision,
          explicitKeys,
          lockedAlreadySubmitted,
          lockedApplication,
          nextRevision,
          previousByKey,
          session,
          submissionLines,
        });
        // Nộp lần đầu và nộp lại đều chuyển về PENDING. submittedAt chỉ được
        // ghi ở đây, trong transaction, nên commit thất bại không để lại bằng
        // chứng nộp thành công. Trở về PENDING thì không giữ rank/result/điểm
        // cuối và quyết định/nhận xét chung cũ như kết quả còn hiệu lực.
        //
        // Re-check phân lớp ngay trước commit: nếu xếp lớp thắng trước (đợt
        // khác, đường không chia sẻ khóa) thì nộp bị từ chối; hồ sơ lịch sử
        // vẫn hợp lệ. Không tự hủy hồ sơ đã nộp ở đợt khác.
        if (isAdmissionCycleType(cycle.type)) {
          const currentAssignment = await this.applicationLookups.findCurrentClassAssignment(
            user.id,
            session,
          );
          if (currentAssignment) {
            throw new ForbiddenException({
              code: 'ADMISSION_BLOCKED_BY_CLASS_ASSIGNMENT',
              message:
                'Bạn đang có lớp KSTN nên không thể nộp hồ sơ xét tuyển đầu vào. Hồ sơ lịch sử vẫn xem được.',
            });
          }
        }
        const nextStatus: ApplicationStatus = 'PENDING';
        const result = await this.applicationModel.findOneAndUpdate(
          {
            _id: lockedApplication._id,
            ...submissionPermissionFilter(),
            status: lockedApplication.status,
            submissionRevision: currentRevision,
          },
          {
            $set: {
              paperReceivedAt:
                lockedApplication.submissionMethod === 'PAPER'
                  ? null
                  : lockedApplication.paperReceivedAt,
              scoringRuleSetVersionId: cycle.scoringRuleSetVersionId,
              requiresCriteriaResubmission: false,
              status: nextStatus,
              currentStepId: null,
              applicationForm: submittedForm,
              draftSelections: null,
              draftApplicationForm: null,
              studentProfileSnapshot: submittedForm,
              submittedAt: new Date(),
              totalScore: toDecimal128(Math.round(submitAutoTotal * 100) / 100),
              scoreBreakdown: [],
              rank: null,
              decisionReason: null,
              // Hồ sơ từng nộp thành công rồi nộp lại (sửa + nộp lại, nộp lại
              // bổ sung) thì đánh dấu để giảng viên thấy nhãn "Nộp lại".
              // Nộp lần đầu giữ nguyên resubmitCount 0 / lastResubmittedAt null.
              ...(lockedAlreadySubmitted ? { lastResubmittedAt: new Date() } : {}),
            },
            $inc: {
              resubmitCount: lockedAlreadySubmitted ? 1 : 0,
              submissionRevision: 1,
            },
          },
          { returnDocument: 'after', session },
        );
        if (!result) {
          throw new ConflictException({
            code: APPLICATION_SUBMISSION_CHANGED,
            message: 'Hồ sơ vừa thay đổi. Vui lòng tải lại trước khi nộp.',
          });
        }
        submittedRevision = nextRevision;
      });
    } finally {
      await session.endSession();
    }
    const submitted = await this.applicationModel.findById(application._id).lean().exec();
    if (submitted?.status === 'PENDING') {
      if (alreadySubmitted) {
        this.notificationsService
          .notifyApplicationResubmitted(application._id, submittedRevision)
          .catch((error) => {
            this.logger.error(
              `Failed to send application-resubmitted notification for application ${application._id}`,
              error instanceof Error ? error.stack : String(error),
            );
          });
      } else {
        this.notificationsService.notifyApplicationSubmitted(application._id).catch((error) => {
          this.logger.error(
            `Failed to send application-submitted notification for application ${application._id}`,
            error instanceof Error ? error.stack : String(error),
          );
        });
      }
    }
    return this.applicationViews.mapApplication(submitted!, { user });
  }
}
