import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { ADMIN_ROLE_CODES } from '../../auth/admin-roles.constants';
import type { AuthUser } from '../../auth/auth.types';
import { CLOSED_UNSUBMITTED_DECISION_REASONS } from '../../cycles/cycle-type';
import { type ProgramDocument, ProgramEntity } from '../../programs/schemas/program.schema';
import { scoreCriterion } from '../../scoring/criterion-scoring';
import {
  type EvaluationCriterionDocument,
  EvaluationCriterionEntity,
} from '../../scoring/schemas/scoring-criteria.schema';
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

export interface ReviewerApplicationStatsResult {
  total: number;
  byStatus: Record<string, number>;
  byCycle: Array<{ cycleId: string; count: number }>;
  bySubmissionMethod?: Record<string, number>;
  unsubmittedCount?: number;
}

export interface CriterionCandidateEntry {
  attributes: Record<string, unknown>;
  fileCount: number;
  hasSubmission: boolean;
  id: string;
  score: number;
  status: string;
  studentId: string;
  submittedAt: Date | null;
}

/**
 * Phạm vi truy cập của cán bộ duyệt: scope filter theo chương trình/đợt,
 * kiểm tra quyền duyệt chương trình, resolve tập hồ sơ khớp tiêu chí và
 * thống kê dashboard. Được các service reviewer-query/appraisal/review gọi.
 */
@Injectable()
export class ReviewerScopeService {
  constructor(
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(ApplicationAchievementEntity.name)
    private readonly applicationAchievementModel: Model<ApplicationAchievementDocument>,
    @InjectModel(EvaluationCriterionEntity.name)
    private readonly criterionModel: Model<EvaluationCriterionDocument>,
  ) {}

  /**
   * Scope filter theo chương trình/đợt/quyền truy cập, dùng chung cho list và
   * stats. Trả về null khi phạm vi yêu cầu nằm ngoài quyền (caller quy về
   * tập rỗng) để không lộ sự tồn tại của đợt/chương trình khác.
   */
  async buildReviewerScopedFilter(
    user: AuthUser,
    query: { programId?: string; cycleId?: string },
  ): Promise<Record<string, any> | null> {
    const isSystemAdmin =
      user.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
      user.roleCodes.includes('SCHOOL_LEADERSHIP') ||
      user.roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE');

    const filter: Record<string, any> = {};
    if (query.cycleId) {
      filter.evaluationCycleId = query.cycleId;
    }

    if (query.programId) {
      const cyclesInProgram = await this.evaluationCycleModel
        .find({ programId: query.programId })
        .distinct('_id')
        .exec();
      if (filter.evaluationCycleId) {
        if (
          typeof filter.evaluationCycleId === 'string' &&
          !cyclesInProgram.map(String).includes(String(filter.evaluationCycleId))
        ) {
          return null;
        }
      } else {
        filter.evaluationCycleId = { $in: cyclesInProgram };
      }
    }

    if (!isSystemAdmin) {
      const majorPrograms = user.majorCodes?.length
        ? await this.programModel
            .find({ majorCode: { $in: user.majorCodes } })
            .select({ _id: 1 })
            .lean()
            .exec()
        : [];
      const facultyPrograms = user.facultyCodes?.length
        ? await this.programModel
            .find({ facultyCode: { $in: user.facultyCodes } })
            .select({ _id: 1 })
            .lean()
            .exec()
        : [];
      const allowedProgramIds = [
        ...(user.programIds || []),
        ...majorPrograms.map((program) => program._id),
        ...facultyPrograms.map((program) => program._id),
      ];
      const userCycleIds = await this.evaluationCycleModel
        .find({ programId: { $in: allowedProgramIds } })
        .distinct('_id')
        .exec();
      if (filter.evaluationCycleId) {
        if (typeof filter.evaluationCycleId === 'string') {
          if (!userCycleIds.map(String).includes(String(filter.evaluationCycleId))) {
            return null;
          }
        }
      } else {
        filter.evaluationCycleId = { $in: userCycleIds };
      }
    }
    return filter;
  }

  async canReviewProgram(user: AuthUser, programId: string): Promise<boolean> {
    if (
      user.roleCodes?.includes('SYSTEM_ADMINISTRATOR') ||
      user.roleCodes?.includes('SCHOOL_LEADERSHIP') ||
      user.roleCodes?.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE') ||
      user.programIds?.includes(programId)
    ) {
      return true;
    }
    const program = await this.programModel.findById(programId).lean().exec();
    if (!program) {
      return false;
    }
    if (user.facultyCodes?.includes(program.facultyCode)) {
      return true;
    }
    if (!user.majorCodes?.length) {
      return false;
    }
    return Boolean(user.majorCodes.includes(program.majorCode));
  }

