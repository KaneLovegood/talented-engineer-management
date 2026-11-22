import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type ClientSession, Model } from 'mongoose';

import { scoreAchievement } from '../../scoring/criterion-scoring';
import type { VersionCriterionRecord } from '../../scoring/schemas/scoring-set-version.schema';
import {
  type CompatibilityEvidence,
  evaluateCriterionCompatibility,
} from '../lib/criterion-achievement-compatibility';
import { type FileDocument, FileEntity } from '../schemas/file.schema';
import {
  getActiveAchievementFiles,
  type StudentAchievementDocument,
  StudentAchievementEntity,
} from '../schemas/student-achievement.schema';

export interface SubmissionLineInput {
  achievementSnapshot: Record<string, unknown>;
  contentFingerprint: string;
  criterionCode: string;
  sourceAchievementId: string;
}

/**
 * Validate từng khai báo trong bản nộp (trong transaction): schema trường
 * bắt buộc, tệp minh chứng với hình thức ONLINE và khớp quy tắc tính điểm
 * khi policy là SUBMITTED_ONLY. Được ApplicationSubmitService gọi.
 */
@Injectable()
export class SubmissionValidationService {
  constructor(
    @InjectModel(StudentAchievementEntity.name)
    private readonly studentAchievementModel: Model<StudentAchievementDocument>,
    @InjectModel(FileEntity.name)
    private readonly fileModel: Model<FileDocument>,
  ) {}

