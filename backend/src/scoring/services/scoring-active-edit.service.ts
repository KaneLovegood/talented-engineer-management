import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';

import {
  type ApplicationDocument,
  ApplicationEntity,
} from '../../achievements/schemas/application.schema';
import {
  type ApplicationStatusTransitionDocument,
  ApplicationStatusTransitionEntity,
} from '../../achievements/schemas/application-status-transition.schema';
import {
  type ApplicationSubmissionDocument,
  ApplicationSubmissionEntity,
} from '../../achievements/schemas/application-submission.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../../achievements/schemas/program-cycle.schema';
import {
  type StudentAchievementDocument,
  StudentAchievementEntity,
} from '../../achievements/schemas/student-achievement.schema';
import type { AuthUser } from '../../auth/auth.types';
import { CycleAccess } from '../../cycles/services/cycle-access';
import { type AuditLogDocument, AuditLogEntity } from '../../database/schemas/audit-log.schema';
import {
  type ProgramEnrollmentDocument,
  ProgramEnrollmentEntity,
} from '../../enrollments/schemas/program-enrollment.schema';
import { NotificationsService } from '../../notifications/notifications.service';
import { type ProgramDocument, ProgramEntity } from '../../programs/schemas/program.schema';
import {
  type CompleteActiveEditDto,
  type ReopenPausedCyclesDto,
  type UnlockActiveEditDto,
} from '../dto/active-edit.dto';
import { type ScoringRuleSetDocument, ScoringRuleSetEntity } from '../schemas/scoring-set.schema';
import {
  type ScoringRuleSetVersionDocument,
  ScoringRuleSetVersionEntity,
} from '../schemas/scoring-set-version.schema';
import { ScoringService } from '../scoring.service';
import type {
  ActiveEditImpactResponse,
  CompleteActiveEditResponse,
  PausedCycleReopenCandidate,
  ReopenPausedCyclesResponse,
  UnlockActiveEditResponse,
} from '../scoring.types';
import { ScoringValidatorService } from '../scoring-validator.service';
import {
  assertVersionCriteriaAndFormReady,
  collectIsolatedDeclarationCleanupIds,
  EMPTY_RESET_PROPOSAL,
  evaluateActiveEditImpact,
} from './scoring-active-edit-blockers';
import {
  collectStudentsToNotify,
  dispatchResetNotificationsHelper,
  type PendingStudentNotification,
  reopenPausedCyclesInTx,
  syncPausedCyclesOnComplete,
} from './scoring-active-edit-cycle-sync';
import { ScoringAudit } from './scoring-audit';
import { mapVersion } from './scoring-mappers';
import { ScoringValidationRules } from './scoring-validation-rules';

