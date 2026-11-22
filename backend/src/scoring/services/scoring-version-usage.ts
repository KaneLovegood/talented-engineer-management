import type { ClientSession, Model } from 'mongoose';

import type { ApplicationDocument } from '../../achievements/schemas/application.schema';
import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { ScoringRuleSetVersionDocument } from '../schemas/scoring-set-version.schema';
import type { RuleSetVersionUsage } from '../scoring.types';

/** Đếm liên kết khiến version bất biến, tách từ scoring.service.ts (không đổi logic). */
export class VersionUsage {
  constructor(
    private readonly versionModel: Model<ScoringRuleSetVersionDocument>,
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    private readonly applicationModel: Model<ApplicationDocument>,
  ) {}

  emptyVersionUsage(): RuleSetVersionUsage {
    return {
      evaluationCycleCount: 0,
      applicationCount: 0,
      externalRuleSourceReferenceCount: 0,
      isInUse: false,
    };
  }

  /**
   * Counts, per version, every link that makes the version binding: training programs,
   * evaluation cycles, submitted applications and criteria of other versions that still
   * inherit its rules. A version with no link may be edited or deleted in place.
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
        .select({ scoringRuleSetVersionId: 1, scoringRuleSetVersionHistory: 1 })
        .session(session ?? null)
        .lean()
        .exec(),
      this.applicationModel
        .aggregate<{ _id: string; count: number }>(
          [
            { $match: { scoringRuleSetVersionId: { $in: versionIds } } },
            { $group: { _id: '$scoringRuleSetVersionId', count: { $sum: 1 } } },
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

    for (const cycle of cycles) {
      const linkedVersionIds = new Set([
        cycle.scoringRuleSetVersionId,
        ...(cycle.scoringRuleSetVersionHistory ?? []).map((item) => item.versionId),
      ]);
      for (const versionId of linkedVersionIds) {
        const usage = usageByVersion.get(versionId);
        if (usage) {
          usage.evaluationCycleCount += 1;
        }
      }
    }
    for (const row of applicationCounts) {
      const usage = usageByVersion.get(row._id);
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
      usage.isInUse =
        usage.evaluationCycleCount > 0 ||
        usage.applicationCount > 0 ||
        usage.externalRuleSourceReferenceCount > 0;
    }
    return usageByVersion;
  }

  async getVersionUsage(versionId: string, session?: ClientSession): Promise<RuleSetVersionUsage> {
    const usageByVersion = await this.collectVersionUsage([versionId], session);
    return usageByVersion.get(versionId) ?? this.emptyVersionUsage();
  }
}