  /**
   * Resolve điểm/trạng thái của 1 tiêu chí cho toàn bộ hồ sơ khớp filter thô.
   * Server-side hoàn toàn, không tải full documents về client:
   * - 1 query projection nhẹ (_id/studentId/cycle/scoreBreakdown) lấy
   *   candidates, dùng compound index sẵn có của applications;
   * - 1 query links theo (criterionCode, applicationId) (có index);
   * - criteria load theo version rồi tính điểm trong memory bằng cùng
   *   scoring engine với đường hiển thị (manual override được ưu tiên).
   * Ở quy mô hàng trăm nghìn hồ sơ, thay bước này bằng denormalize
   * per-criterion summary lên application + compound index thay vì resolve
   * lúc đọc.
   */
  async resolveCriterionCandidates(
    coarseFilter: Record<string, any>,
    criterionCode: string,
    options: { allowedStatuses?: Set<string> | null; submittedOnly?: boolean } = {},
  ): Promise<{
    entries: CriterionCandidateEntry[];
    scoreByAppId: Map<string, { status: string; score: number; hasSubmission: boolean }>;
  }> {
    const entries: CriterionCandidateEntry[] = [];
    const scoreByAppId = new Map<
      string,
      { status: string; score: number; hasSubmission: boolean }
    >();
    const candidates = await this.applicationModel
      .find(coarseFilter)
      .select({
        _id: 1,
        studentId: 1,
        evaluationCycleId: 1,
        submittedAt: 1,
        scoreBreakdown: 1,
        attachedAchievements: 1,
        attachedAchievementsMigratedAt: 1,
      })
      .lean()
      .exec();
    if (candidates.length === 0) {
      return { entries, scoreByAppId };
    }
    const linksByApplication = new Map<string, any[]>();
    const unmigratedCandidateIds: string[] = [];

    for (const candidate of candidates as any[]) {
      if (isApplicationAchievementsMigrated(candidate)) {
        const matchingItems = ((candidate.attachedAchievements ?? []) as any[])
          .filter((item) => item.criterionCode === criterionCode)
          .map((item) => ({
            ...item,
            applicationId: candidate._id,
          }));
        linksByApplication.set(String(candidate._id), matchingItems);
      } else {
        unmigratedCandidateIds.push(candidate._id);
      }
    }

    if (unmigratedCandidateIds.length > 0) {
      const links = await this.applicationAchievementModel
        .find({ applicationId: { $in: unmigratedCandidateIds }, criterionCode })
        .lean()
        .exec();
      for (const link of links) {
        const key = String((link as any).applicationId);
        const bucket = linksByApplication.get(key);
        if (bucket) {
          bucket.push(link);
        } else {
          linksByApplication.set(key, [link]);
        }
      }
    }
    // scoringRuleSetVersionId nằm trên cycle, không nằm trên application nên
    // resolve qua cycles của candidates (1 query $in duy nhất).
    const cycleIds = [
      ...new Set(candidates.map((candidate: any) => String(candidate.evaluationCycleId))),
    ];
    const versionCycles =
      cycleIds.length > 0
        ? await this.evaluationCycleModel
            .find({ _id: { $in: cycleIds } })
            .select({ scoringRuleSetVersionId: 1 })
            .lean()
            .exec()
        : [];
    const versionByCycle = new Map<string, string>(
      versionCycles.map((cycle: any) => [
        String(cycle._id),
        String(cycle.scoringRuleSetVersionId ?? ''),
      ]),
    );
    const resolvedVersionIds = [...new Set([...versionByCycle.values()])].filter(
      (id) => id.length > 0,
    );
    const criterionDocs =
      resolvedVersionIds.length > 0
        ? await this.criterionModel
            .find({ scoringRuleSetVersionId: { $in: resolvedVersionIds }, code: criterionCode })
            .lean()
            .exec()
        : [];
    const criterionByVersion = new Map<string, any>(
      criterionDocs.map((criterion: any) => [String(criterion.scoringRuleSetVersionId), criterion]),
    );

    for (const candidate of candidates as any[]) {
      const appLinks = linksByApplication.get(String(candidate._id)) ?? [];
      const primaryLink = appLinks[0] ?? null;
      const hasSubmission = Boolean(primaryLink);
      const status = primaryLink?.reviewStatus ?? 'NOT_SUBMITTED';
      let score = 0;
      if (hasSubmission) {
        const manualRow = (candidate.scoreBreakdown ?? []).find(
          (row: any) => row?.criterionCode === criterionCode && row?.isAutoScored === false,
        );
        if (manualRow?.score !== undefined) {
          score = Number(manualRow.score) || 0;
        } else {
          const versionId = versionByCycle.get(String(candidate.evaluationCycleId)) ?? '';
          const criterion = criterionByVersion.get(versionId);
          if (criterion) {
            score = Number(scoreCriterion(criterion as any, appLinks as any).score) || 0;
          }
        }
        score = Math.round(score * 100) / 100;
      }
      if (options.submittedOnly && !hasSubmission) {
        continue;
      }
      if (options.allowedStatuses && !options.allowedStatuses.has(status)) {
        continue;
      }
      const snapshot = (primaryLink?.achievementSnapshot ?? {}) as any;
      const files = primaryLink?.files ?? snapshot.evidenceFiles ?? snapshot.files ?? [];
      const entry = {
        id: String(candidate._id),
        studentId: String(candidate.studentId),
        submittedAt: candidate.submittedAt ? new Date(candidate.submittedAt) : null,
        status,
        score,
        hasSubmission,
        fileCount: Array.isArray(files) ? files.length : 0,
        attributes:
          snapshot.attributes && typeof snapshot.attributes === 'object'
            ? (snapshot.attributes as Record<string, unknown>)
            : {},
      };
      entries.push(entry);
      scoreByAppId.set(entry.id, { status, score, hasSubmission });
    }
    return { entries, scoreByAppId };
  }

