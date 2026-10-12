import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import { DEFAULT_KSTN_TEMPLATE_CONFIG } from '../../cycles/default-application-template';
import {
  type ProgramEnrollmentDocument,
  ProgramEnrollmentEntity,
} from '../../enrollments/schemas/program-enrollment.schema';
import { type FacultyDocument, FacultyEntity } from '../../programs/schemas/faculty.schema';
import { type ProgramDocument, ProgramEntity } from '../../programs/schemas/program.schema';
import { fromDecimal128 } from '../../scoring/decimal-score.util';
import {
  type EvaluationCriterionDocument,
  EvaluationCriterionEntity,
} from '../../scoring/schemas/scoring-criteria.schema';
import {
  type ScoringRuleSetDocument,
  ScoringRuleSetEntity,
} from '../../scoring/schemas/scoring-set.schema';
import {
  type ScoringRuleSetVersionDocument,
  ScoringRuleSetVersionEntity,
} from '../../scoring/schemas/scoring-set-version.schema';
import type { ActiveCycleResponse, StudentApplicationResponse } from '../achievement.types';
import { hasSubmittedSuccessfully as hasSubmittedSuccessfullyFor } from '../application-workflow';
import { isApplicationAchievementsMigrated } from '../schemas/application.schema';
import {
  type ApplicationAchievementDocument,
  ApplicationAchievementEntity,
} from '../schemas/application-achievement.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../schemas/program-cycle.schema';
import { ApplicationLookupService } from './application-lookup.service';

/**
 * Mapping hồ sơ/đợt sang response cho sinh viên: chi tiết hồ sơ kèm điểm,
 * minh chứng, capability và thông tin đợt. Được AchievementsService (facade)
 * khởi tạo nội bộ và ủy quyền toàn bộ API mapping hiển thị.
 */
@Injectable()
export class ApplicationViewService {
  constructor(
    @InjectModel(ApplicationAchievementEntity.name)
    private readonly applicationAchievementModel: Model<ApplicationAchievementDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(ScoringRuleSetVersionEntity.name)
    private readonly ruleSetVersionModel: Model<ScoringRuleSetVersionDocument>,
    @InjectModel(ScoringRuleSetEntity.name)
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(FacultyEntity.name)
    private readonly facultyModel: Model<FacultyDocument>,
    @InjectModel(EvaluationCriterionEntity.name)
    private readonly criterionModel: Model<EvaluationCriterionDocument>,
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly programEnrollmentModel: Model<ProgramEnrollmentDocument>,
    private readonly applicationLookups: ApplicationLookupService,
  ) {}

