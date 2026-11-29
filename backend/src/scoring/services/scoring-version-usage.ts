import type { ClientSession, Model } from 'mongoose';

import type { ApplicationDocument } from '../../achievements/schemas/application.schema';
import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { ProgramDocument } from '../../programs/schemas/program.schema';
import type { ScoringRuleSetDocument } from '../schemas/scoring-set.schema';
import type { ScoringRuleSetVersionDocument } from '../schemas/scoring-set-version.schema';
import type {
  RuleSetVersionUsage,
  VersionCycleLinkType,
  VersionCycleReference,
  VersionExternalCriterionReference,
  VersionUsageDetailsResponse,
} from '../scoring.types';

const CYCLE_STATUS_ORDER: Record<string, number> = {
  IN_PROGRESS: 0,
  DRAFT: 1,
  ENDED: 2,
};

/** Đếm liên kết khiến version bất biến và thu thập chi tiết nơi đang sử dụng. */
export class VersionUsage {
  constructor(
    private readonly versionModel: Model<ScoringRuleSetVersionDocument>,
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    private readonly applicationModel: Model<ApplicationDocument>,
    private readonly programModel?: Model<ProgramDocument>,
    private readonly ruleSetModel?: Model<ScoringRuleSetDocument>,
  ) {}

  emptyVersionUsage(): RuleSetVersionUsage {
    return {
      evaluationCycleCount: 0,
      activeCycleCount: 0,
      endedCycleCount: 0,
      pausedForEditCycleCount: 0,
      applicationCount: 0,
      externalRuleSourceReferenceCount: 0,
      isInUse: false,
    };
  }

  /**
   * Counts, per version, every link that makes the version binding: active (non-ENDED,
   * non-deleted) evaluation cycles and non-ended applications. Completed (ENDED) cycles
   * rely on cycle snapshots and no longer lock the source version.
   */
  async collectVersionUsage(
    versionIds: string[],
    session?: ClientSession,
  ): Promise<Map<string, RuleSetVersionUsage>> {
    const usageByVersion = new Map<string, RuleSetVersionUsage>(
      versionIds.map((versionId) => [versionId, this.emptyVersionUsage()]),
    );
    if (!versionIds.length) {
      return usageByVersion;
    }
    const aggregateOptions = session ? { session } : {};

    const versions = await this.versionModel
      .find({ _id: { $in: versionIds } })
      .select({ _id: 1, 'criteria._id': 1 })
      .session(session ?? null)
      .lean()
      .exec();
    const versionByCriterionId = new Map<string, string>();
    for (const version of versions) {
      for (const criterion of version.criteria ?? []) {
        versionByCriterionId.set(criterion._id, version._id);
      }
    }

    const [cycles, applicationCounts, inheritingVersions] = await Promise.all([
      this.evaluationCycleModel
        .find({
          $or: [
            { scoringRuleSetVersionId: { $in: versionIds } },
            { 'scoringRuleSetVersionHistory.versionId': { $in: versionIds } },
          ],
        })
        .select({
          _id: 1,
          deletedAt: 1,
          pausedForRuleSetEditVersionId: 1,
          scoringRuleSetVersionHistory: 1,
          scoringRuleSetVersionId: 1,
          status: 1,
        })
        .session(session ?? null)
        .lean()
        .exec(),
      this.applicationModel
        .aggregate<{
          _id: string | { cycleId?: string | null; versionId?: string | null };
          count: number;
        }>(
          [
            { $match: { scoringRuleSetVersionId: { $in: versionIds } } },
            {
              $group: {
                _id: {
                  cycleId: '$evaluationCycleId',
                  versionId: '$scoringRuleSetVersionId',
                },
                count: { $sum: 1 },
              },
            },
          ],
          aggregateOptions,
        )
        .exec(),
      versionByCriterionId.size
        ? this.versionModel
            .find({
              'criteria.rulesSourceCriterionId': { $in: [...versionByCriterionId.keys()] },
            })
            .select({ _id: 1, 'criteria.rulesSourceCriterionId': 1 })
            .session(session ?? null)
            .lean()
            .exec()
        : [],
    ]);

    const nonBlockingCycleIds = new Set<string>();
    for (const cycle of cycles) {
      const isDeleted = Boolean(cycle.deletedAt);
      const isEnded = cycle.status === 'ENDED';
      if ((isDeleted || isEnded) && cycle._id) {
        nonBlockingCycleIds.add(String(cycle._id));
      }
      if (isDeleted) {
        continue;
      }
      const linkedVersionIds = new Set([
        cycle.scoringRuleSetVersionId,
        ...(cycle.scoringRuleSetVersionHistory ?? []).map((item) => item.versionId),
      ]);
      for (const versionId of linkedVersionIds) {
        const usage = usageByVersion.get(versionId);
        if (!usage) {
          continue;
        }
        if (isEnded) {
          usage.endedCycleCount += 1;
        } else {
          usage.activeCycleCount += 1;
          usage.evaluationCycleCount += 1;
        }
      }
      if (cycle.pausedForRuleSetEditVersionId) {
        const pausedUsage = usageByVersion.get(cycle.pausedForRuleSetEditVersionId);
        if (pausedUsage) {
          pausedUsage.pausedForEditCycleCount += 1;
        }
      }
    }
    for (const row of applicationCounts) {
      if (typeof row._id === 'string') {
        const usage = usageByVersion.get(row._id);
        if (usage) {
          usage.applicationCount += row.count;
        }
        continue;
      }
      const versionId = row._id?.versionId ? String(row._id.versionId) : '';
      const cycleId = row._id?.cycleId ? String(row._id.cycleId) : null;
      if (cycleId && nonBlockingCycleIds.has(cycleId)) {
        continue;
      }
      const usage = usageByVersion.get(versionId);
      if (usage) {
        usage.applicationCount += row.count;
      }
    }
    for (const version of inheritingVersions) {
      for (const criterion of version.criteria ?? []) {
        if (!criterion.rulesSourceCriterionId) {
          continue;
        }
        const sourceVersionId = versionByCriterionId.get(criterion.rulesSourceCriterionId);
        if (!sourceVersionId || sourceVersionId === version._id) {
          continue;
        }
        const usage = usageByVersion.get(sourceVersionId);
        if (usage) {
          usage.externalRuleSourceReferenceCount += 1;
        }
      }
    }
    for (const usage of usageByVersion.values()) {
      usage.isInUse = usage.activeCycleCount > 0 || usage.applicationCount > 0;
    }
    return usageByVersion;
  }

