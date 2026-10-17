import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../../auth/auth.types';
import { isRosterCycleType } from '../../cycles/cycle-type';
import type { StudentApplicationResponse } from '../achievement.types';
import { isAdmissionCycleType } from '../application-eligibility';
import {
  canStartAnotherAttempt,
  MAX_APPLICATION_ATTEMPTS_PER_CYCLE,
} from '../application-workflow';
import { assertStudent, isDuplicateKeyError } from '../lib/achievement-utils';
import {
  type ApplicationDocument,
  ApplicationEntity,
  isApplicationAchievementsMigrated,
} from '../schemas/application.schema';
import {
  type ApplicationAchievementDocument,
  ApplicationAchievementEntity,
} from '../schemas/application-achievement.schema';
import { ApplicationLockService } from './application-lock.service';
import { ApplicationLookupService } from './application-lookup.service';
import { ApplicationViewService } from './application-view.service';

/**
 * Rút hồ sơ nháp và xét tuyển lại: bản bị từ chối không bao giờ mở lại, dữ
 * liệu editable được copy sang nháp attempt mới. Được AchievementsService
 * (facade) khởi tạo nội bộ và ủy quyền toàn bộ API rút/nộp lại.
 */
@Injectable()
export class ApplicationReapplyService {
  constructor(
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(ApplicationAchievementEntity.name)
    private readonly applicationAchievementModel: Model<ApplicationAchievementDocument>,
    private readonly connection: Connection,
    private readonly applicationLookups: ApplicationLookupService,
    private readonly applicationLocks: ApplicationLockService,
    private readonly applicationViews: ApplicationViewService,
  ) {}