  async mapApplication(
    application: Record<string, any>,
    options?: { user?: AuthUser },
  ): Promise<StudentApplicationResponse> {
    let links: any[];
    if (isApplicationAchievementsMigrated(application)) {
      links = [...(application.attachedAchievements ?? [])].sort((a: any, b: any) => {
        const c = String(a.criterionCode).localeCompare(String(b.criterionCode));
        if (c !== 0) {
          return c;
        }
        const da = new Date(a.createdAt ?? 0).getTime();
        const db = new Date(b.createdAt ?? 0).getTime();
        return da - db;
      });
    } else {
      links = await this.applicationAchievementModel
        .find({ applicationId: application._id })
        .sort({ criterionCode: 1, createdAt: 1 })
        .lean()
        .exec();
    }
    const grouped = new Map<string, any[]>();
    for (const link of links) {
      const items = grouped.get(link.criterionCode) ?? [];
      items.push(link);
      grouped.set(link.criterionCode, items);
    }

    const cycle = await this.evaluationCycleModel.findById(application.evaluationCycleId).exec();
    let cycleName = cycle?.name;
    if (!cycleName || cycleName.includes('undefined')) {
      if (cycle?.scoringRuleSetVersionId) {
        const version = await this.ruleSetVersionModel
          .findById(cycle.scoringRuleSetVersionId)
          .lean()
          .exec();
        const ruleSet = version
          ? await this.ruleSetModel.findById(version.scoringRuleSetId).lean().exec()
          : null;
        if (ruleSet?.name) {
          cycleName = `Đợt xét tuyển ${ruleSet.name}`;
        }
      }
    }
    if (!cycleName) {
      cycleName = 'Đợt xét tuyển KSTN';
    }

    let program: any = null;
    let faculty: any = null;
    if (cycle?.programId) {
      program = await this.programModel.findById(cycle.programId).exec();
      if (program?.facultyId) {
        faculty = await this.facultyModel.findById(program.facultyId).exec();
      }
    }

    let totalScore: number | undefined = undefined;
    if (application.totalScore !== undefined && application.totalScore !== null) {
      const parsed = fromDecimal128(application.totalScore as never);
      // fromDecimal128 returns 0 for null/unparseable; only keep when persistence
      // actually holds a value or breakdown fallback below will recompute.
      totalScore = parsed;
    }
    if (
      (totalScore === undefined || isNaN(totalScore)) &&
      Array.isArray(application.scoreBreakdown) &&
      application.scoreBreakdown.length > 0
    ) {
      const sum = application.scoreBreakdown.reduce((acc: number, item: any) => {
        const s = item.score ?? item.finalScore ?? 0;
        return acc + (typeof s === 'number' ? s : parseFloat(String(s)) || 0);
      }, 0);
      totalScore = sum;
    }

    const scoreMap = new Map<string, number>();
    if (Array.isArray(application.scoreBreakdown)) {
      for (const item of application.scoreBreakdown) {
        if (item.criterionCode && item.score !== undefined) {
          scoreMap.set(item.criterionCode, Number(item.score));
        }
      }
    }

    const criteria = cycle?.scoringRuleSetVersionId
      ? await this.criterionModel
          .find({ scoringRuleSetVersionId: cycle.scoringRuleSetVersionId })
          .select({
            code: 1,
            name: 1,
            description: 1,
            isMandatory: 1,
            gpaConfig: 1,
            creditConfig: 1,
            professionalTrainingConfig: 1,
          })
          .lean()
          .exec()
      : [];
    const criterionMap = new Map(criteria.map((c: any) => [c.code, c]));

    const selections = [...grouped].map(([criterionCode, items]) => {
      const critScore = scoreMap.get(criterionCode);
      const crit = criterionMap.get(criterionCode);
      let conditionText = crit?.description || '';
      if (crit?.gpaConfig) {
        conditionText = `GPA tích lũy tối thiểu: ≥ ${crit.gpaConfig.minimumGpa ?? 3.2} (thang điểm ${crit.gpaConfig.scale ?? 4}).`;
      } else if (crit?.creditConfig) {
        conditionText = `Số tín chỉ tích lũy tối thiểu: ≥ ${crit.creditConfig.minimumPassedCredits ?? 30} tín chỉ. ${crit.creditConfig.allowFailedCredits ? '' : 'Không nợ tín chỉ / Không có tín chỉ không đạt.'}`;
      } else if (crit?.professionalTrainingConfig) {
        conditionText = `Thời lượng tối thiểu: ≥ ${crit.professionalTrainingConfig.minimumDurationHours ?? 30} giờ bồi dưỡng chuyên môn.`;
      }

      return {
        criterionCode,
        criterionName: crit?.name ?? criterionCode,
        criterionCondition: conditionText || null,
        isMandatory: crit?.isMandatory ?? false,
        achievementIds: items.map((i) => i.sourceAchievementId),
        score:
          critScore !== undefined
            ? critScore
            : totalScore !== undefined && totalScore > 0
              ? totalScore
              : undefined,
        items: items.map((i) => ({
          id: i._id,
          sourceAchievementId: i.sourceAchievementId,
          criterionCode: i.criterionCode,
          reviewStatus: i.reviewStatus,
          reviewerComment: i.reviewerComment ?? null,
          isResubmitted: i.isResubmitted === true,
          lastChangedSubmissionRevision: i.lastChangedSubmissionRevision ?? null,
          reviewedSubmissionRevision: i.reviewedSubmissionRevision ?? null,
          score: critScore,
          snapshot: i.achievementSnapshot ?? {},
        })),
      };
    });

    let capability: { blockedReasonCode: string | null; canEdit: boolean; canSubmit: boolean } = {
      blockedReasonCode: null,
      canEdit: false,
      canSubmit: false,
    };
    if (options?.user && cycle) {
      const resolved = await this.applicationLookups.resolveStudentCapability(
        options.user,
        {
          _id: String(application.evaluationCycleId),
          programId: String(cycle.programId ?? program?._id ?? ''),
          status: cycle.status,
          type: cycle.type,
        },
        { status: application.status },
        program ? { facultyCode: program.facultyCode ?? null, majorCode: program.majorCode } : null,
      );
      capability = {
        blockedReasonCode: resolved.blockedReasonCode,
        canEdit: resolved.canEdit,
        canSubmit: resolved.canSubmit,
      };
    }

    const enrollment =
      application.enrollmentId ||
      application.status === 'APPROVED' ||
      application.status === 'CLASS_ASSIGNED' ||
      application.status === 'CONTINUED' ||
      application.status === 'COMPLETED'
        ? ((
            await this.programEnrollmentModel.aggregate<{
              id: string;
              classId: string | null;
              class: { id: string; code: string; name: string } | null;
            }>([
              {
                $match: application.enrollmentId
                  ? { _id: application.enrollmentId }
                  : {
                      entryCycleId: application.evaluationCycleId,
                      studentId: application.studentId,
                    },
              },
              { $limit: 1 },
              {
                $lookup: {
                  from: 'program_classes',
                  localField: 'classId',
                  foreignField: '_id',
                  as: 'classes',
                },
              },
              {
                $project: {
                  _id: 0,
                  id: '$_id',
                  classId: 1,
                  class: {
                    $cond: [
                      { $gt: [{ $size: '$classes' }, 0] },
                      {
                        id: { $arrayElemAt: ['$classes._id', 0] },
                        code: { $arrayElemAt: ['$classes.code', 0] },
                        name: { $arrayElemAt: ['$classes.name', 0] },
                      },
                      null,
                    ],
                  },
                },
              },
            ])
          )[0] ?? null)
        : null;
    const attemptNumber = application.attemptNumber ?? 1;
    return {
      id: application._id,
      enrollment,
      applicationForm: application.applicationForm ?? null,
      draft: application.draftSelections
        ? {
            applicationForm: application.draftApplicationForm ?? null,
            selections: application.draftSelections,
          }
        : null,
      studyPlan: application.studyPlan ?? null,
      applicationPdfFileId: application.applicationPdfFileId ?? null,
      currentStepId: application.currentStepId ?? null,
      lastSavedAt: application.lastSavedAt ? new Date(application.lastSavedAt).toISOString() : null,
      cycleId: application.evaluationCycleId,
      cycleName,
      academicYear: cycle?.academicYear ?? null,
      programId: program?._id ?? cycle?.programId ?? null,
      programName: program?.name ?? 'Chương trình KSTN',
      programCode: program?.code ?? '',
      facultyName: faculty?.name ?? 'Khoa đào tạo',
      totalScore,
      scoreBreakdown: application.scoreBreakdown ?? [],
      paperReceivedAt: application.paperReceivedAt
        ? new Date(application.paperReceivedAt).toISOString()
        : null,
      status: application.status,
      outcomeStatus: application.outcomeStatus ?? null,
      decisionReason: application.decisionReason ?? null,
      attemptNumber,
      sourceApplicationId: application.sourceApplicationId ?? null,
      hasSubmittedSuccessfully: hasSubmittedSuccessfullyFor(application),
      canReapply: false,
      requiresCriteriaResubmission: application.requiresCriteriaResubmission === true,
      submittedAt: application.submittedAt ? new Date(application.submittedAt).toISOString() : null,
      resubmitCount: application.resubmitCount ?? 0,
      lastResubmittedAt: application.lastResubmittedAt
        ? new Date(application.lastResubmittedAt).toISOString()
        : null,
      submissionRevision: application.submissionRevision ?? 0,
      reviewRevision: application.reviewRevision ?? 0,
      draftRevision: application.draftRevision ?? 0,
      canSubmit: capability.canSubmit,
      canEdit: capability.canEdit,
      blockedReasonCode: capability.blockedReasonCode,
      submissionMethod: application.submissionMethod ?? 'ONLINE',
      updatedAt: application.updatedAt ? new Date(application.updatedAt).toISOString() : null,
      selections,
    };
  }