  async validateSubmissionLines(input: {
    policy: string;
    profile: VersionCriterionRecord[];
    session: ClientSession;
    submissionLines: SubmissionLineInput[];
    submissionMethod: string;
    userId: string;
  }): Promise<void> {
    const { policy, profile, session, submissionLines, submissionMethod, userId } = input;
    // Pre-fetch files for ONLINE submissions in batch to eliminate N+1 queries
    const linkAchievementFilesBySourceId = new Map<
      string,
      Array<{ fileId: string; documentType?: string }>
    >();
    const validFileIdSet = new Set<string>();
    const ownedEvidence = new Map<string, CompatibilityEvidence>();

    if (submissionMethod === 'ONLINE' && typeof this.studentAchievementModel?.find === 'function') {
      const allSourceIds = [
        ...new Set(
          submissionLines
            .map((l: any) => l.sourceAchievementId)
            .filter((id: any): id is string => Boolean(id)),
        ),
      ];
      if (allSourceIds.length > 0) {
        const achievementsWithFiles = await this.studentAchievementModel
          .find({ _id: { $in: allSourceIds } })
          .select({ _id: 1, files: 1 })
          .session(session)
          .lean()
          .exec();

        const allFileIdsSet = new Set<string>();
        for (const achievement of achievementsWithFiles || []) {
          const activeFiles = getActiveAchievementFiles(achievement);
          linkAchievementFilesBySourceId.set(achievement._id, activeFiles);
          for (const lf of activeFiles) {
            allFileIdsSet.add(lf.fileId);
          }
        }

        const allFileIds = [...allFileIdsSet];
        if (allFileIds.length > 0) {
          const validFiles = await this.fileModel
            .find({
              _id: { $in: allFileIds },
              deletedAt: null,
              $or: [{ uploadedByUserId: userId }, { uploadedBy: userId }],
            })
            .session(session)
            .lean()
            .exec();

          for (const vf of validFiles || []) {
            validFileIdSet.add(vf._id);
            ownedEvidence.set(vf._id, {
              fileId: vf._id,
              mimeType: vf.mimeType,
              sizeBytes: vf.sizeBytes,
            });
          }
        }
      }
    }

    // Validate each declaration being submitted (bản nháp đã khóa, không
    // phải bản đã nộp cũ).
    for (const link of submissionLines) {
      const criterion = profile.find((c) => c.code === link.criterionCode);
      if (!criterion) {
        throw new BadRequestException({
          code: 'CRITERION_NOT_FOUND',
          criterionCode: link.criterionCode,
          message: `Tiêu chí ${link.criterionCode} không thuộc đợt xét tuyển.`,
        });
      }

      const snapshot = (link.achievementSnapshot || {}) as any;
      const attrs = (snapshot.attributes || {}) as Record<string, any>;

      if (criterion.code === 'SCIENTIFIC_PUBLICATION') {
        const authorRoleField = (criterion.inputSchema || []).find(
          (field) => field.key.trim().toUpperCase() === 'AUTHOR_ROLE',
        );
        const selectedAuthorRoles = authorRoleField ? attrs[authorRoleField.key] : undefined;
        const authorRoles = Array.isArray(selectedAuthorRoles)
          ? selectedAuthorRoles.map((role) => String(role).trim().toLocaleLowerCase('vi'))
          : selectedAuthorRoles
            ? [String(selectedAuthorRoles).trim().toLocaleLowerCase('vi')]
            : [];
        if (
          authorRoles.some((role) => role.includes('đồng tác giả')) &&
          authorRoles.some((role) => role.includes('tác giả liên hệ'))
        ) {
          throw new BadRequestException({
            code: 'CRITERION_DECLARATION_INVALID',
            criterionCode: criterion.code,
            criterionName: criterion.name,
            fieldKey: authorRoleField?.key ?? 'AUTHOR_ROLE',
            fieldLabel: authorRoleField?.label ?? 'Vai trò tác giả',
            message: 'Vai trò Đồng tác giả không được chọn đồng thời với Tác giả liên hệ.',
          });
        }
      }

      // 1. Schema check: required fields must be present and non-empty
      // File fields are uploaded via a separate endpoint and stored as
      // achievement-file links, never inside snapshot.attributes. They are
      // validated by the evidence check in step 2 below, so they must be
      // skipped here to avoid a misleading CRITERION_DECLARATION_INVALID.
      for (const field of criterion.inputSchema || []) {
        if (field.type === 'file') {
          continue;
        }
        if (field.required) {
          const valByKey = attrs[field.key];
          const valByMapsTo = field.mapsTo ? attrs[field.mapsTo] : undefined;
          let isSatisfied =
            (valByKey !== undefined && valByKey !== null && String(valByKey).trim() !== '') ||
            (valByMapsTo !== undefined &&
              valByMapsTo !== null &&
              String(valByMapsTo).trim() !== '');

          if (!isSatisfied) {
            if (
              (field.mapsTo === 'GPA' ||
                field.mapsTo === 'CONDUCT_SCORE' ||
                field.key === 'GPA' ||
                field.key === 'CONDUCT_SCORE') &&
              snapshot.numericValue !== null &&
              snapshot.numericValue !== undefined &&
              snapshot.numericValue !== ''
            ) {
              isSatisfied = true;
            } else if (
              (field.mapsTo === 'CERTIFICATE_TYPE' || field.mapsTo === 'AWARD_RANK') &&
              snapshot.level &&
              String(snapshot.level).trim() !== ''
            ) {
              isSatisfied = true;
            }
          }

          if (!isSatisfied) {
            throw new BadRequestException({
              code: 'CRITERION_DECLARATION_INVALID',
              criterionCode: criterion.code,
              criterionName: criterion.name,
              fieldKey: field.key,
              fieldLabel: field.label || field.key,
              message: `Tiêu chí "${criterion.name}" thiếu trường bắt buộc "${field.label || field.key}".`,
            });
          }
        }
      }

      // 2. Evidence file check for ONLINE submissions
      if (submissionMethod === 'ONLINE') {
        let linkFiles = linkAchievementFilesBySourceId.get(link.sourceAchievementId);
        if (!linkFiles) {
          const achievement = await this.studentAchievementModel
            .findById(link.sourceAchievementId)
            .select({ files: 1 })
            .session(session)
            .lean()
            .exec();
          linkFiles = getActiveAchievementFiles(achievement);
        }
        if (!linkFiles?.length) {
          throw new BadRequestException({
            code: 'CRITERION_EVIDENCE_REQUIRED',
            criterionCode: criterion.code,
            criterionName: criterion.name,
            message: `Tiêu chí "${criterion.name}" chưa có tệp minh chứng hợp lệ.`,
          });
        }
        const fileIds = linkFiles.map((f: any) => f.fileId);
        const hasValidFile = fileIds.some((fId: string) => validFileIdSet.has(fId));
        if (!hasValidFile) {
          const validFiles = await this.fileModel
            .find({
              _id: { $in: fileIds },
              deletedAt: null,
              $or: [{ uploadedByUserId: userId }, { uploadedBy: userId }],
            })
            .session(session)
            .lean()
            .exec();
          if (!validFiles?.length) {
            throw new BadRequestException({
              code: 'CRITERION_EVIDENCE_REQUIRED',
              criterionCode: criterion.code,
              criterionName: criterion.name,
              message: `Tệp minh chứng của tiêu chí "${criterion.name}" không hợp lệ hoặc không thuộc về sinh viên.`,
            });
          }
          for (const file of validFiles) {
            ownedEvidence.set(file._id, {
              fileId: file._id,
              mimeType: file.mimeType,
              sizeBytes: file.sizeBytes,
            });
          }
        }
      }

      // Revalidate the complete target shape on submit, not just key presence.
      const legacyType = snapshot.achievementTypeId ?? criterion.achievementTypeId ?? 'legacy';
      const compatibility = evaluateCriterionCompatibility(
        {
          code: criterion.code,
          achievementTypeId: criterion.achievementTypeId ?? legacyType,
          inputSchema: (criterion.inputSchema ?? []).filter(
            (field) => submissionMethod === 'ONLINE' || field.type !== 'file',
          ),
        },
        {
          achievementTypeId: legacyType,
          attributes: attrs,
          numericValue: snapshot.numericValue,
          level: snapshot.level,
          evidence: (linkAchievementFilesBySourceId.get(link.sourceAchievementId) ?? [])
            .map((link) => {
              const file = ownedEvidence.get(link.fileId);
              if (!file) {
                return undefined;
              }
              const bound = (snapshot.declarationInputSchema ?? []).some(
                (field: { type: string; key: string }) =>
                  field.type === 'file' && field.key === link.documentType,
              );
              return { ...file, ...(bound ? { fieldKey: link.documentType } : {}) };
            })
            .filter((file): file is CompatibilityEvidence => Boolean(file)),
        },
        snapshot.declarationInputSchema ?? [],
      );
      if (!compatibility.matches) {
        throw new BadRequestException({
          code: 'CRITERION_DECLARATION_INVALID',
          criterionCode: criterion.code,
          message: 'Thông tin thành tích chưa phù hợp với biểu mẫu tiêu chí.',
          issues: compatibility.issues,
        });
      }

      // 3. Rule matching check in SUBMITTED_ONLY policy
      if (policy === 'SUBMITTED_ONLY') {
        const evaluation = scoreAchievement(criterion as any, link as any, 'SUBMITTED_ONLY');
        if (evaluation.fellBack) {
          throw new BadRequestException({
            code: 'CRITERION_RULE_UNMATCHED',
            criterionCode: criterion.code,
            criterionName: criterion.name,
            message: `Khai báo của tiêu chí "${criterion.name}" không khớp với bất kỳ quy tắc tính điểm nào. Vui lòng kiểm tra và chỉnh sửa lại khai báo.`,
          });
        }
      }
    }
  }
}
