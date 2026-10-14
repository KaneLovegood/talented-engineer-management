import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { ADMIN_ROLE_CODES } from '../../auth/admin-roles.constants';
import type { AuthUser } from '../../auth/auth.types';
import { type AuthUserDocument, AuthUserEntity } from '../../auth/schemas/auth-user.schema';
import { fromDecimal128 } from '../../scoring/decimal-score.util';
import {
  type EvaluationCriterionDocument,
  EvaluationCriterionEntity,
} from '../../scoring/schemas/scoring-criteria.schema';
import {
  type ScoringRuleSetVersionDocument,
  ScoringRuleSetVersionEntity,
} from '../../scoring/schemas/scoring-set-version.schema';
import { currentAttemptsOf } from '../lib/achievement-utils';
import {
  type AchievementTypeDocument,
  AchievementTypeEntity,
} from '../schemas/achievement-type.schema';
import {
  type ApplicationDocument,
  ApplicationEntity,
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
import {
  type AppraisalPageQuery,
  CriteriaAppraisalPageService,
} from './criteria-appraisal-page.service';
import { ReviewScoringService } from './review-scoring.service';
import { ReviewerScopeService } from './reviewer-scope.service';

/**
 * Bảng thẩm định theo tiêu chí cho cán bộ: dựng rows (minh chứng, điểm auto/
 * manual, trạng thái duyệt) cho đúng 1 trang hồ sơ. Được
 * AchievementsService (facade) khởi tạo nội bộ và ủy quyền API appraisal.
 */
@Injectable()
export class CriteriaAppraisalService {
  constructor(
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(ApplicationAchievementEntity.name)
    private readonly applicationAchievementModel: Model<ApplicationAchievementDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    @InjectModel(EvaluationCriterionEntity.name)
    private readonly criterionModel: Model<EvaluationCriterionDocument>,
    @InjectModel(AchievementTypeEntity.name)
    private readonly achievementTypeModel: Model<AchievementTypeDocument>,
    @InjectModel(ScoringRuleSetVersionEntity.name)
    private readonly ruleSetVersionModel: Model<ScoringRuleSetVersionDocument>,
    private readonly reviewerScope: ReviewerScopeService,
    private readonly reviewScoring: ReviewScoringService,
    private readonly appraisalPage: CriteriaAppraisalPageService,
  ) {}

  async getCriteriaAppraisalForReviewer(
    user: AuthUser,
    cycleId: string,
    applicationIds?: string[],
    pageQuery?: AppraisalPageQuery,
  ): Promise<any> {
    const hasAdminRole = ADMIN_ROLE_CODES.some((r) => user.roleCodes?.includes(r));
    if (!hasAdminRole) {
      throw new ForbiddenException('Bạn không có quyền xem danh sách thẩm định.');
    }

    const cycle = await this.evaluationCycleModel.findById(cycleId).exec();
    if (!cycle) {
      throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
    }

    const isSystemAdmin = user.roleCodes?.includes('SYSTEM_ADMINISTRATOR') ?? false;
    if (!isSystemAdmin && !(await this.reviewerScope.canReviewProgram(user, cycle.programId))) {
      throw new ForbiddenException('Bạn không có quyền truy cập đợt xét tuyển này.');
    }

    let criteria: any[] = [];
    if (cycle.scoringRuleSetVersionId) {
      criteria = await this.criterionModel
        .find({ scoringRuleSetVersionId: cycle.scoringRuleSetVersionId })
        .sort({ code: 1 })
        .lean()
        .exec();
    }

    // Chế độ phân trang server-side cho bảng thẩm định: frontend gửi
    // filter/sort/pagination, backend chỉ tính rows cho đúng 1 trang thay vì
    // chấm điểm toàn bộ đợt rồi trả full về client filter()/sort().
    const paged = pageQuery && (pageQuery.limit !== undefined || pageQuery.cursor !== undefined);
    let appraisalPage: {
      total: number;
      submittedTotal: number;
      cycleTotal: number;
      nextCursor: string | null;
      hasMore: boolean;
    } | null = null;

    const requestedIds = (applicationIds ?? [])
      .filter((id) => typeof id === 'string' && id.length > 0)
      .slice(0, 500);
    let applications: any[];
    if (paged) {
      // Chưa chọn tiêu chí (client cần definitions để render selector): trả
      // criteria + trang rỗng thay vì lỗi, để không tải full đợt về client.
      if (!pageQuery?.criterionCode) {
        const cycleTotal = await this.applicationModel
          .countDocuments({ evaluationCycleId: cycleId, status: { $ne: 'DRAFT' } })
          .exec();
        appraisalPage = {
          cycleTotal: Number(cycleTotal) || 0,
          hasMore: false,
          nextCursor: null,
          submittedTotal: 0,
          total: 0,
        };
        applications = [];
      } else {
        applications = await this.appraisalPage.resolveCriteriaAppraisalPage(
          cycleId,
          pageQuery ?? {},
          (page) => {
            appraisalPage = page;
          },
        );
      }
    } else {
      const applicationFilter: Record<string, any> =
        requestedIds.length > 0
          ? { _id: { $in: requestedIds }, evaluationCycleId: cycleId, status: { $ne: 'DRAFT' } }
          : { evaluationCycleId: cycleId, status: { $ne: 'DRAFT' } };
      // Khi client yêu cầu đúng các hồ sơ của trang hiện tại thì trả về đúng
      // các hồ sơ đó (bỏ dedup attempt) để mapping 1:1 với danh sách phân trang;
      // khi không có filter mới dedup về attempt mới nhất của mỗi sinh viên.
      applications =
        requestedIds.length > 0
          ? await this.applicationModel.find(applicationFilter).sort({ submittedAt: -1 }).exec()
          : currentAttemptsOf(
              await this.applicationModel.find(applicationFilter).sort({ submittedAt: -1 }).exec(),
            );
    }

    const studentIds = applications.map((a) => a.studentId);
    const students = await this.authUserModel
      .find({ _id: { $in: studentIds } })
      .lean()
      .exec();
    const studentMap = new Map(students.map((s) => [s._id.toString(), s]));

    const allAchievements: any[] = [];
    const unmigratedAppIds: string[] = [];
    for (const a of applications) {
      if (isApplicationAchievementsMigrated(a)) {
        for (const item of (a as any).attachedAchievements ?? []) {
          allAchievements.push({
            ...((item as any).toObject ? (item as any).toObject() : item),
            applicationId: (a as any)._id,
          });
        }
      } else {
        unmigratedAppIds.push((a as any)._id);
      }
    }
    if (unmigratedAppIds.length > 0) {
      const legacyItems = await this.applicationAchievementModel
        .find({ applicationId: { $in: unmigratedAppIds } })
        .lean()
        .exec();
      allAchievements.push(...legacyItems);
    }

    const achTypeIds = allAchievements
      .map((a) => (a.achievementSnapshot as any)?.achievementTypeId)
      .filter(Boolean);
    const types = await this.achievementTypeModel
      .find({ _id: { $in: achTypeIds } })
      .lean()
      .exec();
    const typeMap = new Map(types.map((t) => [t._id.toString(), t]));

    const achsByAppId = new Map<string, any[]>();
    for (const ach of allAchievements) {
      const snap = (ach.achievementSnapshot || {}) as any;
      const typeInfo = typeMap.get(snap.achievementTypeId?.toString());
      const enrichedAch = {
        ...ach,
        achievementTypeName: typeInfo?.name ?? snap.achievementTypeName ?? 'Thành tích',
        snapshot: {
          ...snap,
          achievementTypeName: typeInfo?.name ?? snap.achievementTypeName ?? 'Thành tích',
        },
      };
      const list = achsByAppId.get(ach.applicationId) || [];
      list.push(enrichedAch);
      achsByAppId.set(ach.applicationId, list);
    }

    let scoringPolicy: 'LEGACY' | 'SUBMITTED_ONLY' = 'LEGACY';
    if (cycle.scoringRuleSetVersionId && typeof this.ruleSetVersionModel?.findById === 'function') {
      const versionDoc = await this.ruleSetVersionModel
        .findById(cycle.scoringRuleSetVersionId)
        .lean()
        .exec();
      scoringPolicy = ((versionDoc as any)?.scoringPolicy ?? 'LEGACY') as
        'LEGACY' | 'SUBMITTED_ONLY';
    }

    const rows: any[] = [];
    for (const app of applications) {
      const student = studentMap.get(app.studentId);
      const appAchs = achsByAppId.get(app._id) || [];

      let computedScores: any[] = [];
      if (cycle.scoringRuleSetVersionId) {
        try {
          computedScores = await this.reviewScoring.calculateCriterionScores(
            app._id,
            cycle.scoringRuleSetVersionId,
            'PREVIEW',
            {
              app,
              criteria,
              achievements: appAchs,
              policy: scoringPolicy,
            },
          );
        } catch {
          computedScores = [];
        }
      }
      const computedMap = new Map<string, any>(computedScores.map((c) => [c.criterionCode, c]));
      const scoreBreakdownMap = new Map<string, any>(
        (app.scoreBreakdown || []).map((b: any) => [b.criterionCode, b]),
      );

      const criterionSubmissions: Record<string, any> = {};

      for (const crit of criteria) {
        const primaryAch = appAchs.find((a) => a.criterionCode === crit.code) ?? null;
        const snap = (primaryAch?.achievementSnapshot || {}) as any;

        const computed = computedMap.get(crit.code);
        const autoScore = computed ? Number(computed.score ?? 0) : 0;

        const manualEntry = scoreBreakdownMap.get(crit.code);
        const isAutoScored = manualEntry ? manualEntry.isAutoScored !== false : true;
        const manualScore =
          manualEntry?.score !== undefined ? Number(manualEntry.score) : autoScore;
        const activeScore = isAutoScored ? autoScore : manualScore;

        criterionSubmissions[crit.code] = {
          hasSubmission: Boolean(primaryAch),
          achievementId: primaryAch?._id ?? null,
          sourceAchievementId: primaryAch?.sourceAchievementId ?? null,
          reviewStatus:
            primaryAch?.reviewStatus ?? (crit.isMandatory ? 'PENDING' : 'NOT_SUBMITTED'),
          reviewerComment: primaryAch?.reviewerComment ?? '',
          title: snap.title || snap.name || primaryAch?.achievementTypeName || '',
          attributes: snap.attributes || {},
          numericValue: snap.numericValue ?? null,
          files: primaryAch?.files || snap.evidenceFiles || snap.files || [],
          autoScore: Math.round(autoScore * 100) / 100,
          manualScore: Math.round(manualScore * 100) / 100,
          activeScore: Math.round(activeScore * 100) / 100,
          isAutoScored,
          evidenceReviewStatus: computed?.evidenceReviewStatus ?? null,
          details: computed?.details ?? null,
        };
      }

      rows.push({
        applicationId: app._id,
        studentId: app.studentId,
        studentName: student?.name ?? 'Sinh viên',
        studentCode: student?.institutionalCode ?? 'N/A',
        applicationStatus: app.status,
        submissionMethod: app.submissionMethod,
        submittedAt: app.submittedAt?.toISOString() ?? null,
        totalScore: fromDecimal128(app.totalScore as never),
        applicationForm: app.applicationForm ?? {},
        studyPlan: app.studyPlan ?? {},
        applicationPdfFileId: app.applicationPdfFileId ?? null,
        criterionSubmissions,
      });
    }

    return {
      cycleId: cycle._id,
      cycleName: cycle.name,
      cycleStatus:
        cycle.status !== 'ENDED' && Date.now() >= cycle.applicationEndAt.getTime()
          ? 'ENDED'
          : cycle.status,
      intakePaused: cycle.intakePaused ?? false,
      academicYear: cycle.academicYear,
      criteria: criteria.map((c) => ({
        id: c._id,
        code: c.code,
        name: c.name,
        description: c.description,
        maxScore: Number(c.maxScore?.toString?.() ?? c.maxScore ?? 10),
        weight: Number(c.weight?.toString?.() ?? c.weight ?? 1),
        isMandatory: c.isMandatory ?? false,
        inputSchema: c.inputSchema ?? [],
      })),
      rows,
      ...(appraisalPage ?? {}),
    };
  }
}