  async withdrawApplication(user: AuthUser, cycleId: string): Promise<null> {
    assertStudent(user);
    const cycle = await this.applicationLookups.loadCycleForStudent(user, cycleId);
    if (isRosterCycleType(cycle.type)) {
      throw new ConflictException({
        code: 'ROSTER_APPLICATION_NOT_WITHDRAWABLE',
        message: 'Hồ sơ thuộc danh sách xét duyệt bắt buộc, không thể rút.',
      });
    }
    const application = await this.applicationLookups.findCurrentApplication(cycleId, user.id);
    if (!application || application.status !== 'DRAFT') {
      throw new ConflictException('Chỉ có thể rút hồ sơ nháp.');
    }
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const deleted = await this.applicationModel.deleteOne(
          { _id: application._id, status: 'DRAFT', studentId: user.id },
          { session },
        );
        if (deleted.deletedCount !== 1) {
          throw new ConflictException({ code: 'APPLICATION_STATUS_CONFLICT' });
        }
        // Only the current draft and its own links go away; a rejected earlier
        // attempt stays readable and becomes current again.
        await this.applicationAchievementModel.deleteMany(
          { applicationId: application._id },
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    return null;
  }

  /**
   * "Xét tuyển lại" never reopens a rejected record. It copies the editable data
   * into a new draft with the next attempt number, so the rejected record keeps
   * its result, review notes, evidence, scores and submission time. One
   * re-application per cycle is allowed.
   */
  async reapplyApplication(user: AuthUser, cycleId: string): Promise<StudentApplicationResponse> {
    assertStudent(user);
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
    if (isRosterCycleType(cycle.type)) {
      throw new ConflictException({
        code: 'ROSTER_APPLICATION_NOT_REAPPLIABLE',
        message: 'Hồ sơ thuộc danh sách xét duyệt bắt buộc, không thể đăng ký lại.',
      });
    }
    const source = await this.applicationLookups.findCurrentApplication(cycle._id, user.id);
    if (!source || source.status !== 'REJECTED') {
      throw new BadRequestException('Chỉ có thể đăng ký xét tuyển lại cho hồ sơ không đạt.');
    }
    const sourceAttemptNumber = source.attemptNumber ?? 1;
    if (!canStartAnotherAttempt(sourceAttemptNumber)) {
      throw new ConflictException({
        code: 'APPLICATION_REAPPLY_LIMIT_REACHED',
        message: `Trong đợt xét tuyển này, bạn chỉ được xét tuyển lại ${
          MAX_APPLICATION_ATTEMPTS_PER_CYCLE - 1
        } lần. Hồ sơ hiện tại không thể đăng ký xét tuyển lại thêm.`,
      });
    }
    const nextAttemptNumber = sourceAttemptNumber + 1;
    const criteria = await this.applicationLookups.getCycleCriteria(cycle);
    const session = await this.connection.startSession();
    const applicationId = uuidv7();
    try {
      await session.withTransaction(async () => {
        await this.applicationLocks.lockStudentSubmission(user.id, session);
        await this.applicationLocks.lockCycleSubmission(
          cycle._id,
          { hasSubmittedSuccessfully: true, operation: 'REAPPLY' },
          session,
        );
        const lockedSource = await this.applicationModel
          .findOne({ _id: source._id, status: 'REJECTED' })
          .session(session)
          .exec();
        if (!lockedSource || (lockedSource.attemptNumber ?? 1) !== sourceAttemptNumber) {
          throw new ConflictException({
            code: 'APPLICATION_REAPPLY_CONFLICT',
            message: 'Hồ sơ vừa thay đổi. Vui lòng tải lại trước khi xét tuyển lại.',
          });
        }
        const alreadyCloned = await this.applicationModel
          .countDocuments({
            evaluationCycleId: cycle._id,
            studentId: user.id,
            attemptNumber: { $gt: sourceAttemptNumber },
          })
          .session(session)
          .exec();
        if (alreadyCloned > 0) {
          throw new ConflictException({
            code: 'APPLICATION_REAPPLY_CONFLICT',
            message: 'Bạn đã tạo hồ sơ xét tuyển lại cho đợt này.',
          });
        }

        const currentCodes = new Set(criteria.map((criterion) => criterion.code));
        const sourceLinks = isApplicationAchievementsMigrated(source)
          ? ((source.attachedAchievements ?? []) as any[])
          : await this.applicationAchievementModel
              .find({ applicationId: source._id })
              .session(session)
              .lean()
              .exec();
        const clonedLinks = sourceLinks
          .filter((link: any) => currentCodes.has(link.criterionCode))
          .map(({ _id, applicationId: _previousId, ...link }: any) => ({
            ...link,
            _id: uuidv7(),
            applicationId,
            reviewStatus: 'PENDING' as const,
            reviewerComment: null,
            isResubmitted: false,
            lastChangedSubmissionRevision: null,
            reviewedSubmissionRevision: null,
          }));

        await this.applicationModel.create(
          [
            {
              _id: applicationId,
              applicationForm: source.applicationForm ?? null,
              applicationPdfFileId: null,
              // Scores, decision, comments and the submitted-at mark of the
              // rejected record are deliberately not carried over.
              attemptNumber: nextAttemptNumber,
              enrollmentId: source.enrollmentId ?? null,
              evaluationCycleId: cycle._id,
              paperFormFileId: null,
              paperReceivedAt: null,
              recordedByUserId: null,
              requiresCriteriaResubmission: false,
              scoringRuleSetVersionId: cycle.scoringRuleSetVersionId,
              sourceApplicationId: source._id,
              status: 'DRAFT',
              studentId: user.id,
              studentProfileSnapshot: {},
              studyPlan: source.studyPlan ?? null,
              submissionMethod: source.submissionMethod ?? 'ONLINE',
              submittedAt: null,
              attachedAchievements: clonedLinks.map(({ applicationId: _appId, ...item }: any) => ({
                ...item,
                createdAt: new Date(),
              })),
              attachedAchievementsMigratedAt: new Date(),
            },
          ],
          { session },
        );

        if (clonedLinks.length) {
          await this.applicationAchievementModel.insertMany(clonedLinks, { session });
        }
      });
    } catch (error) {
      // Two concurrent re-applications race on the unique attempt index; the loser
      // reports a conflict so the frontend can refresh the current attempt.
      if (isDuplicateKeyError(error)) {
        throw new ConflictException({
          code: 'APPLICATION_REAPPLY_CONFLICT',
          message: 'Bạn đã tạo hồ sơ xét tuyển lại cho đợt này.',
        });
      }
      throw error;
    } finally {
      await session.endSession();
    }
    const created = await this.applicationModel.findById(applicationId).lean().exec();
    return this.applicationViews.mapApplication(created!, { user });
  }
}