@Injectable()
export class ScoringActiveEditService {
  private readonly logger = new Logger(ScoringActiveEditService.name);
  private readonly cycleAccess: CycleAccess;
  private readonly scoringAudit: ScoringAudit;
  private readonly validationRules: ScoringValidationRules;

  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(ScoringRuleSetEntity.name)
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    @InjectModel(ScoringRuleSetVersionEntity.name)
    private readonly versionModel: Model<ScoringRuleSetVersionDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly cycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(ApplicationSubmissionEntity.name)
    private readonly submissionModel: Model<ApplicationSubmissionDocument>,
    @InjectModel(ApplicationStatusTransitionEntity.name)
    private readonly transitionModel: Model<ApplicationStatusTransitionDocument>,
    @InjectModel(StudentAchievementEntity.name)
    private readonly achievementModel: Model<StudentAchievementDocument>,
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly enrollmentModel: Model<ProgramEnrollmentDocument>,
    @InjectModel(AuditLogEntity.name)
    private readonly auditModel: Model<AuditLogDocument>,
    private readonly scoringService: ScoringService,
    private readonly validator: ScoringValidatorService,
    @Optional() private readonly notificationsService?: NotificationsService,
  ) {
    this.cycleAccess = new CycleAccess(cycleModel, programModel);
    this.scoringAudit = new ScoringAudit(auditModel);
    this.validationRules = new ScoringValidationRules(versionModel);
  }

  async getActiveEditImpact(user: AuthUser, versionId: string): Promise<ActiveEditImpactResponse> {
    const { ruleSet, version } = await this.scoringService.verifyOwnedPublishedVersion(
      user,
      versionId,
    );
    if (version.status !== 'PUBLISHED') {
      throw new ConflictException('Chỉ phiên bản đã công bố mới cần mở khóa chỉnh sửa theo đợt.');
    }
    const [impact, usage] = await Promise.all([
      evaluateActiveEditImpact(
        user,
        versionId,
        {
          applicationModel: this.applicationModel,
          cycleModel: this.cycleModel,
          enrollmentModel: this.enrollmentModel,
          programModel: this.programModel,
        },
        this.cycleAccess,
      ),
      this.scoringService.getVersionUsageSummary(versionId),
    ]);

    return {
      versionId,
      ruleSetId: ruleSet._id,
      ruleSetName: ruleSet.name,
      versionNumber: version.versionNumber,
      canUnlock: impact.canUnlock,
      blockers: impact.blockers,
      affectedCycles: impact.affectedCycles,
      totalSubmittedApplications: impact.totalSubmittedApplications,
      totalApplications: impact.totalApplications,
      usage,
    };
  }

  async unlockForActiveEdit(
    user: AuthUser,
    versionId: string,
    dto: UnlockActiveEditDto,
  ): Promise<UnlockActiveEditResponse> {
    if (!dto.confirmed) {
      throw new BadRequestException(
        'Bạn cần xác nhận đồng ý đặt lại dữ liệu các đợt bị ảnh hưởng trước khi mở khóa.',
      );
    }
    const { ruleSet } = await this.scoringService.verifyOwnedPublishedVersion(user, versionId);
    const pendingNotifications: PendingStudentNotification[] = [];
    let pausedCycleCount = 0;
    let deletedApplicationCount = 0;
    let updatedVersionDoc: Record<string, any> | null = null;

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const version = await this.versionModel.findById(versionId).session(session).exec();
        if (!version || version.status !== 'PUBLISHED') {
          throw new ConflictException('Phiên bản không còn ở trạng thái đã công bố.');
        }
        if (version.editingForActiveCycles === true) {
          throw new ConflictException('Phiên bản đã được mở khóa để chỉnh sửa trước đó.');
        }
        if (
          dto.expectedUpdatedAt &&
          new Date(dto.expectedUpdatedAt).getTime() !== version.updatedAt.getTime()
        ) {
          throw new ConflictException('Phiên bản vừa được cập nhật. Vui lòng tải lại dữ liệu.');
        }

        const impact = await evaluateActiveEditImpact(
          user,
          versionId,
          {
            applicationModel: this.applicationModel,
            cycleModel: this.cycleModel,
            enrollmentModel: this.enrollmentModel,
            programModel: this.programModel,
          },
          this.cycleAccess,
          session,
        );
        if (!impact.canUnlock) {
          const onlyPerm = impact.blockers.every((b) => b.code === 'CYCLE_PERMISSION_DENIED');
          if (onlyPerm) {
            throw new ForbiddenException(impact.blockers[0]?.message);
          }
          throw new ConflictException({
            statusCode: 409,
            code: 'SCORING_ACTIVE_EDIT_BLOCKED',
            message: impact.blockers[0]?.message ?? 'Không thể mở khóa bộ tiêu chí để chỉnh sửa.',
            blockers: impact.blockers,
            affectedCycles: impact.affectedCycles,
          });
        }

        const affectedCycleIds = impact.affectedCycles.map((item) => item.cycleId);
        pausedCycleCount = affectedCycleIds.length;
        if (affectedCycleIds.length) {
          const appsToDelete = (await this.applicationModel
            .find({ evaluationCycleId: { $in: affectedCycleIds } })
            .select({
              _id: 1,
              attachedAchievements: 1,
              evaluationCycleId: 1,
              paperFormFileId: 1,
              status: 1,
              studentId: 1,
            })
            .session(session)
            .lean()
            .exec()) as Array<Record<string, any>>;

          const appIds = appsToDelete.map((app) => String(app._id));
          deletedApplicationCount = appIds.length;
          pendingNotifications.push(
            ...collectStudentsToNotify(appsToDelete, impact.affectedCycles),
          );

          if (appIds.length) {
            await this.submissionModel.deleteMany({ applicationId: { $in: appIds } }, { session });
            await this.transitionModel.deleteMany({ applicationId: { $in: appIds } }, { session });
          }
          await this.applicationModel.deleteMany(
            { evaluationCycleId: { $in: affectedCycleIds } },
            { session },
          );
          const isolatedIds = await collectIsolatedDeclarationCleanupIds(
            affectedCycleIds,
            this.achievementModel,
            this.applicationModel,
            session,
          );
          if (isolatedIds.length) {
            await this.achievementModel.deleteMany(
              { _id: { $in: isolatedIds }, inWarehouse: false },
              { session },
            );
          }
          await this.cycleModel.updateMany(
            { _id: { $in: affectedCycleIds }, deletedAt: null, status: { $ne: 'ENDED' } },
            {
              $set: {
                intakePaused: true,
                pausedForRuleSetEditVersionId: versionId,
                proposal: EMPTY_RESET_PROPOSAL,
                reviewRevision: 0,
              },
            },
            { session },
          );
        }

        await this.ruleSetModel.updateOne(
          { _id: ruleSet._id },
          { $set: { isActive: false } },
          { session },
        );
        await this.versionModel.updateOne(
          { _id: versionId, editingForActiveCycles: { $ne: true }, status: 'PUBLISHED' },
          { $set: { editingForActiveCycles: true, isActive: false } },
          { session },
        );

        await this.scoringAudit.createAudit(
          user,
          'UNLOCK_FOR_ACTIVE_EDIT',
          'ScoringRuleSetVersion',
          versionId,
          { affectedCycleIds, deletedApplicationCount },
          session,
        );
        for (const cycle of impact.affectedCycles) {
          await this.scoringAudit.createAudit(
            user,
            'CYCLE_RESET_FOR_RULE_SET_EDIT',
            'EvaluationCycle',
            cycle.cycleId,
            { versionId },
            session,
          );
        }
        updatedVersionDoc = (await this.versionModel
          .findById(versionId)
          .session(session)
          .lean()
          .exec()) as Record<string, any> | null;
      });
    } finally {
      await session.endSession();
    }

    const notifiedStudentCount = await dispatchResetNotificationsHelper(
      this.notificationsService,
      this.logger,
      ruleSet.name,
      pendingNotifications,
    );
    const usage = await this.scoringService.getVersionUsageSummary(versionId);

    return {
      version: mapVersion(
        updatedVersionDoc ?? {
          _id: versionId,
          createdAt: new Date(),
          editingForActiveCycles: true,
          isActive: false,
          scoringRuleSetId: ruleSet._id,
          status: 'PUBLISHED',
          updatedAt: new Date(),
          versionNumber: 1,
        },
        usage,
      ),
      pausedCycleCount,
      deletedApplicationCount,
      notifiedStudentCount,
    };
  }

  async completeActiveEdit(
    user: AuthUser,
    versionId: string,
    dto: CompleteActiveEditDto,
  ): Promise<CompleteActiveEditResponse> {
    const { ruleSet, version } = await this.scoringService.verifyOwnedPublishedVersion(
      user,
      versionId,
    );
    const criteria = await this.scoringService.listCriteria(user, versionId);
    const activeForm = (version.applicationFormTemplate ?? ruleSet.applicationFormTemplate) as {
      blocks?: Array<{ content?: unknown }>;
    } | null;
    assertVersionCriteriaAndFormReady(criteria, activeForm, this.validator, this.validationRules);

    let pausedCyclesResponse: PausedCycleReopenCandidate[] = [];
    let syncedVersion: Record<string, any> | null = null;

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const expectedDate = dto.expectedUpdatedAt ? new Date(dto.expectedUpdatedAt) : null;
        if (expectedDate && Number.isNaN(expectedDate.getTime())) {
          throw new ConflictException('Thông tin thời gian cập nhật phiên bản không hợp lệ.');
        }

        const updatedVersion = await this.versionModel
          .findOneAndUpdate(
            {
              _id: versionId,
              editingForActiveCycles: true,
              ...(expectedDate ? { updatedAt: expectedDate } : {}),
            },
            {
              $set: {
                editingForActiveCycles: false,
                isActive: true,
                publishedAt: version.publishedAt ?? new Date(),
                status: 'PUBLISHED',
              },
            },
            { returnDocument: 'after', session },
          )
          .lean()
          .exec();
        if (!updatedVersion) {
          throw new ConflictException(
            'Phiên bản không ở trạng thái đang khóa sửa hoặc vừa bị thay đổi bởi người khác.',
          );
        }
        syncedVersion = updatedVersion as Record<string, any>;

        await this.ruleSetModel.updateOne(
          { _id: ruleSet._id },
          { $set: { isActive: true } },
          { session },
        );

        const freshRuleSet = (await this.ruleSetModel
          .findById(ruleSet._id)
          .session(session)
          .lean()
          .exec()) as Record<string, any> | null;

        pausedCyclesResponse = await syncPausedCyclesOnComplete({
          applicationModel: this.applicationModel,
          audit: this.scoringAudit,
          cycleAccess: this.cycleAccess,
          cycleModel: this.cycleModel,
          enrollmentModel: this.enrollmentModel,
          programModel: this.programModel,
          ruleSet: freshRuleSet ?? ruleSet,
          session,
          updatedVersion: updatedVersion as Record<string, any>,
          user,
          versionId,
        });

        await this.scoringAudit.createAudit(
          user,
          'COMPLETE_ACTIVE_EDIT',
          'ScoringRuleSetVersion',
          versionId,
          { syncedCycleCount: pausedCyclesResponse.length },
          session,
        );
      });
    } finally {
      await session.endSession();
    }

    const usage = await this.scoringService.getVersionUsageSummary(versionId);
    return {
      version: mapVersion(syncedVersion!, usage),
      syncedCycleCount: pausedCyclesResponse.length,
      pausedCycles: pausedCyclesResponse,
    };
  }

  async reopenPausedCycles(
    user: AuthUser,
    versionId: string,
    dto: ReopenPausedCyclesDto,
  ): Promise<ReopenPausedCyclesResponse> {
    await this.scoringService.verifyOwnedPublishedVersion(user, versionId);
    const uniqueCycleIds = [...new Set(dto.cycleIds)];

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await reopenPausedCyclesInTx({
          audit: this.scoringAudit,
          cycleAccess: this.cycleAccess,
          cycleIds: uniqueCycleIds,
          cycleModel: this.cycleModel,
          programModel: this.programModel,
          session,
          user,
          versionId,
        });
      });
    } finally {
      await session.endSession();
    }

    return {
      reopenedCycleIds: uniqueCycleIds,
      reopenedCount: uniqueCycleIds.length,
    };
  }
}