  async getVersionUsage(versionId: string, session?: ClientSession): Promise<RuleSetVersionUsage> {
    const usageByVersion = await this.collectVersionUsage([versionId], session);
    return usageByVersion.get(versionId) ?? this.emptyVersionUsage();
  }

  /**
   * Thu thập đầy đủ chi tiết nơi các phiên bản đang được sử dụng (chương trình,
   * đợt xét tuyển hiện hành/lịch sử/đã xóa mềm, hồ sơ và bộ tiêu chí kế thừa).
   */
  async collectUsageDetails(
    versionIds: string[],
    options: { ruleSetId: string; versionId?: string; session?: ClientSession },
  ): Promise<VersionUsageDetailsResponse> {
    const { ruleSetId, versionId, session } = options;
    if (!versionIds.length) {
      return {
        ruleSetId,
        ...(versionId ? { versionId } : {}),
        usage: this.emptyVersionUsage(),
        references: [],
        externalReferences: [],
        unlinkedApplicationCount: 0,
      };
    }

    const aggregateOptions = session ? { session } : {};
    const targetVersionIdSet = new Set(versionIds);

    const targetVersions = await this.versionModel
      .find({ _id: { $in: versionIds } })
      .select({
        _id: 1,
        versionNumber: 1,
        'criteria._id': 1,
        'criteria.code': 1,
        'criteria.name': 1,
      })
      .session(session ?? null)
      .lean()
      .exec();

    const versionNumberById = new Map<string, number>();
    const sourceCriterionById = new Map<
      string,
      { versionId: string; code: string; name: string }
    >();
    for (const version of targetVersions) {
      versionNumberById.set(version._id, version.versionNumber);
      for (const criterion of version.criteria ?? []) {
        sourceCriterionById.set(criterion._id, {
          versionId: version._id,
          code: criterion.code,
          name: criterion.name,
        });
      }
    }

    const sourceCriterionIds = [...sourceCriterionById.keys()];
    const [cycles, applicationRows, inheritingVersions] = await Promise.all([
      this.evaluationCycleModel
        .find({
          $or: [
            { scoringRuleSetVersionId: { $in: versionIds } },
            { 'scoringRuleSetVersionHistory.versionId': { $in: versionIds } },
          ],
        })
        .select({
          _id: 1,
          name: 1,
          programId: 1,
          academicYear: 1,
          type: 1,
          roundNumber: 1,
          status: 1,
          deletedAt: 1,
          pausedForRuleSetEditVersionId: 1,
          scoringRuleSetVersionId: 1,
          scoringRuleSetVersionHistory: 1,
        })
        .session(session ?? null)
        .lean()
        .exec(),
      this.applicationModel
        .aggregate<{ _id: string | null; count: number }>(
          [
            { $match: { scoringRuleSetVersionId: { $in: versionIds } } },
            { $group: { _id: '$evaluationCycleId', count: { $sum: 1 } } },
          ],
          aggregateOptions,
        )
        .exec(),
      sourceCriterionIds.length
        ? this.versionModel
            .find({
              'criteria.rulesSourceCriterionId': { $in: sourceCriterionIds },
            })
            .select({
              _id: 1,
              scoringRuleSetId: 1,
              versionNumber: 1,
              'criteria._id': 1,
              'criteria.code': 1,
              'criteria.name': 1,
              'criteria.rulesSourceCriterionId': 1,
            })
            .session(session ?? null)
            .lean()
            .exec()
        : [],
    ]);

    const appCountByCycleId = new Map<string, number>();
    let totalApplicationCount = 0;
    for (const row of applicationRows) {
      const count = Number(row.count ?? 0);
      totalApplicationCount += count;
      const cycleKey =
        row._id && typeof row._id === 'object'
          ? (row._id as { cycleId?: string | null }).cycleId
          : row._id;
      if (cycleKey) {
        const keyStr = String(cycleKey);
        appCountByCycleId.set(keyStr, (appCountByCycleId.get(keyStr) ?? 0) + count);
      }
    }

    const programIds = [...new Set(cycles.map((c) => c.programId).filter(Boolean))];
    const programs =
      programIds.length && this.programModel && typeof this.programModel.find === 'function'
        ? await this.programModel
            .find({ _id: { $in: programIds } })
            .select({ _id: 1, name: 1, code: 1, entryCohortCode: 1 })
            .session(session ?? null)
            .lean()
            .exec()
        : [];
    const programById = new Map(programs.map((p) => [p._id, p]));

    let linkedCycleAppCount = 0;
    const references: VersionCycleReference[] = cycles.map((cycle) => {
      const isCurrent = targetVersionIdSet.has(cycle.scoringRuleSetVersionId);
      const historyMatch = (cycle.scoringRuleSetVersionHistory ?? []).find((entry) =>
        targetVersionIdSet.has(entry.versionId),
      );
      const matchedVersionId = isCurrent ? cycle.scoringRuleSetVersionId : historyMatch?.versionId;
      const linkType: VersionCycleLinkType = isCurrent ? 'CURRENT' : 'HISTORY';
      const program = programById.get(cycle.programId);
      const cycleApps = appCountByCycleId.get(cycle._id) ?? 0;
      linkedCycleAppCount += cycleApps;

      return {
        cycleId: cycle._id,
        cycleName: cycle.name || `Đợt ${cycle.roundNumber ?? 1}`,
        cycleStatus: cycle.status,
        ...(cycle.type ? { cycleType: cycle.type } : {}),
        ...(cycle.academicYear ? { academicYear: cycle.academicYear } : {}),
        ...(cycle.roundNumber !== undefined ? { roundNumber: cycle.roundNumber } : {}),
        programId: cycle.programId,
        programName: program?.name ?? cycle.programId,
        ...(program?.code ? { programCode: program.code } : {}),
        ...(program?.entryCohortCode ? { entryCohortCode: program.entryCohortCode } : {}),
        linkType,
        isDeleted: Boolean(cycle.deletedAt),
        applicationCount: cycleApps,
        ...(matchedVersionId ? { versionId: matchedVersionId } : {}),
        ...(matchedVersionId && versionNumberById.has(matchedVersionId)
          ? { versionNumber: versionNumberById.get(matchedVersionId) }
          : {}),
      };
    });

    references.sort((a, b) => {
      if (a.isDeleted !== b.isDeleted) {
        return a.isDeleted ? 1 : -1;
      }
      if (a.linkType !== b.linkType) {
        return a.linkType === 'CURRENT' ? -1 : 1;
      }
      const statusA = CYCLE_STATUS_ORDER[a.cycleStatus] ?? 99;
      const statusB = CYCLE_STATUS_ORDER[b.cycleStatus] ?? 99;
      if (statusA !== statusB) {
        return statusA - statusB;
      }
      return a.programName.localeCompare(b.programName, 'vi');
    });

    const rawExternalMatches: Array<{
      ruleSetId: string;
      versionId: string;
      versionNumber: number;
      criterionId: string;
      criterionCode: string;
      criterionName: string;
      sourceCriterionId: string;
      sourceCriterionCode: string;
      sourceCriterionName: string;
    }> = [];

    for (const version of inheritingVersions) {
      if (targetVersionIdSet.has(version._id)) {
        continue;
      }
      for (const criterion of version.criteria ?? []) {
        if (!criterion.rulesSourceCriterionId) {
          continue;
        }
        const source = sourceCriterionById.get(criterion.rulesSourceCriterionId);
        if (!source) {
          continue;
        }
        rawExternalMatches.push({
          ruleSetId: version.scoringRuleSetId,
          versionId: version._id,
          versionNumber: version.versionNumber,
          criterionId: criterion._id,
          criterionCode: criterion.code,
          criterionName: criterion.name,
          sourceCriterionId: criterion.rulesSourceCriterionId,
          sourceCriterionCode: source.code,
          sourceCriterionName: source.name,
        });
      }
    }

    const externalRuleSetIds = [...new Set(rawExternalMatches.map((m) => m.ruleSetId))];
    const externalRuleSets =
      externalRuleSetIds.length && this.ruleSetModel && typeof this.ruleSetModel.find === 'function'
        ? await this.ruleSetModel
            .find({ _id: { $in: externalRuleSetIds } })
            .select({ _id: 1, name: 1, entryCohortCode: 1 })
            .session(session ?? null)
            .lean()
            .exec()
        : [];
    const externalRuleSetById = new Map(externalRuleSets.map((rs) => [rs._id, rs]));

    const externalReferences: VersionExternalCriterionReference[] = rawExternalMatches.map(
      (match) => {
        const rs = externalRuleSetById.get(match.ruleSetId);
        return {
          ruleSetId: match.ruleSetId,
          ruleSetName: rs?.name ?? match.ruleSetId,
          entryCohortCode: rs?.entryCohortCode ?? null,
          versionId: match.versionId,
          versionNumber: match.versionNumber,
          criterionId: match.criterionId,
          criterionCode: match.criterionCode,
          criterionName: match.criterionName,
          sourceCriterionId: match.sourceCriterionId,
          sourceCriterionCode: match.sourceCriterionCode,
          sourceCriterionName: match.sourceCriterionName,
        };
      },
    );

    const activeReferences = references.filter(
      (ref) => !ref.isDeleted && ref.cycleStatus !== 'ENDED',
    );
    const endedReferences = references.filter(
      (ref) => !ref.isDeleted && ref.cycleStatus === 'ENDED',
    );
    const nonBlockingLinkedAppCount = references
      .filter((ref) => ref.isDeleted || ref.cycleStatus === 'ENDED')
      .reduce((sum, ref) => sum + ref.applicationCount, 0);
    const blockingApplicationCount = Math.max(0, totalApplicationCount - nonBlockingLinkedAppCount);
    const pausedForEditCycleCount = cycles.filter(
      (cycle) =>
        !cycle.deletedAt &&
        Boolean(cycle.pausedForRuleSetEditVersionId) &&
        targetVersionIdSet.has(cycle.pausedForRuleSetEditVersionId!),
    ).length;

    const usage: RuleSetVersionUsage = {
      evaluationCycleCount: activeReferences.length,
      activeCycleCount: activeReferences.length,
      endedCycleCount: endedReferences.length,
      pausedForEditCycleCount,
      applicationCount: blockingApplicationCount,
      externalRuleSourceReferenceCount: externalReferences.length,
      isInUse: activeReferences.length > 0 || blockingApplicationCount > 0,
    };

    return {
      ruleSetId,
      ...(versionId ? { versionId } : {}),
      usage,
      references,
      externalReferences,
      unlinkedApplicationCount: Math.max(0, totalApplicationCount - linkedCycleAppCount),
    };
  }
}
