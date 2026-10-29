import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type ClientSession, Model } from 'mongoose';

import type { EvaluationCriterionDocument } from '../../scoring/schemas/scoring-criteria.schema';
import { fingerprintAchievementLine } from '../application-submission';
import {
  type AchievementFileDocument,
  AchievementFileEntity,
} from '../schemas/achievement-file.schema';
import { isApplicationAchievementsMigrated } from '../schemas/application.schema';
import {
  type ApplicationAchievementDocument,
  ApplicationAchievementEntity,
} from '../schemas/application-achievement.schema';
import { type FileDocument, FileEntity } from '../schemas/file.schema';
import {
  type StudentAchievementDocument,
  StudentAchievementEntity,
} from '../schemas/student-achievement.schema';

export interface SubmissionLine {
  achievementSnapshot: Record<string, unknown>;
  contentFingerprint: string;
  criterionCode: string;
  sourceAchievementId: string;
}

/**
 * Dựng các dòng nộp từ selection: snapshot khai báo + minh chứng hiện tại
 * của sinh viên và fingerprint chuẩn hóa. Được ApplicationSubmitService gọi
 * trong transaction nộp bài.
 */
@Injectable()
export class SubmissionLinesService {
  constructor(
    @InjectModel(StudentAchievementEntity.name)
    private readonly studentAchievementModel: Model<StudentAchievementDocument>,
    @InjectModel(AchievementFileEntity.name)
    private readonly achievementFileModel: Model<AchievementFileDocument>,
    @InjectModel(FileEntity.name)
    private readonly fileModel: Model<FileDocument>,
    @InjectModel(ApplicationAchievementEntity.name)
    private readonly applicationAchievementModel: Model<ApplicationAchievementDocument>,
  ) {}

  /**
   * Selections suy ra từ bản đã nộp hiện hành (dùng khi client chưa lưu nháp
   * tách biệt). Không dùng riêng sourceAchievementId để so sánh nội dung.
   */
  async linkSelectionsOf(
    application: Record<string, any>,
  ): Promise<Array<{ achievementIds: string[]; criterionCode: string }>> {
    const links = isApplicationAchievementsMigrated(application)
      ? ((application.attachedAchievements ?? []) as any[])
      : await this.applicationAchievementModel
          .find({ applicationId: application._id })
          .select({ criterionCode: 1, sourceAchievementId: 1 })
          .lean()
          .exec();
    const grouped = new Map<string, string[]>();
    for (const link of links ?? []) {
      const items = grouped.get(link.criterionCode) ?? [];
      items.push(link.sourceAchievementId);
      grouped.set(link.criterionCode, items);
    }
    return [...grouped].map(([criterionCode, achievementIds]) => ({
      achievementIds,
      criterionCode,
    }));
  }

  /**
   * Dựng các dòng nộp từ selection nháp: snapshot khai báo + minh chứng hiện
   * tại của sinh viên và fingerprint chuẩn hóa. Cùng sourceAchievementId nhưng
   * nội dung/file khác nhau vẫn được nhận diện là thay đổi.
   */
  async buildSubmissionLines(
    studentId: string,
    profile: EvaluationCriterionDocument[],
    selections: Array<{ achievementIds: string[]; criterionCode: string }>,
    session: ClientSession,
    cycleId?: string,
  ): Promise<SubmissionLine[]> {
    const criterionByCode = new Map(profile.map((criterion) => [criterion.code, criterion]));
    const lines: SubmissionLine[] = [];
    for (const selection of selections) {
      const criterionCode = selection.criterionCode.trim().toUpperCase();
      const criterion = criterionByCode.get(criterionCode);
      for (const achievementId of [...new Set(selection.achievementIds)]) {
        const achievement = await this.studentAchievementModel
          .findOne({ _id: achievementId, studentId })
          .session(session)
          .lean()
          .exec();
        if (!achievement) {
          throw new ConflictException('Thành tích vừa bị thay đổi.');
        }
        if (
          achievement.declarationCycleId &&
          cycleId &&
          (achievement.declarationCycleId !== cycleId ||
            achievement.declarationCriterionCode !== criterionCode)
        ) {
          throw new ConflictException({
            code: 'CRITERION_DECLARATION_CONTEXT_MISMATCH',
            message: 'Khai báo không thuộc đợt và tiêu chí đang nộp.',
          });
        }
        const links = await this.achievementFileModel
          .find({ achievementId, deletedAt: null })
          .session(session)
          .lean()
          .exec();
        const files = await this.fileModel
          .find({ _id: { $in: links.map((link) => link.fileId) }, deletedAt: null })
          .session(session)
          .lean()
          .exec();
        const achievementSnapshot = {
          title: achievement.title,
          issuer: achievement.issuer,
          issuedDate: achievement.issuedDate,
          numericValue: achievement.numericValue,
          textValue: achievement.textValue,
          level: achievement.level,
          attributes: achievement.attributes,
          attributesSchemaVersion: (achievement as any).attributesSchemaVersion ?? 1,
          criterionInputSchema: (criterion as any)?.inputSchema ?? [],
          declarationInputSchema: achievement.declarationInputSchema ?? null,
          achievementTypeId: achievement.achievementTypeId,
          status: achievement.status,
          files: files.map((file) => ({
            fileId: file._id,
            originalName: file.originalName,
            url: `/api/achievements/files/${file._id}`,
            checksum: file.checksum,
          })),
        };
        lines.push({
          achievementSnapshot,
          contentFingerprint: fingerprintAchievementLine({
            attributes: achievement.attributes as Record<string, unknown>,
            criterionCode,
            files: achievementSnapshot.files,
            level: achievement.level,
            numericValue: achievement.numericValue,
            textValue: achievement.textValue,
          }),
          criterionCode,
          sourceAchievementId: achievementId,
        });
      }
    }
    return lines;
  }
}
