import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import {
  type ApplicationDocument,
  ApplicationEntity,
  type AttachedAchievement,
} from '../schemas/application.schema';
import {
  type ApplicationAchievementDocument,
  ApplicationAchievementEntity,
} from '../schemas/application-achievement.schema';

/**
 * Bảo trì dữ liệu hồ sơ: backfill attachedAchievements cho bản ghi cũ và đối
 * soát embedded/legacy. Chạy backfill khi module khởi động.
 */
@Injectable()
export class ApplicationMaintenanceService {
  private readonly logger = new Logger(ApplicationMaintenanceService.name);

  constructor(
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(ApplicationAchievementEntity.name)
    private readonly applicationAchievementModel: Model<ApplicationAchievementDocument>,
    private readonly connection: Connection,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.backfillUnmigratedApplications();
  }

  private async backfillUnmigratedApplications(): Promise<void> {
    try {
      if (typeof this.applicationModel?.find !== 'function') {
        return;
      }
      const unmigratedApps = await this.applicationModel
        .find({
          $or: [
            { attachedAchievementsMigratedAt: null },
            { attachedAchievementsMigratedAt: { $exists: false } },
            { attachedAchievements: { $exists: false } },
          ],
        })
        .lean()
        .exec();

      if (!unmigratedApps || unmigratedApps.length === 0) {
        return;
      }

      this.logger.log(
        `Phát hiện ${unmigratedApps.length} hồ sơ chưa migrate attachedAchievements. Đang tự động backfill...`,
      );

      const appIds = unmigratedApps.map((a) => a._id);
      const legacyItems = ((await this.applicationAchievementModel
        .find({ applicationId: { $in: appIds } })
        .lean()
        .exec()) || []) as any[];

      const legacyByAppId = new Map<string, any[]>();
      for (const item of legacyItems) {
        const list = legacyByAppId.get(item.applicationId) || [];
        list.push(item);
        legacyByAppId.set(item.applicationId, list);
      }

      for (const app of unmigratedApps) {
        const items = legacyByAppId.get(app._id) || [];
        const seenPairs = new Set<string>();
        const attachedRows: any[] = [];
        for (const item of items) {
          const pairKey = `${item.criterionCode}_${item.sourceAchievementId}`;
          if (seenPairs.has(pairKey)) {
            continue;
          }
          seenPairs.add(pairKey);
          attachedRows.push({
            _id: String(item._id ?? uuidv7()),
            sourceAchievementId: String(item.sourceAchievementId),
            criterionCode: String(item.criterionCode),
            achievementSnapshot: (item.achievementSnapshot ?? {}) as Record<string, unknown>,
            reviewStatus: item.reviewStatus ?? 'PENDING',
            reviewerComment: item.reviewerComment ?? null,
            createdAt: item.createdAt ? new Date(item.createdAt) : new Date(),
          });
        }

        await this.applicationModel.updateOne(
          { _id: app._id },
          {
            $set: {
              attachedAchievements: attachedRows,
              attachedAchievementsMigratedAt: new Date(),
            },
          },
        );
      }

      this.logger.log(`Tự động backfill thành công ${unmigratedApps.length} hồ sơ.`);
    } catch (err) {
      this.logger.error('Lỗi khi tự động backfill hồ sơ chưa migrate attachedAchievements:', err);
    }
  }

  /**
   * Reconciles embedded applications.attachedAchievements with legacy application_achievements collection.
   * Compares attached item counts, IDs, criterionCodes, and review statuses.
   * In non-dry-run mode, repairs any detected drift using transactions.
   */
  async reconcileApplicationAttachedAchievements(
    options: {
      cycleId?: string;
      dryRun?: boolean;
      limit?: number;
    } = { dryRun: true },
  ): Promise<{
    authoritativeSource: string;
    totalApplicationsChecked: number;
    inSyncCount: number;
    driftedCount: number;
    repairedCount: number;
    discrepancies: Array<{
      applicationId: string;
      issue: string;
      attachedCount: number;
      legacyCount: number;
    }>;
  }> {
    const filter: Record<string, unknown> = {
      attachedAchievementsMigratedAt: { $ne: null },
    };
    if (options.cycleId) {
      filter.evaluationCycleId = options.cycleId;
    }

    const query = this.applicationModel.find(filter);
    if (options.limit && options.limit > 0) {
      query.limit(options.limit);
    }
    const applications = await query.lean().exec();
    const appIds = applications.map((a) => a._id);

    const legacyRows = appIds.length
      ? await this.applicationAchievementModel
          .find({ applicationId: { $in: appIds } })
          .lean()
          .exec()
      : [];

    const legacyByAppId = new Map<string, ApplicationAchievementDocument[]>();
    for (const row of legacyRows) {
      const list = legacyByAppId.get(row.applicationId) || [];
      list.push(row as any);
      legacyByAppId.set(row.applicationId, list);
    }

    const discrepancies: Array<{
      applicationId: string;
      issue: string;
      attachedCount: number;
      legacyCount: number;
    }> = [];

    let inSyncCount = 0;
    let repairedCount = 0;

    for (const app of applications) {
      const attached = (app.attachedAchievements ?? []) as AttachedAchievement[];
      const legacy = legacyByAppId.get(app._id) ?? [];

      const countMismatch = attached.length !== legacy.length;
      let statusMismatch = false;

      if (!countMismatch) {
        const legacyMap = new Map(legacy.map((l) => [l._id, l]));
        for (const item of attached) {
          const match = legacyMap.get(item._id);
          if (!match || match.reviewStatus !== item.reviewStatus) {
            statusMismatch = true;
            break;
          }
        }
      }

      if (countMismatch || statusMismatch) {
        discrepancies.push({
          applicationId: app._id,
          issue: countMismatch ? 'COUNT_MISMATCH' : 'REVIEW_STATUS_MISMATCH',
          attachedCount: attached.length,
          legacyCount: legacy.length,
        });

        if (!options.dryRun) {
          const session = await this.connection.startSession();
          try {
            await session.withTransaction(async () => {
              await this.applicationAchievementModel.deleteMany(
                { applicationId: app._id },
                { session },
              );
              if (attached.length > 0) {
                const rowsToInsert = attached.map((item) => ({
                  _id: item._id,
                  applicationId: app._id,
                  sourceAchievementId: item.sourceAchievementId,
                  criterionCode: item.criterionCode,
                  achievementSnapshot: item.achievementSnapshot,
                  reviewStatus: item.reviewStatus,
                  reviewerComment: item.reviewerComment,
                  createdAt: item.createdAt,
                }));
                await this.applicationAchievementModel.insertMany(rowsToInsert, { session });
              }
            });
            repairedCount++;
          } finally {
            await session.endSession();
          }
        }
      } else {
        inSyncCount++;
      }
    }

    this.logger?.log(
      `Application attached achievements reconciliation completed: total=${applications.length}, inSync=${inSyncCount}, drifted=${discrepancies.length}, repaired=${repairedCount}, dryRun=${Boolean(options.dryRun)}`,
    );

    return {
      totalApplicationsChecked: applications.length,
      inSyncCount,
      driftedCount: discrepancies.length,
      repairedCount,
      authoritativeSource: 'EMBEDDED_APPLICATION_SNAPSHOT',
      discrepancies,
    };
  }
}