  /**
   * Thống kê nhẹ số lượng hồ sơ cho dashboard: chỉ chạy count/group trên DB
   * (dùng index sẵn có), không tải danh sách hồ sơ về client.
   */
  async getReviewerApplicationStats(
    user: AuthUser,
    query: { programId?: string; cycleId?: string },
  ): Promise<ReviewerApplicationStatsResult> {
    const empty: ReviewerApplicationStatsResult = { byCycle: [], byStatus: {}, total: 0 };
    const hasAdminRole = ADMIN_ROLE_CODES.some((r) => user.roleCodes.includes(r));
    if (!hasAdminRole) {
      throw new ForbiddenException('Bạn không có quyền xem thống kê hồ sơ.');
    }
    const scopedFilter = await this.buildReviewerScopedFilter(user, query);
    if (!scopedFilter) {
      return empty;
    }
    const unsubmittedClosedClause = {
      submittedAt: null,
      decisionReason: { $in: [...CLOSED_UNSUBMITTED_DECISION_REASONS] },
    };
    const includeCycleBreakdown = Boolean(query.cycleId);
    const baseFilter: Record<string, any> = includeCycleBreakdown
      ? { ...scopedFilter, status: { $ne: 'DRAFT' }, $nor: [unsubmittedClosedClause] }
      : { ...scopedFilter, status: { $ne: 'DRAFT' } };

    const [total, statusGroups, cycleGroups, methodGroups, unsubmittedCount] = await Promise.all([
      this.applicationModel.countDocuments(baseFilter).exec(),
      this.applicationModel
        .aggregate([{ $match: baseFilter }, { $group: { _id: '$status', count: { $sum: 1 } } }])
        .exec(),
      this.applicationModel
        .aggregate([
          { $match: baseFilter },
          { $group: { _id: '$evaluationCycleId', count: { $sum: 1 } } },
        ])
        .exec(),
      includeCycleBreakdown
        ? this.applicationModel
            .aggregate([
              { $match: baseFilter },
              { $group: { _id: '$submissionMethod', count: { $sum: 1 } } },
            ])
            .exec()
        : Promise.resolve(null),
      includeCycleBreakdown
        ? this.applicationModel
            .countDocuments({
              ...scopedFilter,
              $or: [{ status: 'DRAFT' }, { status: 'REJECTED', ...unsubmittedClosedClause }],
            })
            .exec()
        : Promise.resolve(null),
    ]);
    const byStatus: Record<string, number> = {};
    for (const group of statusGroups as Array<{ _id: string; count: number }>) {
      byStatus[String(group._id)] = Number(group.count) || 0;
    }
    const byCycle = (cycleGroups as Array<{ _id: string; count: number }>).map((group) => ({
      count: Number(group.count) || 0,
      cycleId: String(group._id),
    }));
    const result: ReviewerApplicationStatsResult = {
      byCycle,
      byStatus,
      total: Number(total) || 0,
    };
    if (includeCycleBreakdown) {
      const bySubmissionMethod: Record<string, number> = {};
      for (const group of (methodGroups ?? []) as Array<{ _id: string | null; count: number }>) {
        if (group._id) {
          bySubmissionMethod[String(group._id)] = Number(group.count) || 0;
        }
      }
      result.bySubmissionMethod = bySubmissionMethod;
      result.unsubmittedCount = Number(unsubmittedCount) || 0;
    }
    return result;
  }
}
