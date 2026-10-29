import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type ClientSession, Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import type { AchievementEvidenceResponse, StudentAchievementResponse } from '../achievement.types';
import { LOCKING_APPLICATION_STATUSES } from '../constants/application-status.constants';
import { assertStudent, mapEvidence } from '../lib/achievement-utils';
import {
  type AchievementFileDocument,
  AchievementFileEntity,
} from '../schemas/achievement-file.schema';
import {
  type AchievementTypeDocument,
  AchievementTypeEntity,
} from '../schemas/achievement-type.schema';
import { type ApplicationDocument, ApplicationEntity } from '../schemas/application.schema';
import {
  type ApplicationAchievementDocument,
  ApplicationAchievementEntity,
} from '../schemas/application-achievement.schema';
import { type FileDocument, FileEntity } from '../schemas/file.schema';
import {
  type StudentAchievementDocument,
  StudentAchievementEntity,
} from '../schemas/student-achievement.schema';
import { AchievementTypeService } from './achievement-type.service';

/**
 * Truy vấn thành tích của sinh viên: danh sách, chi tiết và hydrate kèm
 * minh chứng + trạng thái khóa. Được AchievementsService (facade) khởi tạo
 * nội bộ và ủy quyền toàn bộ API đọc thành tích sinh viên.
 */
@Injectable()
export class StudentAchievementService {
  constructor(
    @InjectModel(StudentAchievementEntity.name)
    private readonly studentAchievementModel: Model<StudentAchievementDocument>,
    @InjectModel(AchievementFileEntity.name)
    private readonly achievementFileModel: Model<AchievementFileDocument>,
    @InjectModel(ApplicationAchievementEntity.name)
    private readonly applicationAchievementModel: Model<ApplicationAchievementDocument>,
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(FileEntity.name)
    private readonly fileModel: Model<FileDocument>,
    @InjectModel(AchievementTypeEntity.name)
    private readonly achievementTypeModel: Model<AchievementTypeDocument>,
    private readonly achievementTypes: AchievementTypeService,
  ) {}

  async listMine(user: AuthUser): Promise<StudentAchievementResponse[]> {
    assertStudent(user);
    const achievements = await this.studentAchievementModel
      .find({ studentId: user.id, inWarehouse: { $ne: false } })
      .sort({ updatedAt: -1 })
      .lean()
      .exec();
    return this.hydrateAchievements(achievements);
  }

  async getMineById(user: AuthUser, id: string): Promise<StudentAchievementResponse> {
    assertStudent(user);
    return this.getOwnedResponse(user.id, id);
  }

  async getOwnedResponse(studentId: string, id: string): Promise<StudentAchievementResponse> {
    const achievement = await this.studentAchievementModel
      .findOne({ _id: id, studentId })
      .lean()
      .exec();
    if (!achievement) {
      throw new NotFoundException('Không tìm thấy thành tích.');
    }
    return (await this.hydrateAchievements([achievement]))[0];
  }

  async assertAchievementLinkedApplicationsWritable(
    achievementId: string,
    session: ClientSession,
  ): Promise<void> {
    const links = await this.applicationAchievementModel
      .find({ sourceAchievementId: achievementId })
      .session(session)
      .lean()
      .exec();
    const appIds = links.map((link) => link.applicationId);
    const applications = await this.applicationModel
      .find({
        $or: [
          { _id: { $in: appIds } },
          { 'attachedAchievements.sourceAchievementId': achievementId },
        ],
      })
      .session(session)
      .exec();
    for (const application of applications) {
      const matchingLinks = links.filter((link) => link.applicationId === application._id);
      const matchingEmbedded = (application.attachedAchievements ?? []).filter(
        (line) => line.sourceAchievementId === achievementId,
      );
      if (
        application.status === 'APPROVED' ||
        matchingLinks.some((link) => link.reviewStatus === 'APPROVED') ||
        matchingEmbedded.some((line) => line.reviewStatus === 'APPROVED')
      ) {
        throw new ConflictException({
          code: 'APPROVED_ACHIEVEMENT_IMMUTABLE',
          message: 'Thành tích đã duyệt đạt không thể chỉnh sửa.',
        });
      }
    }
  }