  async mapActiveCycle(
    cycle: EvaluationCycleDocument,
    profile: Record<string, any>,
    ruleSet?: Record<string, any> | null,
    version?: Record<string, any> | null,
  ): Promise<ActiveCycleResponse> {
    const ruleSetName = ruleSet?.name ?? cycle.name;
    const versionCode = version ? `Phiên bản ${version.versionNumber}` : 'Phiên bản 1';
    const programCode = ruleSet?.entryCohortCode ?? 'KSTN';

    let program: any = null;
    let faculty: any = null;
    if (cycle.programId) {
      program = await this.programModel.findById(cycle.programId).exec();
      if (program?.facultyId) {
        faculty = await this.facultyModel.findById(program.facultyId).exec();
      }
    }

    return {
      id: cycle._id,
      allowPaperSubmission: cycle.allowPaperSubmission,
      programId: cycle.programId,
      programName: program?.name ?? 'Chương trình KSTN',
      programCode: program?.code ?? '',
      facultyName: faculty?.name ?? 'Khoa đào tạo',
      academicYear: cycle.academicYear ?? '',
      roundNumber: cycle.roundNumber,
      name:
        cycle.name && !cycle.name.includes('undefined')
          ? cycle.name
          : `Đợt xét tuyển ${ruleSetName}`,
      type: cycle.type,
      applicationStartAt: cycle.applicationStartAt.toISOString(),
      applicationEndAt: cycle.applicationEndAt.toISOString(),
      isExpired: Date.now() >= cycle.applicationEndAt.getTime(),
      status:
        cycle.status !== 'ENDED' && Date.now() >= cycle.applicationEndAt.getTime()
          ? 'ENDED'
          : cycle.status,
      intakePaused: cycle.intakePaused ?? false,
      endedAt:
        cycle.endedAt?.toISOString() ??
        (Date.now() >= cycle.applicationEndAt.getTime()
          ? cycle.applicationEndAt.toISOString()
          : null),
      endReason:
        cycle.endReason ?? (Date.now() >= cycle.applicationEndAt.getTime() ? 'DEADLINE' : null),
      scoringRuleSet: {
        id: cycle.scoringRuleSetVersionId,
        code: programCode,
        versionCode,
        title: ruleSetName,
      },
      criteria: profile.map((item: Record<string, any>) => {
        let conditionText = item.description || '';
        if (item.gpaConfig) {
          conditionText = `GPA tích lũy tối thiểu: ≥ ${item.gpaConfig.minimumGpa ?? 3.2} (thang điểm ${item.gpaConfig.scale ?? 4}).`;
        } else if (item.creditConfig) {
          conditionText = `Số tín chỉ tích lũy tối thiểu: ≥ ${item.creditConfig.minimumPassedCredits ?? 30} tín chỉ. ${item.creditConfig.allowFailedCredits ? '' : 'Không nợ tín chỉ / Không có tín chỉ không đạt.'}`;
        } else if (item.professionalTrainingConfig) {
          conditionText = `Thời lượng tối thiểu: ≥ ${item.professionalTrainingConfig.minimumDurationHours ?? 30} giờ bồi dưỡng chuyên môn.`;
        }

        const maxScoreNum =
          item.maxScore !== undefined && item.maxScore !== null ? Number(item.maxScore) : 0;
        const weightNum =
          item.weight !== undefined && item.weight !== null ? Number(item.weight) : 1;
        return {
          achievementTypeId: item.achievementTypeId ?? null,
          code: item.code,
          name: item.name,
          description: item.description || '',
          inputSchema: item.inputSchema ?? [],
          condition: conditionText,
          evidence: item.evidence || '',
          isMandatory: Boolean(item.isMandatory),
          requiresStudentSelection: true,
          pointsDescription: String(maxScoreNum),
          maxScore: maxScoreNum,
          weight: weightNum,
          allowMultipleEvidence: Boolean(item.allowMultipleEvidence),
          scoring: item.scoring ?? { groups: [] },
          gpaConfig: item.gpaConfig ?? null,
          creditConfig: item.creditConfig ?? null,
          professionalTrainingConfig: item.professionalTrainingConfig ?? null,
        };
      }),
      applicationFormTemplate: this.resolveFormTemplate(
        ruleSet?.applicationFormTemplate,
        cycle.applicationFormTemplate,
      ),
    };
  }

  private resolveFormTemplate(
    ...candidates: unknown[]
  ): Record<string, unknown> | typeof DEFAULT_KSTN_TEMPLATE_CONFIG {
    for (const candidate of candidates) {
      if (
        candidate &&
        typeof candidate === 'object' &&
        Array.isArray((candidate as { blocks?: unknown }).blocks) &&
        ((candidate as { blocks: unknown[] }).blocks.length ?? 0) > 0
      ) {
        return candidate as Record<string, unknown>;
      }
    }
    return DEFAULT_KSTN_TEMPLATE_CONFIG;
  }
}