  private async hydrateAchievements(
    achievements: Array<Record<string, any>>,
  ): Promise<StudentAchievementResponse[]> {
    if (achievements.length === 0) {
      return [];
    }
    const typeIds = [...new Set(achievements.map((item) => item.achievementTypeId))];
    const achievementIds = achievements.map((item) => item._id);
    const [types, links, applicationLinks, lockedAppsWithEmbedded] = await Promise.all([
      this.achievementTypeModel
        .find({ _id: { $in: typeIds } })
        .lean()
        .exec(),
      this.achievementFileModel
        .find({ achievementId: { $in: achievementIds }, deletedAt: null })
        .lean()
        .exec(),
      this.applicationAchievementModel
        .find({ sourceAchievementId: { $in: achievementIds } })
        .select({ sourceAchievementId: 1, applicationId: 1 })
        .lean()
        .exec(),
      this.applicationModel
        .find({
          'attachedAchievements.sourceAchievementId': { $in: achievementIds },
          status: { $in: LOCKING_APPLICATION_STATUSES },
        })
        .select({ 'attachedAchievements.sourceAchievementId': 1 })
        .lean()
        .exec(),
    ]);
    const candidateAppIds = applicationLinks.map((link) => link.applicationId);
    const lockingApplications =
      candidateAppIds.length > 0
        ? await this.applicationModel
            .find({
              _id: { $in: candidateAppIds },
              status: { $in: LOCKING_APPLICATION_STATUSES },
            })
            .select({ _id: 1 })
            .lean()
            .exec()
        : [];
    const lockingApplicationIds = new Set(lockingApplications.map((item) => item._id));
    const lockedIds = new Set([
      ...applicationLinks
        .filter((link) => lockingApplicationIds.has(link.applicationId))
        .map((link) => link.sourceAchievementId),
      ...lockedAppsWithEmbedded.flatMap((app: any) =>
        (app.attachedAchievements ?? [])
          .filter((att: any) => achievementIds.includes(att.sourceAchievementId))
          .map((att: any) => att.sourceAchievementId),
      ),
    ]);
    const files = await this.fileModel
      .find({ _id: { $in: links.map((link) => link.fileId) }, deletedAt: null })
      .lean()
      .exec();
    const typeById = new Map(types.map((type) => [type._id, type]));
    const fileById = new Map(files.map((file) => [file._id, file]));
    const linksByAchievement = new Map<string, AchievementEvidenceResponse[]>();
    for (const link of links) {
      const file = fileById.get(link.fileId);
      if (!file) {
        continue;
      }
      const evidence = linksByAchievement.get(link.achievementId) ?? [];
      evidence.push(mapEvidence(link, file));
      linksByAchievement.set(link.achievementId, evidence);
    }

    return achievements.map((achievement) => {
      const type = typeById.get(achievement.achievementTypeId);
      if (!type) {
        throw new ConflictException('Loại thành tích đã bị thiếu khỏi hệ thống.');
      }
      return {
        id: achievement._id,
        inWarehouse: achievement.inWarehouse !== false,
        declarationCycleId: achievement.declarationCycleId ?? null,
        declarationCriterionCode: achievement.declarationCriterionCode ?? null,
        declarationInputSchema: achievement.declarationInputSchema ?? null,
        achievementType: this.achievementTypes.mapType(type),
        title: achievement.title,
        issuer: achievement.issuer,
        issuedDate: new Date(achievement.issuedDate).toISOString(),
        achievementYear:
          achievement.achievementYear && achievement.achievementYear <= 10
            ? achievement.achievementYear
            : 1,
        numericValue: achievement.numericValue ?? null,
        textValue: achievement.textValue ?? null,
        level: achievement.level ?? null,
        attributes: achievement.attributes ?? {},
        attributesSchemaVersion: achievement.attributesSchemaVersion ?? 1,
        status: achievement.status,
        sourceFlow: achievement.sourceFlow ?? 'MANUAL',
        aiJobId: achievement.aiJobId ?? null,
        reviewerComment: achievement.reviewerComment ?? null,
        evidence: linksByAchievement.get(achievement._id) ?? [],
        locked: false,
        submittedAt: achievement.submittedAt
          ? new Date(achievement.submittedAt).toISOString()
          : achievement.createdAt
            ? new Date(achievement.createdAt).toISOString()
            : null,
        createdAt: new Date(achievement.createdAt).toISOString(),
        updatedAt: new Date(achievement.updatedAt).toISOString(),
      };
    });
  }
}
