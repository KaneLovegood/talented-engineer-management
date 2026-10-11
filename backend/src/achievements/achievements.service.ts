import { createHash } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { copyFile, mkdir, open, rename, unlink } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  Optional,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { type ClientSession, Connection, Model, Types } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import { ADMIN_ROLE_CODES } from '../auth/admin-roles.constants';
import type { AuthUser } from '../auth/auth.types';
import { type AuthUserDocument, AuthUserEntity } from '../auth/schemas/auth-user.schema';
import { type StudentDocument, StudentEntity } from '../auth/schemas/student.schema';
import { isRosterCycleType } from '../cycles/cycle-type';
import { DEFAULT_KSTN_TEMPLATE_CONFIG } from '../cycles/default-application-template';
import { ApplicationFormDto } from '../cycles/dto/application-form.dto';
import { type AuditLogDocument, AuditLogEntity } from '../database/schemas/audit-log.schema';
import { EnrollmentsService } from '../enrollments/enrollments.service';
import {
  type ProgramEnrollmentDocument,
  ProgramEnrollmentEntity,
} from '../enrollments/schemas/program-enrollment.schema';
import { NotificationsService } from '../notifications/notifications.service';
import { type FacultyDocument, FacultyEntity } from '../programs/schemas/faculty.schema';
import { type MajorDocument, MajorEntity } from '../programs/schemas/major.schema';
import { type ProgramDocument, ProgramEntity } from '../programs/schemas/program.schema';
import { scoreAchievement, scoreCriterion } from '../scoring/criterion-scoring';
import { fromDecimal128, normalizeScoreInput, toDecimal128 } from '../scoring/decimal-score.util';
import {
  type EvaluationCriterionDocument,
  EvaluationCriterionEntity,
} from '../scoring/schemas/scoring-criteria.schema';
import {
  type ScoringRuleSetDocument,
  ScoringRuleSetEntity,
} from '../scoring/schemas/scoring-set.schema';
import {
  type ScoringRuleSetVersionDocument,
  ScoringRuleSetVersionEntity,
} from '../scoring/schemas/scoring-set-version.schema';
import type { CriterionScoreBreakdownRow } from '../scoring/scoring.types';
import { MinioStorageService } from '../storage/minio-storage.service';
import type {
  AchievementAttachmentResponse,
  AchievementAttributeField,
  AchievementEvidenceResponse,
  AchievementSourceFlow,
  AchievementTypeResponse,
  ActiveCycleResponse,
  StudentAchievementResponse,
  StudentApplicationResponse,
} from './achievement.types';
import {
  type EligibilityBlockedReasonCode,
  isAdmissionCycleType,
  resolveApplicationEligibility,
} from './application-eligibility';
import {
  APPLICATION_NO_CHANGES,
  APPLICATION_REVIEW_CHANGED,
  APPLICATION_SUBMISSION_CHANGED,
  fingerprintAchievementLine,
  RESUBMISSION_CONFIRMATION_REQUIRED,
  type SubmitApplicationPayload,
} from './application-submission';
import {
  allowedActionsForApplication,
  allowedDecisionsFrom,
  type ApplicationAllowedAction,
  confirmTargetForCycleType,
  isConfirmedApplicationStatus,
  isCycleOpenForStaff,
} from './application-transitions';
import {
  canStartAnotherAttempt,
  canSubmitApplication,
  hasSubmittedSuccessfully as hasSubmittedSuccessfullyFor,
  MAX_APPLICATION_ATTEMPTS_PER_CYCLE,
  RESUBMITTABLE_APPLICATION_STATUSES,
  submissionPermissionFilter,
} from './application-workflow';
import { LOCKING_APPLICATION_STATUSES } from './constants/application-status.constants';
import { CreateAchievementDto } from './dto/create-achievement.dto';
import { CreateAchievementTypeDto } from './dto/create-achievement-type.dto';
import type { ReviewAchievementDto } from './dto/review-achievement.dto';
import { SaveApplicationDraftDto } from './dto/save-application-draft.dto';
import type { SubmitApplicationDto } from './dto/submit-application.dto';
import { UpdateAchievementDto } from './dto/update-achievement.dto';
import { UpdateAchievementTypeDto } from './dto/update-achievement-type.dto';
import type {
  ApplicationReviewDecision,
  ScoreBreakdownRowDto,
} from './dto/update-application-decision.dto';
import {
  type AchievementFileDocument,
  AchievementFileEntity,
} from './schemas/achievement-file.schema';
import {
  type AchievementHistoryDocument,
  AchievementHistoryEntity,
} from './schemas/achievement-history.schema';
import {
  type AchievementTypeDocument,
  AchievementTypeEntity,
} from './schemas/achievement-type.schema';
import {
  type ApplicationDocument,
  ApplicationEntity,
  type ApplicationStatus,
  type AttachedAchievement,
  isApplicationAchievementsMigrated,
} from './schemas/application.schema';
import {
  type ApplicationAchievementDocument,
  ApplicationAchievementEntity,
} from './schemas/application-achievement.schema';
import {
  type ApplicationStatusTransitionDocument,
  ApplicationStatusTransitionEntity,
  type ApplicationStatusTransitionStatus,
} from './schemas/application-status-transition.schema';
import {
  type ApplicationSubmissionDocument,
  ApplicationSubmissionEntity,
} from './schemas/application-submission.schema';
import { type FileDocument, FileEntity } from './schemas/file.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from './schemas/program-cycle.schema';
import {
  type StudentAchievementDocument,
  StudentAchievementEntity,
} from './schemas/student-achievement.schema';
import {
  type StudentSubmissionLockDocument,
  StudentSubmissionLockEntity,
} from './schemas/student-submission-lock.schema';
import { AchievementAttributesValidatorService } from './services/achievement-attributes-validator.service';
import { AchievementEditPolicyService } from './services/achievement-edit-policy.service';

function decodeFilename(name: string): string {
  try {
    return Buffer.from(name, 'latin1').toString('utf8');
  } catch {
    return name;
  }
}

/**
 * Chuẩn hoá danh sách id cho query `$in`: loại undefined/null/rỗng TRƯỚC khi
 * String() hoá. `String(undefined)` ra chuỗi `"undefined"` (truthy) nên filter
 * sau String() không chặn được và gây CastError ObjectId (ví dụ Program không
 * có `facultyId` làm sập toàn bộ query faculties).
 */
function compactIdStrings(values: unknown[]): string[] {
  const result = new Set<string>();
  for (const value of values) {
    if (value === undefined || value === null || value === '') {
      continue;
    }
    const normalized = String(value);
    if (normalized === '' || normalized === 'undefined' || normalized === 'null') {
      continue;
    }
    result.add(normalized);
  }
  return [...result];
}

/**
 * A cycle accepts a submission from a draft, a supplement, or a record already in
 * review that was asked to change its criteria. A decided record is never
 * resubmitted through this endpoint; it needs its own re-application flow.
 */
/** Statuses that may hold unsent draft data. */
const DRAFT_APPLICATION_STATUSES: readonly ApplicationStatus[] = ['DRAFT', 'NEEDS_SUPPLEMENT'];

type SubmissionLockOperation = 'SAVE_DRAFT' | 'SUBMIT' | 'REAPPLY';

const DEFAULT_ACHIEVEMENT_TYPES: Array<{
  code: string;
  name: string;
  description: string;
  configurationType?: string;
  classificationAliases: string[];
  attributesSchema: AchievementAttributeField[];
}> = [
  {
    // criterionTypeCode: 'SCIENTIFIC_PUBLICATION'
    code: 'SCIENTIFIC_PUBLICATION',
    name: 'Bài báo khoa học',
    description: 'Công bố khoa học trên tạp chí hoặc hội nghị trong nước và quốc tế.',
    classificationAliases: [
      'Công bố khoa học',
      'Bài báo khoa học',
      'Research paper',
      'Journal article',
      'Conference paper',
      'Scientific publication',
    ],
    attributesSchema: [
      { key: 'publicationName', label: 'Tên tạp chí / hội nghị', required: true, type: 'text' },
      {
        key: 'publicationScope',
        label: 'Phạm vi công bố',
        options: ['Trong nước', 'Quốc tế', 'Scopus Q1/Q2'],
        required: true,
        type: 'select',
      },
      {
        key: 'authorRole',
        label: 'Vai trò tác giả',
        options: ['Tác giả thứ nhất', 'Đồng tác giả', 'Tác giả liên hệ'],
        type: 'select',
      },
      { key: 'doi', label: 'DOI hoặc đường dẫn công bố', type: 'text' },
    ],
  },
  {
    // criterionTypeCode: 'COMPETITION_AWARD'
    code: 'COMPETITION_AWARD',
    name: 'Giải thưởng cuộc thi',
    description: 'Giải thưởng từ cuộc thi học thuật, nghiên cứu, kỹ năng hoặc đổi mới sáng tạo.',
    classificationAliases: [
      'Giấy chứng nhận đạt giải',
      'Giải nghiên cứu khoa học',
      'Giải thưởng cuộc thi',
      'Academic award',
      'Competition award',
      'Research award',
    ],
    attributesSchema: [
      {
        key: 'awardRank',
        label: 'Hạng giải',
        options: ['Nhất', 'Nhì', 'Ba', 'Khuyến khích', 'Khác'],
        required: true,
        type: 'select',
      },
      {
        key: 'competitionScope',
        label: 'Cấp tổ chức',
        options: ['Trường', 'Thành phố', 'Quốc gia', 'Quốc tế'],
        required: true,
        type: 'select',
      },
      { key: 'competitionName', label: 'Tên cuộc thi', type: 'text' },
    ],
  },
  {
    // criterionTypeCode: 'FOREIGN_LANGUAGE_CERTIFICATE'
    code: 'FOREIGN_LANGUAGE_CERTIFICATE',
    name: 'Chứng chỉ ngoại ngữ',
    description:
      'Chứng chỉ ngoại ngữ quốc tế hoặc trong nước còn hiệu lực (IELTS, TOEIC, VSTEP, HSK, JLPT, ...).',
    configurationType: 'LANGUAGE_CERTIFICATE',
    classificationAliases: [
      'Chứng chỉ ngoại ngữ',
      'Phiếu điểm ngoại ngữ',
      'Score report',
      'Certificate of proficiency',
      'Language certificate',
      'IELTS',
      'TOEIC',
      'TOEFL',
      'VSTEP',
      'HSK',
      'JLPT',
      'TOPIK',
      'Cambridge English',
    ],
    attributesSchema: [
      {
        key: 'certificateCode',
        label: 'Mã chứng chỉ / Loại chứng chỉ',
        required: true,
        type: 'text',
      },
      { key: 'score', label: 'Điểm', type: 'number' },
      { key: 'certificateLevel', label: 'Cấp độ (Bậc / Band)', type: 'text' },
      { key: 'expiryDate', label: 'Ngày hết hạn', type: 'date' },
    ],
  },
  {
    // criterionTypeCode: 'GPA' and 'CREDIT_REGULATION' (shared type — same document source)
    code: 'ACADEMIC_TRANSCRIPT',
    name: 'Bảng điểm học tập',
    description:
      'Bảng điểm, phiếu điểm học kỳ hoặc kết quả học tập của sinh viên (GPA, số tín chỉ).',
    classificationAliases: [
      'Phiếu điểm học kỳ',
      'Bảng điểm',
      'Kết quả học tập',
      'Academic transcript',
      'Grade report',
      'GPA report',
      'Statement of results',
      'Semester grade report',
    ],
    attributesSchema: [
      { key: 'semesterAverage', label: 'TB các môn', type: 'number' },
      { key: 'gradePointAverage', label: 'Điểm trung bình tích lũy (GPA)', type: 'number' },
      { key: 'creditsCompleted', label: 'Tín chỉ đã đạt', type: 'number' },
      { key: 'creditsFailedOrInProgress', label: 'Tín chỉ không đạt / đang học', type: 'number' },
      { key: 'academicClassification', label: 'Xếp loại', type: 'text' },
    ],
  },
  {
    // criterionTypeCode: 'CONDUCT_SCORE'
    code: 'CONDUCT_SCORE',
    name: 'Điểm rèn luyện',
    description: 'Kết quả đánh giá điểm rèn luyện của sinh viên do nhà trường cấp.',
    classificationAliases: [
      'Kết quả rèn luyện',
      'Phiếu đánh giá kết quả rèn luyện',
      'Conduct score',
      'Student conduct assessment',
    ],
    attributesSchema: [
      { key: 'conductScore', label: 'Điểm rèn luyện', required: true, type: 'number' },
      { key: 'conductClassification', label: 'Xếp loại', type: 'text' },
    ],
  },
  {
    // criterionTypeCode: 'PROFESSIONAL_TRAINING'
    code: 'PROFESSIONAL_TRAINING',
    name: 'Bồi dưỡng chuyên môn',
    description: 'Chứng chỉ, bằng cấp hoặc xác nhận hoàn thành khóa bồi dưỡng chuyên môn, kỹ năng.',
    classificationAliases: [
      'Chứng nhận bồi dưỡng',
      'Chứng chỉ kỹ năng',
      'Chứng chỉ chuyên môn',
      'Training certificate',
      'Professional development certificate',
      'Skill certificate',
    ],
    attributesSchema: [
      { key: 'trainingName', label: 'Tên khóa bồi dưỡng', required: true, type: 'text' },
      {
        key: 'trainingType',
        label: 'Hình thức',
        options: ['Trực tiếp', 'Trực tuyến', 'Kết hợp'],
        type: 'select',
      },
      { key: 'durationHours', label: 'Thời lượng (giờ)', type: 'number' },
      { key: 'organizer', label: 'Đơn vị tổ chức', type: 'text' },
    ],
  },
  {
    // criterionTypeCode: 'EXTRACURRICULAR_ACTIVITY'
    code: 'EXTRACURRICULAR_ACTIVITY',
    name: 'Hoạt động ngoại khóa',
    description:
      'Xác nhận tham gia hoạt động ngoại khóa, phong trào sinh viên, tình nguyện, câu lạc bộ.',
    classificationAliases: [
      'Giấy xác nhận hoạt động',
      'Hoạt động ngoại khóa',
      'Hoạt động tình nguyện',
      'Extracurricular activity',
      'Student activities',
      'Volunteer certificate',
      'Club membership',
    ],
    attributesSchema: [
      { key: 'activityName', label: 'Tên hoạt động', required: true, type: 'text' },
      {
        key: 'activityType',
        label: 'Loại hoạt động',
        options: ['Tình nguyện', 'Câu lạc bộ', 'Phong trào sinh viên', 'Sự kiện trường', 'Khác'],
        type: 'select',
      },
      { key: 'role', label: 'Vai trò', type: 'text' },
      { key: 'organization', label: 'Đơn vị / Tổ chức', type: 'text' },
    ],
  },
];

export interface UploadedFile {
  path: string;
  originalname: string;
  size: number;
}

export interface EvidenceDownload {
  stream: Readable;
  mimeType: string;
  originalName: string;
}

type CriterionScoreMode = 'PREVIEW' | 'FINAL';

@Injectable()
export class AchievementsService implements OnModuleInit {
  private readonly logger = new Logger(AchievementsService.name);
  private readonly uploadDirectory: string;
  private readonly isMinio: boolean;

  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(AchievementTypeEntity.name)
    private readonly achievementTypeModel: Model<AchievementTypeDocument>,
    @InjectModel(StudentAchievementEntity.name)
    private readonly studentAchievementModel: Model<StudentAchievementDocument>,
    @InjectModel(FileEntity.name)
    private readonly fileModel: Model<FileDocument>,
    @InjectModel(AchievementFileEntity.name)
    private readonly achievementFileModel: Model<AchievementFileDocument>,
    @InjectModel(AchievementHistoryEntity.name)
    private readonly achievementHistoryModel: Model<AchievementHistoryDocument>,
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(ApplicationAchievementEntity.name)
    private readonly applicationAchievementModel: Model<ApplicationAchievementDocument>,
    @InjectModel(ApplicationSubmissionEntity.name)
    private readonly applicationSubmissionModel: Model<ApplicationSubmissionDocument>,
    @InjectModel(StudentSubmissionLockEntity.name)
    private readonly studentSubmissionLockModel: Model<StudentSubmissionLockDocument>,
    @InjectModel(ApplicationStatusTransitionEntity.name)
    private readonly applicationTransitionModel: Model<ApplicationStatusTransitionDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(EvaluationCriterionEntity.name)
    private readonly criterionModel: Model<EvaluationCriterionDocument>,
    @InjectModel(ScoringRuleSetEntity.name)
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    @InjectModel(ScoringRuleSetVersionEntity.name)
    private readonly ruleSetVersionModel: Model<ScoringRuleSetVersionDocument>,
    private readonly attributesValidator: AchievementAttributesValidatorService,
    private readonly editPolicy: AchievementEditPolicyService,
    private readonly minioStorageService: MinioStorageService,
    configService: ConfigService,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    @InjectModel(FacultyEntity.name)
    private readonly facultyModel: Model<FacultyDocument>,
    @InjectModel(MajorEntity.name)
    private readonly majorModel: Model<MajorDocument>,
    @InjectModel(AuditLogEntity.name)
    private readonly auditModel: Model<AuditLogDocument>,
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly programEnrollmentModel: Model<ProgramEnrollmentDocument>,
    private readonly notificationsService: NotificationsService,
    private readonly enrollmentsService: EnrollmentsService,
    @Optional()
    @InjectModel(StudentEntity.name)
    private readonly studentModel?: Model<StudentDocument>,
  ) {
    this.uploadDirectory =
      configService.get<string>('ACHIEVEMENT_UPLOAD_DIR') ??
      join(process.cwd(), 'uploads', 'achievements');
    this.isMinio =
      (configService.get<string>('STORAGE_PROVIDER') ?? 'local').toLowerCase() === 'minio';
  }

  private async resolveFileStream(file: {
    storageKey: string;
    storageProvider?: string;
  }): Promise<Readable> {
    if (file.storageProvider === 'minio') {
      return this.minioStorageService.getFileStream(file.storageKey);
    }

    const fullPath = join(this.uploadDirectory, file.storageKey);
    if (existsSync(fullPath)) {
      return createReadStream(fullPath);
    }

    if (this.minioStorageService.isEnabled()) {
      try {
        return await this.minioStorageService.getFileStream(file.storageKey);
      } catch {
        // Fallback failed
      }
    }

    throw new NotFoundException('Tệp minh chứng không tồn tại trên hệ thống lưu trữ.');
  }

  async onModuleInit(): Promise<void> {
    await mkdir(this.uploadDirectory, { recursive: true });
    await this.achievementTypeModel.bulkWrite(
      DEFAULT_ACHIEVEMENT_TYPES.map(({ classificationAliases, ...type }) => ({
        updateOne: {
          filter: { code: type.code },
          update: {
            $addToSet: {
              classificationAliases: { $each: classificationAliases },
            },
            $setOnInsert: {
              ...type,
              _id: uuidv7(),
              currentSchemaVersion: 1,
              schemas: [{ version: 1, fields: type.attributesSchema }],
            },
          },
          upsert: true,
        },
      })),
    );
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

  async listTypes(user: AuthUser): Promise<AchievementTypeResponse[]> {
    const types = await this.achievementTypeModel
      .find({ isCriterionLocal: { $ne: true } })
      .sort({ name: 1 })
      .lean()
      .exec();
    return types.map((type) => this.mapType(type));
  }

  async listMine(user: AuthUser): Promise<StudentAchievementResponse[]> {
    this.assertStudent(user);
    const achievements = await this.studentAchievementModel
      .find({ studentId: user.id })
      .sort({ updatedAt: -1 })
      .lean()
      .exec();
    return this.hydrateAchievements(achievements);
  }

  async getMineById(user: AuthUser, id: string): Promise<StudentAchievementResponse> {
    this.assertStudent(user);
    return this.getOwnedResponse(user.id, id);
  }

  async storeAttachment(
    user: AuthUser,
    uploadedFile: UploadedFile,
  ): Promise<AchievementAttachmentResponse> {
    this.assertCanUploadAttachment(user);
    try {
      const mimeType = await this.detectMimeType(
        uploadedFile.path,
        basename(decodeFilename(uploadedFile.originalname)),
      );
      const checksum = await this.calculateChecksum(uploadedFile.path);
      let file = await this.fileModel
        .findOne({ checksum, uploadedByUserId: user.id })
        .select('+storageKey')
        .lean()
        .exec();
      let duplicate = Boolean(file && !file.deletedAt);

      if (file && !file.deletedAt) {
        if (
          this.isMinio &&
          this.minioStorageService.isEnabled() &&
          file.storageProvider !== 'minio' &&
          file.storageKey
        ) {
          await this.minioStorageService.uploadFile(file.storageKey, uploadedFile.path, mimeType);
          await this.fileModel.updateOne({ _id: file._id }, { $set: { storageProvider: 'minio' } });
        }
        await this.safeUnlink(uploadedFile.path);
      } else {
        const extension = this.extensionForMime(mimeType);
        const storageKey = `${uuidv7()}${extension}`;
        const destination = join(this.uploadDirectory, storageKey);

        let storageProvider: 'local' | 'minio' = 'local';
        if (this.isMinio && this.minioStorageService.isEnabled()) {
          await this.minioStorageService.uploadFile(storageKey, uploadedFile.path, mimeType);
          await this.safeUnlink(uploadedFile.path);
          storageProvider = 'minio';
        } else {
          await this.moveFile(uploadedFile.path, destination);
        }

        if (file && file.deletedAt) {
          await this.fileModel.updateOne(
            { _id: file._id },
            {
              $set: {
                deletedAt: null,
                originalName: basename(decodeFilename(uploadedFile.originalname)),
                storageProvider,
                storageKey,
                mimeType,
                sizeBytes: uploadedFile.size,
              },
            },
          );
          file = await this.fileModel.findById(file._id).select('+storageKey').lean().exec();
        } else {
          try {
            file = (
              await this.fileModel.create({
                _id: uuidv7(),
                checksum,
                mimeType,
                originalName: basename(decodeFilename(uploadedFile.originalname)),
                sizeBytes: uploadedFile.size,
                storageKey,
                storageProvider,
                uploadedByUserId: user.id,
              })
            ).toObject();
          } catch (error) {
            if (storageProvider === 'minio') {
              await this.minioStorageService.deleteFile(storageKey);
            } else {
              await this.safeUnlink(destination);
            }
            if ((error as { code?: number }).code !== 11000) {
              throw error;
            }
            file = await this.fileModel
              .findOne({ checksum, uploadedByUserId: user.id })
              .lean()
              .exec();
            if (!file) {
              throw error;
            }
            duplicate = true;
          }
        }
      }

      return {
        id: String(file!._id),
        mimeType: file!.mimeType,
        originalName: file!.originalName,
        sizeBytes: file!.sizeBytes,
        duplicate,
      };
    } catch (error) {
      await this.safeUnlink(uploadedFile.path);
      throw error;
    }
  }

  async getOwnedAttachmentDownload(
    user: AuthUser,
    attachmentId: string,
  ): Promise<EvidenceDownload> {
    this.assertStudent(user);
    const file = await this.fileModel
      .findOne({
        _id: attachmentId,
        deletedAt: null,
        uploadedByUserId: user.id,
      })
      .select('+storageKey')
      .lean()
      .exec();
    if (!file) {
      throw new NotFoundException({
        code: 'ATTACHMENT_NOT_FOUND',
        message: 'Không tìm thấy tệp minh chứng đã tải lên.',
      });
    }
    const stream = await this.resolveFileStream(file);
    return {
      stream,
      mimeType: file.mimeType,
      originalName: file.originalName,
    };
  }

  private normalizeCohort(cohort: string | null | undefined): string | null {
    if (!cohort) {
      return null;
    }
    const trimmed = cohort.trim().toUpperCase();
    const digits = trimmed.replace(/^K/i, '');
    return digits ? `K${digits}` : trimmed;
  }

  private async resolveStudentCohort(user: AuthUser): Promise<string | null> {
    try {
      const studentModel =
        this.studentModel ??
        (this.connection?.models?.[StudentEntity.name] as Model<StudentDocument> | undefined);
      if (studentModel) {
        const student = await studentModel
          .findOne({ accountId: user.id })
          .select({ cohort: 1 })
          .lean()
          .exec();
        if (student?.cohort) {
          const norm = this.normalizeCohort(student.cohort);
          if (norm) {
            return norm;
          }
        }
      }
    } catch {
      // Continue to fallback
    }

    const code = user.institutionalCode?.trim();
    if (code) {
      const matchK = /^K(\d+)$/i.exec(code);
      if (matchK) {
        return `K${matchK[1]}`;
      }
      const prefix = Number.parseInt(code.slice(0, 2), 10);
      if (!Number.isNaN(prefix) && code.length >= 2) {
        const entryYear = 2000 + prefix;
        const cohortNum = 18 + (entryYear - 2022);
        if (cohortNum > 0) {
          return `K${cohortNum}`;
        }
      }
    }

    return null;
  }

  async getAdmissionCycles(user: AuthUser): Promise<ActiveCycleResponse[]> {
    this.assertStudent(user);
    const userPrograms = user.programIds || [];
    const userMajors = user.majorCodes || [];
    const userFaculties = user.facultyCodes || [];
    const studentCohort = await this.resolveStudentCohort(user);

    // Điều kiện hiển thị đợt ADMISSION: đúng ngành + khóa. Khoa không phải
    // nhánh OR mở rộng quyền mà chỉ kiểm tra nhất quán sau khi khớp ngành.
    const conditions: any[] = [];
    if (userPrograms.length) {
      conditions.push({ _id: { $in: userPrograms } });
    }
    if (userMajors.length) {
      conditions.push({
        majorCode: { $in: userMajors },
        ...(studentCohort
          ? { entryCohortCode: { $regex: new RegExp(`^${studentCohort}$`, 'i') } }
          : {}),
      });
    }

    const programQuery: any = {};
    if (conditions.length > 0) {
      programQuery.$or = conditions;
    }

    const programs = await this.programModel
      .find(programQuery)
      .select({ _id: 1, name: 1, code: 1, facultyId: 1, facultyCode: 1, majorCode: 1 })
      .lean()
      .exec();
    // Lọc nhất quán khoa/ngành trong bộ nhớ: chỉ giữ chương trình thuộc
    // programIds trực tiếp, hoặc khớp ngành + khoa của user nhất quán với
    // khoa của chương trình.
    const eligiblePrograms = programs.filter(
      (program: any) =>
        userPrograms.includes(String(program._id)) ||
        (userMajors.includes(program.majorCode) &&
          (!userFaculties.length ||
            !program.facultyCode ||
            userFaculties.includes(program.facultyCode))),
    );

    const programIds = eligiblePrograms.map((program) => program._id);
    const now = new Date();
    const cycleQuery: any = {
      applicationEndAt: { $gte: now },
      applicationStartAt: { $lte: now },
      status: 'IN_PROGRESS',
    };
    if (conditions.length > 0) {
      cycleQuery.programId = { $in: programIds };
    }

    const cycles = await this.evaluationCycleModel
      .find(cycleQuery)
      .sort({ applicationEndAt: 1 })
      .exec();
    // Cycles where the student already has an application (roster or previously applied)
    const userApplicationCycleIds = await this.applicationModel
      .find({ studentId: user.id })
      .distinct('evaluationCycleId')
      .exec();
    const listedCycleIds = new Set(cycles.map((cycle) => cycle._id));
    const extraCycles = userApplicationCycleIds.length
      ? await this.evaluationCycleModel
          .find({
            _id: { $in: userApplicationCycleIds.filter((id) => !listedCycleIds.has(id as string)) },
            applicationEndAt: { $gte: now },
            applicationStartAt: { $lte: now },
            status: 'IN_PROGRESS',
          })
          .sort({ applicationEndAt: 1 })
          .exec()
      : [];
    const results = await Promise.allSettled(
      [...cycles, ...extraCycles].map((cycle) => this.getAdmissionCycle(user, cycle._id)),
    );
    return results
      .filter((r): r is PromiseFulfilledResult<ActiveCycleResponse> => r.status === 'fulfilled')
      .map((r) => r.value);
  }

  async getAdmissionCycle(user: AuthUser, cycleId: string): Promise<ActiveCycleResponse> {
    this.assertStudent(user);
    const cycle = await this.loadCycleForStudent(user, cycleId, { allowClosed: true });
    const profile = await this.getCycleCriteria(cycle);
    if (!profile) {
      throw new ConflictException('Bộ tiêu chí của đợt xét tuyển không còn tồn tại.');
    }

    const version = await this.ruleSetVersionModel
      .findById(cycle.scoringRuleSetVersionId)
      .lean()
      .exec();
    const ruleSet = version
      ? await this.ruleSetModel.findById(version.scoringRuleSetId).lean().exec()
      : null;

    return this.mapActiveCycle(cycle, profile, ruleSet, version);
  }

  async getMyApplications(user: AuthUser): Promise<StudentApplicationResponse[]> {
    this.assertStudent(user);
    const applications = await this.applicationModel
      .find({ studentId: user.id })
      .sort({ evaluationCycleId: 1, attemptNumber: -1 })
      .exec();
    return Promise.all(
      applications.map((application) => this.mapApplication(application, { user })),
    );
  }

  async getMyApplication(user: AuthUser, cycleId: string): Promise<StudentApplicationResponse> {
    this.assertStudent(user);
    const cycle = await this.loadCycleForStudent(user, cycleId, { allowSupplement: true });
    const application = await this.findCurrentApplication(cycle._id, user.id);
    if (!application) {
      const program = await this.programModel.findById(cycle.programId).lean().exec();
      const capability = await this.resolveStudentCapability(
        user,
        { _id: cycle._id, programId: cycle.programId, status: cycle.status, type: cycle.type },
        null,
        program
          ? {
              facultyCode: (program as any).facultyCode ?? null,
              majorCode: (program as any).majorCode,
            }
          : null,
      );
      return {
        id: null,
        cycleId: cycle._id,
        status: 'DRAFT',
        attemptNumber: 0,
        sourceApplicationId: null,
        canReapply: false,
        hasSubmittedSuccessfully: false,
        submittedAt: null,
        updatedAt: null,
        resubmitCount: 0,
        lastResubmittedAt: null,
        submissionRevision: 0,
        reviewRevision: 0,
        draftRevision: 0,
        canSubmit: false,
        canEdit: capability.canEdit,
        blockedReasonCode: capability.blockedReasonCode,
        selections: [],
        applicationForm: null,
        draft: null,
        paperReceivedAt: null,
        requiresCriteriaResubmission: false,
        submissionMethod: 'ONLINE',
      };
    }
    return this.mapApplication(application, { user });
  }

  /**
   * Opens one exact record for history, including a rejected attempt that is no
   * longer current. Ownership is checked against the application id as well as the
   * student id, so a guessed id cannot reach another student's profile.
   */
  async getMyApplicationById(
    user: AuthUser,
    applicationId: string,
  ): Promise<StudentApplicationResponse> {
    this.assertStudent(user);
    const application = await this.applicationModel
      .findOne({ _id: applicationId, studentId: user.id })
      .exec();
    if (!application) {
      throw new NotFoundException('Không tìm thấy hồ sơ xét tuyển.');
    }
    await this.loadCycleForStudent(user, application.evaluationCycleId, {
      allowClosed: true,
      allowSupplement: true,
    });
    return this.mapApplication(application, { user });
  }

  async saveApplicationDraft(
    user: AuthUser,
    cycleId: string,
    dto: SaveApplicationDraftDto,
  ): Promise<StudentApplicationResponse> {
    this.assertStudent(user);
    const student =
      typeof this.connection.collection === 'function'
        ? await this.connection.collection('students').findOne({ accountId: user.id })
        : null;
    if (student) {
      const hasPhone = Boolean((student.phone as string | undefined)?.trim());
      const hasDob = Boolean(student.dateOfBirth);
      const hasClass = Boolean((student.className as string | undefined)?.trim());
      if (!hasPhone || !hasDob || !hasClass) {
        throw new BadRequestException({
          code: 'STUDENT_PROFILE_INCOMPLETE',
          message:
            'Vui lòng cập nhật đầy đủ thông tin cá nhân (Số điện thoại, Ngày sinh, Lớp sinh hoạt) trước khi nộp hồ sơ xét tuyển.',
        });
      }
    }
    const cycle = await this.loadCycleForStudent(user, cycleId, {
      allowSupplement: true,
      checkUniqueActiveProgramApplication: true,
    });
    const { profile, selections } = await this.validateSelections(user.id, cycle, dto);
    void profile;
    const existing = await this.findCurrentApplication(cycle._id, user.id);
    if (existing && !this.isApplicationEditable(existing)) {
      throw new ConflictException('Hồ sơ đã nộp không thể chỉnh sửa.');
    }
    if (
      existing &&
      dto.expectedDraftRevision !== undefined &&
      (existing as any).draftRevision !== undefined &&
      (existing as any).draftRevision !== dto.expectedDraftRevision
    ) {
      throw new ConflictException({
        code: APPLICATION_SUBMISSION_CHANGED,
        message: 'Bản nháp vừa thay đổi ở nơi khác. Vui lòng tải lại trước khi lưu.',
      });
    }
    // A record already in review keeps its status while the student corrects it, so a
    // paused intake cannot downgrade it to a draft and lose the right to submit.
    const keepsProcessingStatus = RESUBMITTABLE_APPLICATION_STATUSES.includes(
      existing?.status as ApplicationStatus,
    );
    const draftStatus: ApplicationStatus = keepsProcessingStatus
      ? (existing!.status as ApplicationStatus)
      : 'DRAFT';
    if (!existing && isRosterCycleType(cycle.type)) {
      throw new ForbiddenException({
        code: 'CYCLE_NOT_IN_ROSTER',
        message: 'Bạn không thuộc danh sách xét duyệt của đợt này.',
      });
    }
    const submissionMethod = dto.submissionMethod ?? existing?.submissionMethod ?? 'ONLINE';
    if (submissionMethod === 'PAPER' && !cycle.allowPaperSubmission) {
      throw new BadRequestException({ code: 'PAPER_SUBMISSION_NOT_ALLOWED' });
    }
    const applicationId = existing?._id ?? uuidv7();
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.lockStudentSubmission(user.id, session);
        await this.lockCycleSubmission(
          cycle._id,
          {
            hasSubmittedSuccessfully: hasSubmittedSuccessfullyFor(existing),
            operation: 'SAVE_DRAFT',
          },
          session,
        );
        const currentCycle = await this.evaluationCycleModel
          .findById(cycle._id)
          .session(session)
          .exec();
        if (
          !currentCycle ||
          currentCycle.scoringRuleSetVersionId !== cycle.scoringRuleSetVersionId
        ) {
          throw new ConflictException({
            code: 'CYCLE_CRITERIA_VERSION_CONFLICT',
            message: 'Bộ tiêu chí của đợt đã thay đổi. Vui lòng tải lại hồ sơ.',
          });
        }
        if (!existing) {
          await this.applicationModel.create(
            [
              {
                _id: applicationId,
                studentId: user.id,
                evaluationCycleId: cycle._id,
                applicationForm: dto.applicationForm ? { ...dto.applicationForm } : null,
                draftApplicationForm: dto.applicationForm ? { ...dto.applicationForm } : null,
                draftSelections: selections.map((selection) => ({ ...selection })),
                studyPlan: dto.studyPlan ? { ...dto.studyPlan } : null,
                applicationPdfFileId: dto.applicationPdfFileId ?? null,
                currentStepId: dto.currentStepId ?? 'personal-info',
                lastSavedAt: new Date(),
                status: draftStatus,
                submissionMethod,
                attachedAchievements: [],
                attachedAchievementsMigratedAt: new Date(),
              },
            ],
            { session },
          );
        }
        // Lưu nháp tách khỏi bản nộp: chỉ ghi selection nháp + form nháp trên
        // application và tăng draftRevision. application_achievements giữ bản
        // đã nộp hiện hành nên lưu nháp không hủy quyết định và không thay
        // đổi dữ liệu giảng viên đang xem.
        const draftUpdate = await this.applicationModel.updateOne(
          { _id: applicationId, status: existing?.status ?? draftStatus },
          {
            $set: {
              applicationForm:
                existing && hasSubmittedSuccessfullyFor(existing)
                  ? existing.applicationForm
                  : (dto.applicationForm ?? existing?.applicationForm ?? null),
              draftApplicationForm:
                dto.applicationForm ?? (existing as any)?.draftApplicationForm ?? null,
              draftSelections: selections.map((selection) => ({ ...selection })),
              studyPlan: dto.studyPlan ?? existing?.studyPlan ?? null,
              applicationPdfFileId:
                dto.applicationPdfFileId ?? existing?.applicationPdfFileId ?? null,
              currentStepId: dto.currentStepId ?? existing?.currentStepId ?? 'personal-info',
              lastSavedAt: new Date(),
              status: draftStatus,
              submissionMethod,
              updatedAt: new Date(),
            },
            $inc: { draftRevision: 1 },
          },
          { session },
        );
        if (draftUpdate.matchedCount !== 1) {
          throw new ConflictException({ code: 'APPLICATION_STATUS_CONFLICT' });
        }
      });
    } finally {
      await session.endSession();
    }
    const saved = await this.applicationModel.findById(applicationId).lean().exec();
    return this.mapApplication(saved!, { user });
  }

  async submitApplication(
    user: AuthUser,
    cycleId: string,
    dto: SubmitApplicationDto | SubmitApplicationPayload = {},
  ): Promise<StudentApplicationResponse> {
    this.assertStudent(user);
    const cycle = await this.loadCycleForStudent(user, cycleId, {
      allowSupplement: true,
      checkUniqueActiveProgramApplication: true,
    });
    const profile = await this.getCycleCriteria(cycle);
    if (!profile) {
      throw new ConflictException('Bộ tiêu chí của đợt xét tuyển không còn tồn tại.');
    }

    const application = await this.findCurrentApplication(cycle._id, user.id);
    if (!application) {
      throw new BadRequestException('Vui lòng lưu hồ sơ nháp trước khi nộp.');
    }
    if (!canSubmitApplication(application)) {
      throw new ConflictException({
        code: 'APPLICATION_NOT_SUBMITTABLE',
        message: 'Hồ sơ này không còn ở trạng thái có thể nộp.',
      });
    }
    const alreadySubmitted = hasSubmittedSuccessfullyFor(application);
    if (cycle.intakePaused && !alreadySubmitted) {
      throw new ConflictException({ code: 'CYCLE_INTAKE_PAUSED' });
    }
    // Nội dung nộp: bản nháp đang sửa nếu có, ngược lại suy ra từ bản đã nộp
    // hiện hành (tương thích client cũ). Không tin danh sách ảnh hưởng do
    // client tính; server tự diff bằng fingerprint trong transaction.
    const draftSelections =
      ((application as any).draftSelections as Array<{
        achievementIds: string[];
        criterionCode: string;
      }> | null) ?? null;
    const submissionSelections = draftSelections ?? (await this.linkSelectionsOf(application));
    const rawForm = (
      draftSelections
        ? ((application as any).draftApplicationForm ?? application.applicationForm ?? {})
        : (application.applicationForm ?? {})
    ) as Record<string, unknown>;
    // Backward-compatible alias: canonical `cohort` (matches `students.cohort`),
    // legacy `cohortCode` kept. Resolve before validation so either is accepted.
    const resolvedCohort =
      (rawForm.cohort as string | undefined) ?? (rawForm.cohortCode as string | undefined);
    const formErrors = validateSync(
      plainToInstance(ApplicationFormDto, { ...rawForm, cohort: resolvedCohort }),
    );
    if (!resolvedCohort || formErrors.length) {
      throw new BadRequestException({
        code: 'APPLICATION_FORM_INCOMPLETE',
        message:
          'Vui lòng điền đầy đủ tất cả thông tin bắt buộc và xác nhận cam kết trong Đơn xin xét tuyển (PHỤ LỤC 1).',
      });
    }
    if (
      application.studyPlan &&
      Array.isArray((application.studyPlan as Record<string, unknown>).items)
    ) {
      const items = (application.studyPlan as { items: Array<Record<string, unknown>> }).items;
      for (const item of items) {
        if (item.startDate && item.endDate) {
          const start = new Date(String(item.startDate));
          const end = new Date(String(item.endDate));
          if (!isNaN(start.getTime()) && !isNaN(end.getTime()) && start > end) {
            throw new BadRequestException({
              code: 'STUDY_PLAN_INVALID_DATES',
              message: 'Kế hoạch học tập: "Từ ngày" phải nhỏ hơn hoặc bằng "Đến ngày".',
            });
          }
        }
      }
    }
    if (application.submissionMethod === 'PAPER' && !cycle.allowPaperSubmission) {
      throw new BadRequestException({ code: 'PAPER_SUBMISSION_NOT_ALLOWED' });
    }
    const normalizedSubmissionSelections = submissionSelections.map((selection) => ({
      achievementIds: [...new Set(selection.achievementIds)],
      criterionCode: selection.criterionCode.trim().toUpperCase(),
    }));
    const selectedCodes = new Set(
      normalizedSubmissionSelections.map((selection) => selection.criterionCode),
    );
    const missing = profile.filter((item) => item.isMandatory && !selectedCodes.has(item.code));
    if (missing.length) {
      throw new BadRequestException({
        code: 'MANDATORY_CRITERIA_MISSING',
        message: `Vui lòng bổ sung tiêu chí bắt buộc: ${missing.map((item) => item.name).join(', ')}.`,
        missingCriteria: missing.map((item) => ({ code: item.code, name: item.name })),
      });
    }

    let submittedRevision = (application as any).submissionRevision ?? 0;
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const lockedApplication = await this.applicationModel
          .findOne({
            _id: application._id,
            evaluationCycleId: cycle._id,
            studentId: user.id,
          })
          .session(session)
          .exec();
        if (!lockedApplication || !canSubmitApplication(lockedApplication)) {
          throw new ConflictException({
            code: 'APPLICATION_NOT_SUBMITTABLE',
            message: 'Hồ sơ này không còn ở trạng thái có thể nộp.',
          });
        }
        if (
          dto.expectedSubmissionRevision !== undefined &&
          ((lockedApplication as any).submissionRevision ?? 0) !== dto.expectedSubmissionRevision
        ) {
          throw new ConflictException({
            code: APPLICATION_SUBMISSION_CHANGED,
            message: 'Hồ sơ vừa có bản nộp mới. Vui lòng tải lại trước khi nộp.',
          });
        }
        const lockedAlreadySubmitted = hasSubmittedSuccessfullyFor(lockedApplication);
        // Tuần tự hóa với xếp lớp theo studentId: chia sẻ khóa studentId với
        // mọi đường xác nhận/xếp lớp trong transaction nên hai thao tác đồng
        // thời ở hai đợt khác nhau không thể cùng thắng.
        await this.lockStudentSubmission(user.id, session);
        await this.lockCycleSubmission(
          cycle._id,
          { hasSubmittedSuccessfully: lockedAlreadySubmitted, operation: 'SUBMIT' },
          session,
        );
        const currentCycle = await this.evaluationCycleModel
          .findById(cycle._id)
          .session(session)
          .exec();
        if (
          !currentCycle ||
          currentCycle.scoringRuleSetVersionId !== cycle.scoringRuleSetVersionId
        ) {
          throw new ConflictException({
            code: 'CYCLE_CRITERIA_VERSION_CONFLICT',
            message: 'Bộ tiêu chí của đợt đã thay đổi. Vui lòng tải lại hồ sơ.',
          });
        }
        const currentLinks = isApplicationAchievementsMigrated(lockedApplication)
          ? ((lockedApplication.attachedAchievements ?? []) as any[])
          : await this.applicationAchievementModel
              .find({ applicationId: lockedApplication._id })
              .session(session)
              .lean()
              .exec();

        // Nội dung nộp trong transaction: bản nháp đã khóa, hoặc bản đã nộp
        // hiện hành khi không còn nháp tách biệt (client cũ).
        const lockedRawSelections = (
          (lockedApplication as any).draftSelections as Array<{
            achievementIds: string[];
            criterionCode: string;
          }> | null
        )?.length
          ? ((lockedApplication as any).draftSelections as Array<{
              achievementIds: string[];
              criterionCode: string;
            }>)
          : null;
        const lockedSelections = (lockedRawSelections ?? []).map((selection) => ({
          achievementIds: [...new Set(selection.achievementIds)],
          criterionCode: selection.criterionCode.trim().toUpperCase(),
        }));
        const lockedSelectionSource =
          lockedSelections.length > 0
            ? lockedSelections
            : (() => {
                const grouped = new Map<string, string[]>();
                for (const link of currentLinks) {
                  const items = grouped.get(link.criterionCode) ?? [];
                  items.push(link.sourceAchievementId);
                  grouped.set(link.criterionCode, items);
                }
                return [...grouped].map(([criterionCode, achievementIds]) => ({
                  achievementIds,
                  criterionCode,
                }));
              })();
        const submissionLines = await this.buildSubmissionLines(
          user.id,
          profile,
          lockedSelectionSource,
          session,
        );

        const currentSelectedCodes = new Set(submissionLines.map((link) => link.criterionCode));
        const txMissing = profile.filter(
          (item) => item.isMandatory && !currentSelectedCodes.has(item.code),
        );
        if (txMissing.length) {
          throw new BadRequestException({
            code: 'MANDATORY_CRITERIA_MISSING',
            message: `Vui lòng bổ sung tiêu chí bắt buộc: ${txMissing.map((item) => item.name).join(', ')}.`,
            missingCriteria: txMissing.map((item) => ({ code: item.code, name: item.name })),
          });
        }

        const version =
          cycle.scoringRuleSetVersionId && typeof this.ruleSetVersionModel?.findById === 'function'
            ? await this.ruleSetVersionModel
                .findById(cycle.scoringRuleSetVersionId)
                .session(session)
                .lean()
                .exec()
            : null;
        const policy = version?.scoringPolicy ?? 'LEGACY';

        // Pre-fetch files for ONLINE submissions in batch to eliminate N+1 queries
        const linkAchievementFilesBySourceId = new Map<string, Array<{ fileId: string }>>();
        const validFileIdSet = new Set<string>();

        if (
          lockedApplication.submissionMethod === 'ONLINE' &&
          typeof this.achievementFileModel?.find === 'function'
        ) {
          const allSourceIds = [
            ...new Set(
              submissionLines
                .map((l: any) => l.sourceAchievementId)
                .filter((id: any): id is string => Boolean(id)),
            ),
          ];
          if (allSourceIds.length > 0) {
            const allLinkFiles = await this.achievementFileModel
              .find({ achievementId: { $in: allSourceIds }, deletedAt: null })
              .session(session)
              .lean()
              .exec();

            for (const lf of allLinkFiles || []) {
              const list = linkAchievementFilesBySourceId.get(lf.achievementId) || [];
              list.push(lf as any);
              linkAchievementFilesBySourceId.set(lf.achievementId, list);
            }

            const allFileIds = [...new Set((allLinkFiles || []).map((lf: any) => lf.fileId))];
            if (allFileIds.length > 0) {
              const validFiles = await this.fileModel
                .find({
                  _id: { $in: allFileIds },
                  deletedAt: null,
                  $or: [{ uploadedByUserId: user.id }, { uploadedBy: user.id }],
                })
                .session(session)
                .lean()
                .exec();

              for (const vf of validFiles || []) {
                validFileIdSet.add(vf._id);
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
          if (lockedApplication.submissionMethod === 'ONLINE') {
            let linkFiles = linkAchievementFilesBySourceId.get(link.sourceAchievementId);
            if (!linkFiles) {
              linkFiles = await this.achievementFileModel
                .find({ achievementId: link.sourceAchievementId, deletedAt: null })
                .session(session)
                .lean()
                .exec();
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
                  $or: [{ uploadedByUserId: user.id }, { uploadedBy: user.id }],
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
            }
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
        // Nộp lại có chọn lọc theo từng thành tích.
        // - Dòng không đổi giữ ID, kết quả và nhận xét.
        // - Dòng mới là PENDING; dòng bị thay đổi nội dung/minh chứng hoặc được
        //   chủ động chọn duyệt lại là PENDING với nhãn Nộp lại.
        // - Kết quả cũ mất hiệu lực trong bản mới nhưng còn lịch sử
        //   (application_submissions); dòng bị bỏ khỏi hồ sơ không tính điểm
        //   bản mới. Hủy hiệu lực chỉ xảy ra khi transaction này commit.
        //
        // Hệ thống chấm ngay khi nộp để danh sách của GV (cột HỆ THỐNG CHẤM)
        // hiển thị đúng mà không cần mở chi tiết từng hồ sơ.
        const submitAutoTotal = profile.reduce((sum, criterion) => {
          const matches = submissionLines.filter((link) => link.criterionCode === criterion.code);
          return (
            sum + (Number(scoreCriterion(criterion as any, matches as any, policy).score) || 0)
          );
        }, 0);
        const currentRevision = (lockedApplication as any).submissionRevision ?? 0;
        const nextRevision = currentRevision + 1;
        const lineKey = (criterionCode: string, sourceAchievementId: string) =>
          `${criterionCode}::${sourceAchievementId}`;
        const previousByKey = new Map(
          currentLinks.map((link) => [lineKey(link.criterionCode, link.sourceAchievementId), link]),
        );
        const fingerprintOfPrevious = (link: Record<string, any>): string | null => {
          if (typeof link.contentFingerprint === 'string' && link.contentFingerprint) {
            return link.contentFingerprint;
          }
          // Dữ liệu trước revision chưa có fingerprint: dựng lại từ snapshot
          // đã lưu để không reset nhầm dòng không đổi.
          const snapshot = (link.achievementSnapshot ?? {}) as Record<string, any>;
          if (!snapshot || typeof snapshot !== 'object') {
            return null;
          }
          try {
            return fingerprintAchievementLine({
              attributes: (snapshot.attributes ?? {}) as Record<string, unknown>,
              criterionCode: link.criterionCode,
              files: snapshot.files,
              level: snapshot.level,
              numericValue: snapshot.numericValue,
              textValue: snapshot.textValue,
            });
          } catch {
            return null;
          }
        };
        const newKeys = new Set(
          submissionLines.map((line) => lineKey(line.criterionCode, line.sourceAchievementId)),
        );
        const removedLinks = currentLinks.filter(
          (link) => !newKeys.has(lineKey(link.criterionCode, link.sourceAchievementId)),
        );
        const changedKeys = new Set<string>();
        for (const line of submissionLines) {
          const key = lineKey(line.criterionCode, line.sourceAchievementId);
          const previous = previousByKey.get(key);
          if (!previous) {
            changedKeys.add(key);
            continue;
          }
          const previousFingerprint = fingerprintOfPrevious(previous);
          if (!previousFingerprint || previousFingerprint !== line.contentFingerprint) {
            changedKeys.add(key);
          }
        }
        // ID chủ động yêu cầu duyệt lại phải thuộc hồ sơ; server không tin
        // danh sách ảnh hưởng do client tính.
        const explicitKeys = new Set<string>();
        for (const rawId of dto.resubmitAchievementIds ?? []) {
          const target =
            currentLinks.find((link) => String(link._id) === rawId) ??
            currentLinks.find((link) => link.sourceAchievementId === rawId);
          if (!target) {
            const inNewSubmission = submissionLines.some(
              (line) => line.sourceAchievementId === rawId,
            );
            if (!inNewSubmission) {
              throw new BadRequestException({
                code: 'RESUBMIT_ACHIEVEMENT_NOT_FOUND',
                message: 'Thành tích yêu cầu duyệt lại không thuộc hồ sơ này.',
              });
            }
            continue;
          }
          const key = lineKey(target.criterionCode, target.sourceAchievementId);
          if (newKeys.has(key)) {
            explicitKeys.add(key);
          }
        }
        const affectedKeys = new Set([...changedKeys, ...explicitKeys]);
        const approvedChanged = [
          ...affectedKeys,
          ...removedLinks.map((link) => lineKey(link.criterionCode, link.sourceAchievementId)),
        ].some((key) => previousByKey.get(key)?.reviewStatus === 'APPROVED');
        if (approvedChanged) {
          throw new ConflictException({
            code: 'APPROVED_ACHIEVEMENT_IMMUTABLE',
            message: 'Thành tích đã duyệt đạt không thể chỉnh sửa hoặc nộp lại.',
          });
        }
        const affectedDetails = [
          ...[...affectedKeys].map((key) => {
            const previous = previousByKey.get(key);
            const [criterionCode] = key.split('::');
            return {
              criterionCode,
              lineId: previous ? String(previous._id) : null,
              previousReviewStatus: previous ? previous.reviewStatus : null,
              sourceAchievementId: previous ? previous.sourceAchievementId : null,
            };
          }),
          ...removedLinks.map((link) => ({
            criterionCode: link.criterionCode,
            lineId: String(link._id),
            previousReviewStatus: link.reviewStatus,
            sourceAchievementId: link.sourceAchievementId,
          })),
        ];
        const invalidatedDetails = affectedDetails.filter(
          (item) => item.previousReviewStatus && item.previousReviewStatus !== 'PENDING',
        );
        const invalidatesApplicationDecision =
          lockedAlreadySubmitted &&
          ['APPROVED', 'NEEDS_SUPPLEMENT', 'REJECTED'].includes(lockedApplication.status);
        if (
          lockedAlreadySubmitted &&
          (invalidatedDetails.length > 0 || invalidatesApplicationDecision) &&
          !dto.acknowledgeInvalidation
        ) {
          throw new ConflictException({
            affectedAchievements: invalidatedDetails,
            code: RESUBMISSION_CONFIRMATION_REQUIRED,
            message:
              'Kết quả duyệt trước của các thành tích này sẽ không còn hiệu lực sau khi nộp lại. Vui lòng xác nhận để tiếp tục.',
          });
        }
        // Nộp lại không đổi dữ liệu và không chọn duyệt lại: không reset hồ
        // sơ, không tăng revision/count, không gửi thông báo.
        if (lockedAlreadySubmitted && affectedKeys.size === 0 && removedLinks.length === 0) {
          throw new ConflictException({
            code: APPLICATION_NO_CHANGES,
            message: 'Hồ sơ không có thay đổi so với bản đã nộp. Không cần nộp lại.',
          });
        }
        // Lưu revision snapshot bất biến trước khi thay thế (form, selections,
        // minh chứng và quyết định). Nộp lần đầu chưa có bản đã nộp nên bỏ qua.
        if (lockedAlreadySubmitted) {
          try {
            await this.applicationSubmissionModel.create(
              [
                {
                  _id: uuidv7(),
                  applicationId: lockedApplication._id,
                  submissionRevision: currentRevision,
                  isBaseline: false,
                  applicationForm: lockedApplication.applicationForm ?? null,
                  selections: (() => {
                    const grouped = new Map<string, string[]>();
                    for (const link of currentLinks) {
                      const items = grouped.get(link.criterionCode) ?? [];
                      items.push(link.sourceAchievementId);
                      grouped.set(link.criterionCode, items);
                    }
                    return [...grouped].map(([criterionCode, achievementIds]) => ({
                      achievementIds,
                      criterionCode,
                    }));
                  })(),
                  achievements: currentLinks.map((link) => ({
                    lineId: String(link._id),
                    sourceAchievementId: link.sourceAchievementId,
                    criterionCode: link.criterionCode,
                    achievementSnapshot: link.achievementSnapshot ?? {},
                    contentFingerprint: fingerprintOfPrevious(link as Record<string, any>) ?? null,
                    reviewStatus: link.reviewStatus,
                    reviewerComment: link.reviewerComment ?? null,
                  })),
                  applicationStatus: lockedApplication.status,
                  decisionReason: (lockedApplication as any).decisionReason ?? null,
                  submittedAt: lockedApplication.submittedAt ?? null,
                  submittedByUserId: user.id,
                },
              ],
              { session },
            );
          } catch (error) {
            // Hai request nộp đồng thời: bên thua báo bản mới để tải lại thay
            // vì tạo revision/thông báo trùng.
            if (this.isDuplicateKeyError(error)) {
              throw new ConflictException({
                code: APPLICATION_SUBMISSION_CHANGED,
                message: 'Hồ sơ vừa có bản nộp mới. Vui lòng tải lại trước khi nộp.',
              });
            }
            throw error;
          }
        }
        const submittedForm = (
          lockedRawSelections !== null
            ? ((lockedApplication as any).draftApplicationForm ??
              lockedApplication.applicationForm ??
              {})
            : (lockedApplication.applicationForm ?? {})
        ) as Record<string, unknown>;
        // Thay bản đã nộp hiện hành bằng nội dung vừa nộp; giữ ID dòng cho
        // thành tích không đổi.
        await this.applicationAchievementModel.deleteMany(
          { applicationId: lockedApplication._id },
          { session },
        );
        const nextRows = submissionLines.map((line) => {
          const key = lineKey(line.criterionCode, line.sourceAchievementId);
          const previous = previousByKey.get(key);
          const resetForReview = !previous || changedKeys.has(key) || explicitKeys.has(key);
          if (!previous) {
            return {
              _id: uuidv7(),
              applicationId: lockedApplication._id,
              sourceAchievementId: line.sourceAchievementId,
              criterionCode: line.criterionCode,
              achievementSnapshot: line.achievementSnapshot,
              contentFingerprint: line.contentFingerprint,
              reviewStatus: 'PENDING',
              reviewerComment: null,
              isResubmitted: lockedAlreadySubmitted,
              lastChangedSubmissionRevision: lockedAlreadySubmitted ? nextRevision : null,
              reviewedSubmissionRevision: null,
            };
          }
          if (resetForReview) {
            return {
              _id: previous._id,
              applicationId: lockedApplication._id,
              sourceAchievementId: line.sourceAchievementId,
              criterionCode: line.criterionCode,
              achievementSnapshot: line.achievementSnapshot,
              contentFingerprint: line.contentFingerprint,
              reviewStatus: 'PENDING',
              reviewerComment: null,
              isResubmitted: lockedAlreadySubmitted
                ? true
                : (previous as any).isResubmitted === true,
              lastChangedSubmissionRevision: lockedAlreadySubmitted
                ? nextRevision
                : ((previous as any).lastChangedSubmissionRevision ?? null),
              reviewedSubmissionRevision: null,
            };
          }
          return {
            _id: previous._id,
            applicationId: lockedApplication._id,
            sourceAchievementId: line.sourceAchievementId,
            criterionCode: line.criterionCode,
            achievementSnapshot: line.achievementSnapshot,
            contentFingerprint: line.contentFingerprint,
            reviewStatus: previous.reviewStatus,
            reviewerComment: previous.reviewerComment ?? null,
            isResubmitted: (previous as any).isResubmitted === true,
            lastChangedSubmissionRevision: (previous as any).lastChangedSubmissionRevision ?? null,
            reviewedSubmissionRevision:
              previous.reviewStatus !== 'PENDING'
                ? ((previous as any).reviewedSubmissionRevision ?? currentRevision)
                : ((previous as any).reviewedSubmissionRevision ?? null),
          };
        });
        if (nextRows.length) {
          await this.applicationAchievementModel.insertMany(nextRows, { session });
        }
        // Dual-write biểu diễn nhúng (dev): đồng bộ attachedAchievements để
        // các đường đọc migrated thấy đúng bản vừa nộp; backfill luôn cho hồ
        // sơ chưa migrate để hai biểu diễn hội tụ (nội dung đồng nhất).
        {
          const attachedRows = nextRows.map((row) => {
            const { applicationId: _applicationId, ...rest } = row as Record<string, unknown>;
            const key = lineKey(
              String((rest as any).criterionCode),
              String((rest as any).sourceAchievementId),
            );
            const previous = previousByKey.get(key) as { createdAt?: unknown } | undefined;
            return {
              ...rest,
              createdAt: previous?.createdAt instanceof Date ? previous.createdAt : new Date(),
            };
          });
          await this.applicationModel.updateOne(
            { _id: lockedApplication._id },
            {
              $set: {
                attachedAchievements: attachedRows,
                attachedAchievementsMigratedAt:
                  (lockedApplication as any).attachedAchievementsMigratedAt ?? new Date(),
              },
            },
            { session },
          );
        }
        // Nộp lần đầu và nộp lại đều chuyển về PENDING. submittedAt chỉ được
        // ghi ở đây, trong transaction, nên commit thất bại không để lại bằng
        // chứng nộp thành công. Trở về PENDING thì không giữ rank/result/điểm
        // cuối và quyết định/nhận xét chung cũ như kết quả còn hiệu lực.
        //
        // Re-check phân lớp ngay trước commit: nếu xếp lớp thắng trước (đợt
        // khác, đường không chia sẻ khóa) thì nộp bị từ chối; hồ sơ lịch sử
        // vẫn hợp lệ. Không tự hủy hồ sơ đã nộp ở đợt khác.
        if (isAdmissionCycleType(cycle.type)) {
          const currentAssignment = await this.findCurrentClassAssignment(user.id, session);
          if (currentAssignment) {
            throw new ForbiddenException({
              code: 'ADMISSION_BLOCKED_BY_CLASS_ASSIGNMENT',
              message:
                'Bạn đang có lớp KSTN nên không thể nộp hồ sơ xét tuyển đầu vào. Hồ sơ lịch sử vẫn xem được.',
            });
          }
        }
        const nextStatus: ApplicationStatus = 'PENDING';
        const result = await this.applicationModel.findOneAndUpdate(
          {
            _id: lockedApplication._id,
            ...submissionPermissionFilter(),
            status: lockedApplication.status,
            submissionRevision: currentRevision,
          },
          {
            $set: {
              paperReceivedAt:
                lockedApplication.submissionMethod === 'PAPER'
                  ? null
                  : lockedApplication.paperReceivedAt,
              scoringRuleSetVersionId: cycle.scoringRuleSetVersionId,
              requiresCriteriaResubmission: false,
              status: nextStatus,
              currentStepId: null,
              applicationForm: submittedForm,
              draftSelections: null,
              draftApplicationForm: null,
              studentProfileSnapshot: submittedForm,
              submittedAt: new Date(),
              totalScore: toDecimal128(Math.round(submitAutoTotal * 100) / 100),
              scoreBreakdown: [],
              rank: null,
              decisionReason: null,
              // Hồ sơ từng nộp thành công rồi nộp lại (sửa + nộp lại, nộp lại
              // bổ sung) thì đánh dấu để giảng viên thấy nhãn "Nộp lại".
              // Nộp lần đầu giữ nguyên resubmitCount 0 / lastResubmittedAt null.
              ...(lockedAlreadySubmitted ? { lastResubmittedAt: new Date() } : {}),
            },
            $inc: {
              resubmitCount: lockedAlreadySubmitted ? 1 : 0,
              submissionRevision: 1,
            },
          },
          { returnDocument: 'after', session },
        );
        if (!result) {
          throw new ConflictException({
            code: APPLICATION_SUBMISSION_CHANGED,
            message: 'Hồ sơ vừa thay đổi. Vui lòng tải lại trước khi nộp.',
          });
        }
        submittedRevision = nextRevision;
      });
    } finally {
      await session.endSession();
    }
    const submitted = await this.applicationModel.findById(application._id).lean().exec();
    if (submitted?.status === 'PENDING') {
      if (alreadySubmitted) {
        this.notificationsService
          .notifyApplicationResubmitted(application._id, submittedRevision)
          .catch((error) => {
            this.logger.error(
              `Failed to send application-resubmitted notification for application ${application._id}`,
              error instanceof Error ? error.stack : String(error),
            );
          });
      } else {
        this.notificationsService.notifyApplicationSubmitted(application._id).catch((error) => {
          this.logger.error(
            `Failed to send application-submitted notification for application ${application._id}`,
            error instanceof Error ? error.stack : String(error),
          );
        });
      }
    }
    return this.mapApplication(submitted!, { user });
  }

  async withdrawApplication(user: AuthUser, cycleId: string): Promise<null> {
    this.assertStudent(user);
    const cycle = await this.loadCycleForStudent(user, cycleId);
    if (isRosterCycleType(cycle.type)) {
      throw new ConflictException({
        code: 'ROSTER_APPLICATION_NOT_WITHDRAWABLE',
        message: 'Hồ sơ thuộc danh sách xét duyệt bắt buộc, không thể rút.',
      });
    }
    const application = await this.findCurrentApplication(cycleId, user.id);
    if (!application || application.status !== 'DRAFT') {
      throw new ConflictException('Chỉ có thể rút hồ sơ nháp.');
    }
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const deleted = await this.applicationModel.deleteOne(
          { _id: application._id, status: 'DRAFT', studentId: user.id },
          { session },
        );
        if (deleted.deletedCount !== 1) {
          throw new ConflictException({ code: 'APPLICATION_STATUS_CONFLICT' });
        }
        // Only the current draft and its own links go away; a rejected earlier
        // attempt stays readable and becomes current again.
        await this.applicationAchievementModel.deleteMany(
          { applicationId: application._id },
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    return null;
  }

  /**
   * "Xét tuyển lại" never reopens a rejected record. It copies the editable data
   * into a new draft with the next attempt number, so the rejected record keeps
   * its result, review notes, evidence, scores and submission time. One
   * re-application per cycle is allowed.
   */
  async reapplyApplication(user: AuthUser, cycleId: string): Promise<StudentApplicationResponse> {
    this.assertStudent(user);
    const cycle = await this.loadCycleForStudent(user, cycleId, {
      allowSupplement: true,
      checkUniqueActiveProgramApplication: true,
    });
    if (isRosterCycleType(cycle.type)) {
      throw new ConflictException({
        code: 'ROSTER_APPLICATION_NOT_REAPPLIABLE',
        message: 'Hồ sơ thuộc danh sách xét duyệt bắt buộc, không thể đăng ký lại.',
      });
    }
    const source = await this.findCurrentApplication(cycle._id, user.id);
    if (!source || source.status !== 'REJECTED') {
      throw new BadRequestException('Chỉ có thể đăng ký xét tuyển lại cho hồ sơ không đạt.');
    }
    const sourceAttemptNumber = source.attemptNumber ?? 1;
    if (!canStartAnotherAttempt(sourceAttemptNumber)) {
      throw new ConflictException({
        code: 'APPLICATION_REAPPLY_LIMIT_REACHED',
        message: `Trong đợt xét tuyển này, bạn chỉ được xét tuyển lại ${
          MAX_APPLICATION_ATTEMPTS_PER_CYCLE - 1
        } lần. Hồ sơ hiện tại không thể đăng ký xét tuyển lại thêm.`,
      });
    }
    const nextAttemptNumber = sourceAttemptNumber + 1;
    const criteria = await this.getCycleCriteria(cycle);
    const session = await this.connection.startSession();
    const applicationId = uuidv7();
    try {
      await session.withTransaction(async () => {
        await this.lockStudentSubmission(user.id, session);
        await this.lockCycleSubmission(
          cycle._id,
          { hasSubmittedSuccessfully: true, operation: 'REAPPLY' },
          session,
        );
        const lockedSource = await this.applicationModel
          .findOne({ _id: source._id, status: 'REJECTED' })
          .session(session)
          .exec();
        if (!lockedSource || (lockedSource.attemptNumber ?? 1) !== sourceAttemptNumber) {
          throw new ConflictException({
            code: 'APPLICATION_REAPPLY_CONFLICT',
            message: 'Hồ sơ vừa thay đổi. Vui lòng tải lại trước khi xét tuyển lại.',
          });
        }
        const alreadyCloned = await this.applicationModel
          .countDocuments({
            evaluationCycleId: cycle._id,
            studentId: user.id,
            attemptNumber: { $gt: sourceAttemptNumber },
          })
          .session(session)
          .exec();
        if (alreadyCloned > 0) {
          throw new ConflictException({
            code: 'APPLICATION_REAPPLY_CONFLICT',
            message: 'Bạn đã tạo hồ sơ xét tuyển lại cho đợt này.',
          });
        }

        const currentCodes = new Set(criteria.map((criterion) => criterion.code));
        const sourceLinks = isApplicationAchievementsMigrated(source)
          ? ((source.attachedAchievements ?? []) as any[])
          : await this.applicationAchievementModel
              .find({ applicationId: source._id })
              .session(session)
              .lean()
              .exec();
        const clonedLinks = sourceLinks
          .filter((link: any) => currentCodes.has(link.criterionCode))
          .map(({ _id, applicationId: _previousId, ...link }: any) => ({
            ...link,
            _id: uuidv7(),
            applicationId,
            reviewStatus: 'PENDING' as const,
            reviewerComment: null,
            isResubmitted: false,
            lastChangedSubmissionRevision: null,
            reviewedSubmissionRevision: null,
          }));

        await this.applicationModel.create(
          [
            {
              _id: applicationId,
              applicationForm: source.applicationForm ?? null,
              applicationPdfFileId: null,
              // Scores, decision, comments and the submitted-at mark of the
              // rejected record are deliberately not carried over.
              attemptNumber: nextAttemptNumber,
              enrollmentId: source.enrollmentId ?? null,
              evaluationCycleId: cycle._id,
              paperFormFileId: null,
              paperReceivedAt: null,
              recordedByUserId: null,
              requiresCriteriaResubmission: false,
              scoringRuleSetVersionId: cycle.scoringRuleSetVersionId,
              sourceApplicationId: source._id,
              status: 'DRAFT',
              studentId: user.id,
              studentProfileSnapshot: {},
              studyPlan: source.studyPlan ?? null,
              submissionMethod: source.submissionMethod ?? 'ONLINE',
              submittedAt: null,
              attachedAchievements: clonedLinks.map(({ applicationId: _appId, ...item }: any) => ({
                ...item,
                createdAt: new Date(),
              })),
              attachedAchievementsMigratedAt: new Date(),
            },
          ],
          { session },
        );

        if (clonedLinks.length) {
          await this.applicationAchievementModel.insertMany(clonedLinks, { session });
        }
      });
    } catch (error) {
      // Two concurrent re-applications race on the unique attempt index; the loser
      // reports a conflict so the frontend can refresh the current attempt.
      if (this.isDuplicateKeyError(error)) {
        throw new ConflictException({
          code: 'APPLICATION_REAPPLY_CONFLICT',
          message: 'Bạn đã tạo hồ sơ xét tuyển lại cho đợt này.',
        });
      }
      throw error;
    } finally {
      await session.endSession();
    }
    const created = await this.applicationModel.findById(applicationId).lean().exec();
    return this.mapApplication(created!, { user });
  }

  private isDuplicateKeyError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: unknown }).code === 11000
    );
  }

  async create(user: AuthUser, dto: CreateAchievementDto): Promise<StudentAchievementResponse> {
    this.assertStudent(user);
    const type = await this.requireType(dto.achievementTypeId);
    const schemaVersion = type.currentSchemaVersion ?? 1;
    this.attributesValidator.validate(
      this.attributesValidator.schemaFor(type, schemaVersion),
      dto.attributes ?? {},
    );

    const achievementId = uuidv7();
    const attrs = dto.attributes ?? {};
    const resolvedTitle =
      dto.title?.trim() ||
      (attrs.publicationName as string)?.trim() ||
      (attrs.title as string)?.trim() ||
      (attrs.certificateCode ? `${type.name} - ${attrs.certificateCode}` : '') ||
      type.name;
    const resolvedIssuer =
      dto.issuer?.trim() ||
      (attrs.issuer as string)?.trim() ||
      (attrs.organization as string)?.trim() ||
      (attrs.competitionScope as string)?.trim() ||
      (attrs.publicationScope as string)?.trim() ||
      type.name ||
      'Chưa cập nhật';
    const resolvedIssuedDate = dto.issuedDate
      ? new Date(dto.issuedDate)
      : attrs.issuedDate
        ? new Date(attrs.issuedDate as string)
        : attrs.expiryDate
          ? new Date(attrs.expiryDate as string)
          : new Date();
    const resolvedNumeric =
      dto.numericValue ??
      (typeof attrs.score === 'number'
        ? attrs.score
        : typeof attrs.numericValue === 'number'
          ? attrs.numericValue
          : typeof attrs.SCORE_AVG_4 === 'number'
            ? attrs.SCORE_AVG_4
            : typeof attrs.gpa === 'number'
              ? attrs.gpa
              : typeof attrs.gradePointAverage === 'number'
                ? attrs.gradePointAverage
                : typeof attrs.conductScore === 'number'
                  ? attrs.conductScore
                  : typeof attrs.semesterAverage === 'number'
                    ? attrs.semesterAverage
                    : null);
    const resolvedText =
      dto.textValue?.trim() ||
      (attrs.textValue as string)?.trim() ||
      (attrs.academicClassification as string)?.trim() ||
      (attrs.conductClassification as string)?.trim() ||
      (attrs.awardRank as string)?.trim() ||
      null;
    const resolvedLevel =
      dto.level?.trim() ||
      (attrs.level as string)?.trim() ||
      (attrs.certificateLevel as string)?.trim() ||
      (attrs.competitionScope as string)?.trim() ||
      (attrs.publicationScope as string)?.trim() ||
      (attrs.awardRank as string)?.trim() ||
      null;

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.studentAchievementModel.create(
          [
            {
              _id: achievementId,
              studentId: user.id,
              achievementTypeId: type._id,
              title: resolvedTitle,
              issuer: resolvedIssuer,
              issuedDate: resolvedIssuedDate,
              numericValue: resolvedNumeric,
              textValue: resolvedText,
              level: resolvedLevel,
              attributes: attrs,
              attributesSchemaVersion: schemaVersion,
              status: 'DRAFT',
            },
          ],
          { session },
        );
        await this.achievementHistoryModel.create(
          [
            {
              achievementId,
              actorId: user.id,
              action: 'CREATE',
              previousStatus: null,
              newStatus: 'DRAFT',
              reason: null,
            },
          ],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    return this.getOwnedResponse(user.id, achievementId);
  }

  async createSubmitted(
    user: AuthUser,
    dto: CreateAchievementDto,
    options: {
      attachmentId: string;
      sourceFlow?: AchievementSourceFlow;
      aiJobId?: string | null;
    },
  ): Promise<StudentAchievementResponse> {
    this.assertStudent(user);

    const [type, attachment] = await Promise.all([
      this.requireType(dto.achievementTypeId),
      this.fileModel
        .findOne({
          _id: options.attachmentId,
          deletedAt: null,
          uploadedByUserId: user.id,
        })
        .lean()
        .exec(),
    ]);
    if (!attachment) {
      throw new NotFoundException({
        code: 'ATTACHMENT_NOT_FOUND',
        message: 'Không tìm thấy tệp minh chứng đã tải lên.',
      });
    }
    const schemaVersion = type.currentSchemaVersion ?? 1;
    this.attributesValidator.validate(
      this.attributesValidator.schemaFor(type, schemaVersion),
      dto.attributes ?? {},
    );

    const achievementId = uuidv7();
    const submittedAt = new Date();
    const attrs = dto.attributes ?? {};
    const resolvedTitle =
      dto.title?.trim() ||
      (attrs.publicationName as string)?.trim() ||
      (attrs.title as string)?.trim() ||
      (attrs.certificateCode ? `${type.name} - ${attrs.certificateCode}` : '') ||
      type.name;
    const resolvedIssuer =
      dto.issuer?.trim() ||
      (attrs.issuer as string)?.trim() ||
      (attrs.organization as string)?.trim() ||
      (attrs.competitionScope as string)?.trim() ||
      (attrs.publicationScope as string)?.trim() ||
      type.name ||
      'Chưa cập nhật';
    const resolvedIssuedDate = dto.issuedDate
      ? new Date(dto.issuedDate)
      : attrs.issuedDate
        ? new Date(attrs.issuedDate as string)
        : attrs.expiryDate
          ? new Date(attrs.expiryDate as string)
          : new Date();
    const resolvedNumeric =
      dto.numericValue ??
      (typeof attrs.score === 'number'
        ? attrs.score
        : typeof attrs.numericValue === 'number'
          ? attrs.numericValue
          : typeof attrs.SCORE_AVG_4 === 'number'
            ? attrs.SCORE_AVG_4
            : typeof attrs.gpa === 'number'
              ? attrs.gpa
              : typeof attrs.gradePointAverage === 'number'
                ? attrs.gradePointAverage
                : typeof attrs.conductScore === 'number'
                  ? attrs.conductScore
                  : typeof attrs.semesterAverage === 'number'
                    ? attrs.semesterAverage
                    : null);
    const resolvedText =
      dto.textValue?.trim() ||
      (attrs.textValue as string)?.trim() ||
      (attrs.academicClassification as string)?.trim() ||
      (attrs.conductClassification as string)?.trim() ||
      (attrs.awardRank as string)?.trim() ||
      null;
    const resolvedLevel =
      dto.level?.trim() ||
      (attrs.level as string)?.trim() ||
      (attrs.certificateLevel as string)?.trim() ||
      (attrs.competitionScope as string)?.trim() ||
      (attrs.publicationScope as string)?.trim() ||
      (attrs.awardRank as string)?.trim() ||
      null;

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.studentAchievementModel.create(
          [
            {
              _id: achievementId,
              achievementTypeId: type._id,
              attributes: attrs,
              attributesSchemaVersion: schemaVersion,
              issuedDate: resolvedIssuedDate,
              achievementYear: dto.achievementYear ?? 1,
              issuer: resolvedIssuer,
              level: resolvedLevel,
              numericValue: resolvedNumeric,
              sourceFlow: 'MANUAL',
              status: 'PENDING',
              studentId: user.id,
              submittedAt,
              textValue: resolvedText,
              title: resolvedTitle,
            },
          ],
          { session },
        );
        await this.achievementFileModel.create(
          [
            {
              _id: uuidv7(),
              achievementId,
              documentType: 'Minh chứng thành tích',
              fileId: attachment._id,
              slot: 0,
              verificationStatus: 'PENDING',
            },
          ],
          { session },
        );
        await this.achievementHistoryModel.create(
          [
            {
              achievementId,
              actorId: user.id,
              action: 'CREATE',
              newStatus: 'PENDING',
              previousStatus: null,
              reason: 'Sinh viên khai báo và nộp trực tiếp.',
            },
          ],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    return this.getOwnedResponse(user.id, achievementId);
  }

  async update(
    user: AuthUser,
    id: string,
    dto: UpdateAchievementDto,
  ): Promise<StudentAchievementResponse> {
    this.assertStudent(user);
    const current = await this.editPolicy.assertAchievementEditable(id, user.id);
    const type = await this.requireType(dto.achievementTypeId ?? current.achievementTypeId);
    const attributes = dto.attributes ?? current.attributes;
    this.attributesValidator.validate(
      this.attributesValidator.schemaFor(type, current.attributesSchemaVersion ?? 1),
      attributes,
    );

    const update: Record<string, unknown> = {
      achievementTypeId: type._id,
      attributes,
    };
    if (dto.title !== undefined) {
      update.title = dto.title.trim();
    }
    if (dto.issuer !== undefined) {
      update.issuer = dto.issuer.trim();
    }
    if (dto.issuedDate !== undefined) {
      update.issuedDate = new Date(dto.issuedDate);
    }
    if (dto.numericValue !== undefined) {
      update.numericValue = dto.numericValue;
    }
    if (dto.textValue !== undefined) {
      update.textValue = dto.textValue.trim() || null;
    }
    if (dto.level !== undefined) {
      update.level = dto.level.trim() || null;
    }
    if (dto.achievementYear !== undefined) {
      update.achievementYear = dto.achievementYear;
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.assertAchievementLinkedApplicationsWritable(id, session);
        await this.studentAchievementModel.updateOne({ _id: id }, { $set: update }, { session });
        await this.achievementHistoryModel.create(
          [
            {
              achievementId: id,
              actorId: user.id,
              action: 'UPDATE',
              previousStatus: current.status,
              newStatus: current.status,
              reason: 'Sinh viên cập nhật thông tin thành tích.',
            },
          ],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    return this.getOwnedResponse(user.id, id);
  }

  async remove(user: AuthUser, id: string): Promise<null> {
    this.assertStudent(user);
    const current = await this.editPolicy.assertAchievementEditable(id, user.id);
    const links = await this.achievementFileModel.find({ achievementId: id }).lean().exec();
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.assertAchievementLinkedApplicationsWritable(id, session);
        await this.achievementHistoryModel.create(
          [
            {
              achievementId: id,
              actorId: user.id,
              action: 'DELETE',
              previousStatus: current.status,
              newStatus: null,
              reason: 'Sinh viên xóa bản nháp.',
            },
          ],
          { session },
        );
        await this.achievementFileModel.deleteMany({ achievementId: id }, { session });
        await this.studentAchievementModel.deleteOne({ _id: id }, { session });
      });
    } finally {
      await session.endSession();
    }
    await Promise.all(links.map((link) => this.removeUnreferencedFile(link.fileId)));
    return null;
  }

  async submit(user: AuthUser, id: string): Promise<StudentAchievementResponse> {
    this.assertStudent(user);
    const current = await this.editPolicy.assertAchievementEditable(id, user.id);
    const type = await this.requireType(current.achievementTypeId);
    this.attributesValidator.validate(
      this.attributesValidator.schemaFor(type, current.attributesSchemaVersion ?? 1),
      current.attributes,
    );
    const evidenceCount = await this.achievementFileModel.countDocuments({
      achievementId: id,
      deletedAt: null,
    });
    if (evidenceCount === 0) {
      throw new BadRequestException('Vui lòng tải lên ít nhất một tệp minh chứng trước khi nộp.');
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.assertAchievementLinkedApplicationsWritable(id, session);
        const result = await this.studentAchievementModel.updateOne(
          { _id: id, studentId: user.id, status: current.status },
          { $set: { status: 'PENDING', reviewerComment: null, submittedAt: new Date() } },
          { session },
        );
        if (result.modifiedCount !== 1) {
          throw new ConflictException('Thành tích vừa được thay đổi. Vui lòng tải lại dữ liệu.');
        }
        await this.achievementHistoryModel.create(
          [
            {
              achievementId: id,
              actorId: user.id,
              action: 'SUBMIT',
              previousStatus: current.status,
              newStatus: 'PENDING',
              reason: null,
            },
          ],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    return this.getOwnedResponse(user.id, id);
  }

  async uploadEvidence(
    user: AuthUser,
    achievementId: string,
    documentType: string,
    uploadedFile: UploadedFile | undefined,
  ): Promise<AchievementEvidenceResponse> {
    this.assertStudent(user);
    if (!uploadedFile) {
      throw new BadRequestException('Vui lòng chọn tệp minh chứng.');
    }

    try {
      const current = await this.editPolicy.assertAchievementEditable(achievementId, user.id);
      const mimeType = await this.detectMimeType(
        uploadedFile.path,
        basename(decodeFilename(uploadedFile.originalname)),
      );
      const checksum = await this.calculateChecksum(uploadedFile.path);
      let file = await this.fileModel
        .findOne({ checksum, uploadedByUserId: user.id })
        .select('+storageKey')
        .lean()
        .exec();

      if (file && !file.deletedAt) {
        if (
          this.isMinio &&
          this.minioStorageService.isEnabled() &&
          file.storageProvider !== 'minio' &&
          file.storageKey
        ) {
          await this.minioStorageService.uploadFile(file.storageKey, uploadedFile.path, mimeType);
          await this.fileModel.updateOne({ _id: file._id }, { $set: { storageProvider: 'minio' } });
        }
        await this.safeUnlink(uploadedFile.path);
      } else {
        const extension = this.extensionForMime(mimeType);
        const storageKey = `${uuidv7()}${extension}`;
        const destination = join(this.uploadDirectory, storageKey);

        let storageProvider: 'local' | 'minio' = 'local';
        if (this.isMinio && this.minioStorageService.isEnabled()) {
          await this.minioStorageService.uploadFile(storageKey, uploadedFile.path, mimeType);
          await this.safeUnlink(uploadedFile.path);
          storageProvider = 'minio';
        } else {
          await this.moveFile(uploadedFile.path, destination);
        }

        if (file && file.deletedAt) {
          await this.fileModel.updateOne(
            { _id: file._id },
            {
              $set: {
                deletedAt: null,
                originalName: basename(decodeFilename(uploadedFile.originalname)),
                storageProvider,
                storageKey,
                mimeType,
                sizeBytes: uploadedFile.size,
              },
            },
          );
          file = await this.fileModel.findById(file._id).select('+storageKey').lean().exec();
        } else {
          try {
            file = (
              await this.fileModel.create({
                _id: uuidv7(),
                originalName: basename(decodeFilename(uploadedFile.originalname)),
                storageProvider,
                storageKey,
                mimeType,
                sizeBytes: uploadedFile.size,
                checksum,
                uploadedByUserId: user.id,
              })
            ).toObject();
          } catch (error) {
            if (storageProvider === 'minio') {
              await this.minioStorageService.deleteFile(storageKey);
            } else {
              await this.safeUnlink(destination);
            }
            if ((error as { code?: number }).code !== 11000) {
              throw error;
            }
            file = await this.fileModel
              .findOne({ checksum, uploadedByUserId: user.id })
              .lean()
              .exec();
            if (!file) {
              throw error;
            }
          }
        }
      }

      const existingLink = await this.achievementFileModel
        .findOne({ achievementId, fileId: file!._id })
        .lean()
        .exec();
      if (existingLink && !existingLink.deletedAt) {
        throw new ConflictException('Tệp minh chứng này đã được đính kèm vào thành tích.');
      }
      const session = await this.connection.startSession();
      let link: AchievementFileDocument | undefined;
      try {
        await session.withTransaction(async () => {
          await this.assertAchievementLinkedApplicationsWritable(achievementId, session);
          const activeLinks = await this.achievementFileModel
            .find({ achievementId, deletedAt: null })
            .select({ slot: 1 })
            .session(session);
          if (activeLinks.length >= 5) {
            throw new BadRequestException({
              code: 'EVIDENCE_LIMIT_EXCEEDED',
              message: 'Mỗi thành tích chỉ được tải lên tối đa 5 tệp minh chứng.',
            });
          }
          const usedSlots = new Set(
            activeLinks.map((item) => item.slot).filter((slot): slot is number => slot !== null),
          );
          const slot = [0, 1, 2, 3, 4].find((candidate) => !usedSlots.has(candidate));
          if (slot === undefined) {
            throw new ConflictException({
              code: 'EVIDENCE_UPLOAD_CONFLICT',
              message: 'Danh sách minh chứng vừa thay đổi. Vui lòng thử lại.',
            });
          }
          if (existingLink) {
            link =
              (await this.achievementFileModel.findOneAndUpdate(
                { _id: existingLink._id, deletedAt: { $ne: null } },
                {
                  $set: {
                    deletedAt: null,
                    documentType: documentType.trim(),
                    slot,
                    verificationStatus: 'PENDING',
                  },
                },
                { returnDocument: 'after', session },
              )) ?? undefined;
          } else {
            [link] = await this.achievementFileModel.create(
              [
                {
                  _id: uuidv7(),
                  achievementId,
                  fileId: file!._id,
                  documentType: documentType.trim(),
                  slot,
                  verificationStatus: 'PENDING',
                },
              ],
              { session },
            );
          }
        });
      } finally {
        await session.endSession();
      }
      return this.mapEvidence(link!.toObject(), file!);
    } catch (error) {
      await this.safeUnlink(uploadedFile.path);
      throw error;
    }
  }

  async deleteEvidence(user: AuthUser, fileId: string): Promise<null> {
    this.assertStudent(user);
    const link = await this.achievementFileModel.findOne({ fileId, deletedAt: null }).exec();
    if (!link) {
      throw new NotFoundException('Không tìm thấy tệp minh chứng.');
    }
    await this.editPolicy.assertAchievementEditable(link.achievementId, user.id);
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.assertAchievementLinkedApplicationsWritable(link.achievementId, session);
        await this.achievementFileModel.updateOne(
          { _id: link._id, deletedAt: null },
          { $set: { deletedAt: new Date() } },
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    await this.removeUnreferencedFile(fileId);
    return null;
  }

  async getEvidenceDownload(user: AuthUser, fileId: string): Promise<EvidenceDownload> {
    const link = await this.achievementFileModel.findOne({ fileId, deletedAt: null }).lean().exec();
    let authorized = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');

    if (link) {
      const achievement = await this.studentAchievementModel
        .findById(link.achievementId)
        .lean()
        .exec();
      if (!achievement) {
        throw new NotFoundException('Không tìm thấy thành tích của tệp minh chứng.');
      }
      if (achievement.studentId === user.id) {
        authorized = true;
      }
      if (
        !authorized &&
        user.roleCodes.some(
          (role) =>
            role === 'MAJOR_HEAD' ||
            role === 'KSTN_PROGRAM_COORDINATOR' ||
            role === 'FACULTY_ADMINISTRATOR',
        )
      ) {
        const [links, embeddedApps] = await Promise.all([
          this.applicationAchievementModel
            .find({ $or: [{ sourceAchievementId: achievement._id }, { 'files.fileId': fileId }] })
            .select({ applicationId: 1 })
            .lean()
            .exec(),
          this.applicationModel
            .find({
              $or: [
                { 'attachedAchievements.sourceAchievementId': achievement._id },
                { 'attachedAchievements.achievementSnapshot.files.fileId': fileId },
              ],
            })
            .select({ _id: 1 })
            .lean()
            .exec(),
        ]);
        const matchedAppIds = [
          ...new Set([
            ...links.map((item) => item.applicationId),
            ...embeddedApps.map((item) => String(item._id)),
          ]),
        ];
        const applications = await this.applicationModel
          .find({ _id: { $in: matchedAppIds } })
          .select({ evaluationCycleId: 1 })
          .lean()
          .exec();
        const cycles = await this.evaluationCycleModel
          .find({ _id: { $in: applications.map((item) => item.evaluationCycleId) } })
          .select({ programId: 1 })
          .lean()
          .exec();
        const userPrograms = user.programIds || [];
        const userMajors = user.majorCodes || [];
        const userFaculties = user.facultyCodes || [];
        if (cycles.some((cycle) => userPrograms.includes(cycle.programId))) {
          authorized = true;
        } else if (this.programModel?.find) {
          const programs = await this.programModel
            .find({ _id: { $in: cycles.map((c) => c.programId) } })
            .select({ majorCode: 1, facultyCode: 1 })
            .lean()
            .exec();
          authorized = programs.some(
            (p) => userMajors.includes(p.majorCode) || userFaculties.includes(p.facultyCode),
          );
        }
      }
    } else {
      const candidateFile = await this.fileModel
        .findOne({ _id: fileId, deletedAt: null })
        .lean()
        .exec();
      if (!candidateFile) {
        throw new NotFoundException('Không tìm thấy tệp minh chứng.');
      }
      if (candidateFile.uploadedByUserId === user.id) {
        authorized = true;
      } else {
        const linkedApp = await this.applicationModel
          .findOne({
            $or: [{ paperFormFileId: fileId }, { applicationPdfFileId: fileId }],
            deletedAt: null,
          })
          .lean()
          .exec();
        if (linkedApp) {
          if (linkedApp.studentId === user.id) {
            authorized = true;
          } else if (
            user.roleCodes.some(
              (role) =>
                role === 'MAJOR_HEAD' ||
                role === 'KSTN_PROGRAM_COORDINATOR' ||
                role === 'FACULTY_ADMINISTRATOR',
            )
          ) {
            const cycle = await this.evaluationCycleModel
              .findById(linkedApp.evaluationCycleId)
              .select({ programId: 1 })
              .lean()
              .exec();
            if (cycle && user.programIds.includes(cycle.programId)) {
              authorized = true;
            } else if (cycle && this.programModel?.findById) {
              const program = await this.programModel
                .findById(cycle.programId)
                .select({ facultyCode: 1, majorCode: 1 })
                .lean()
                .exec();
              authorized = Boolean(
                program &&
                (user.majorCodes.includes(program.majorCode) ||
                  user.facultyCodes.includes(program.facultyCode)),
              );
            }
          }
        }
      }
    }

    if (!authorized) {
      throw new ForbiddenException('Bạn không có quyền tải tệp minh chứng này.');
    }
    const file = await this.fileModel
      .findOne({ _id: fileId, deletedAt: null })
      .select('+storageKey')
      .exec();
    if (!file) {
      throw new NotFoundException('Tệp minh chứng không còn khả dụng.');
    }
    const stream = await this.resolveFileStream(file);
    return {
      stream,
      mimeType: file.mimeType,
      originalName: file.originalName,
    };
  }

  private assertStudent(user: AuthUser): void {
    if (!user.roleCodes.includes('STUDENT')) {
      throw new ForbiddenException('Chức năng này chỉ dành cho sinh viên.');
    }
  }

  private async requireType(id: string): Promise<AchievementTypeDocument> {
    const type = await this.achievementTypeModel.findById(id).exec();
    if (!type) {
      throw new BadRequestException('Loại thành tích không tồn tại.');
    }
    return type;
  }

  private validateAttributes(
    schema: AchievementAttributeField[],
    attributes: Record<string, unknown>,
  ): void {
    const allowedKeys = new Set(schema.map((field) => field.key));
    for (const key of Object.keys(attributes)) {
      if (!allowedKeys.has(key)) {
        throw new BadRequestException(`Thuộc tính "${key}" không thuộc bộ tiêu chí.`);
      }
    }
    for (const field of schema) {
      const value = attributes[field.key];
      if (field.required && (value === undefined || value === null || value === '')) {
        throw new BadRequestException(`Vui lòng nhập "${field.label}".`);
      }
      if (value === undefined || value === null || value === '') {
        continue;
      }
      if (field.type === 'number') {
        if (typeof value !== 'number' || !Number.isFinite(value)) {
          throw new BadRequestException(`"${field.label}" phải là số hợp lệ.`);
        }
      } else if (field.type === 'file') {
        const isValidFile =
          typeof value === 'string' ||
          (Array.isArray(value) && value.every((v) => typeof v === 'string'));
        if (!isValidFile) {
          throw new BadRequestException(`"${field.label}" phải là định danh hoặc danh sách tệp.`);
        }
      } else if (typeof value !== 'string') {
        throw new BadRequestException(`"${field.label}" phải là chuỗi.`);
      }
      if (field.type === 'select' && field.options && !field.options.includes(String(value))) {
        throw new BadRequestException(`Giá trị của "${field.label}" không hợp lệ.`);
      }
    }
  }

  private async getOwnedResponse(
    studentId: string,
    id: string,
  ): Promise<StudentAchievementResponse> {
    const achievement = await this.studentAchievementModel
      .findOne({ _id: id, studentId })
      .lean()
      .exec();
    if (!achievement) {
      throw new NotFoundException('Không tìm thấy thành tích.');
    }
    return (await this.hydrateAchievements([achievement]))[0];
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
      evidence.push(this.mapEvidence(link, file));
      linksByAchievement.set(link.achievementId, evidence);
    }

    return achievements.map((achievement) => {
      const type = typeById.get(achievement.achievementTypeId);
      if (!type) {
        throw new ConflictException('Loại thành tích đã bị thiếu khỏi hệ thống.');
      }
      return {
        id: achievement._id,
        achievementType: this.mapType(type),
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

  async getApplicationFormPrefill(user: AuthUser, cycleId: string) {
    this.assertStudent(user);
    const cycle = await this.loadCycleForStudent(user, cycleId);
    const program = await this.programModel.findById(cycle.programId).lean().exec();
    if (!program) {
      throw new NotFoundException('Không tìm thấy chương trình.');
    }
    const [major, faculty, achievements, types, profile] = await Promise.all([
      this.majorModel.findOne({ code: program.majorCode }).lean().exec(),
      this.facultyModel.findOne({ code: program.facultyCode }).lean().exec(),
      this.studentAchievementModel
        .find({ studentId: user.id })
        .sort({ issuedDate: -1 })
        .lean()
        .exec(),
      this.achievementTypeModel.find().select({ _id: 1, code: 1 }).lean().exec(),
      this.connection.collection('students').findOne({ accountId: user.id }),
    ]);
    const typeById = new Map(types.map((type) => [type._id, type.code]));
    const byType = (code: string) =>
      achievements.find((achievement) => typeById.get(achievement.achievementTypeId) === code);
    const transcript = byType('ACADEMIC_TRANSCRIPT');
    const conduct = byType('CONDUCT_SCORE');
    const certificate = byType('CERTIFICATE');
    const academicAchievements = achievements
      .filter((achievement) => {
        const code = typeById.get(achievement.achievementTypeId);
        return code === 'RESEARCH_PUBLICATION' || code === 'ACADEMIC_AWARD';
      })
      .map((achievement) => achievement.title)
      .join('; ');
    const field = (value: unknown, source: 'USER' | 'ACHIEVEMENT' | 'PROGRAM' | null) => ({
      value: value ?? null,
      source: value === null || value === undefined || value === '' ? null : source,
    });

    const profileDob = profile?.dateOfBirth
      ? new Date(profile.dateOfBirth).toISOString().slice(0, 10)
      : null;
    const profilePhone = (profile?.phone as string) || null;
    const profilePlaceOfBirth = (profile?.placeOfBirth as string) || null;
    const profileClassName = (profile?.className as string) || null;
    const profileSpecialization = (profile?.specialization as string) || null;

    let studentMajorName = major?.name ?? program.majorCode;
    let studentSpecialization: string | null = profileSpecialization;
    if (!studentSpecialization && studentMajorName === 'Kỹ thuật phần mềm') {
      studentMajorName = 'Công nghệ thông tin';
      studentSpecialization = 'Kỹ thuật phần mềm';
    }

    return {
      academicAchievements: field(academicAchievements || null, 'ACHIEVEMENT'),
      academicResult: field(
        transcript?.attributes?.gradePointAverage?.toString() ?? null,
        'ACHIEVEMENT',
      ),
      className: field(profileClassName, profileClassName ? 'USER' : null),
      cohortCode: field(program.entryCohortCode, 'PROGRAM'),
      conductResult: field(
        conduct
          ? [conduct.attributes?.conductScore, conduct.attributes?.conductClassification]
              .filter((value) => value !== null && value !== undefined && value !== '')
              .join(' - ')
          : null,
        'ACHIEVEMENT',
      ),
      dateOfBirth: field(profileDob, profileDob ? 'USER' : null),
      facultyName: field(faculty?.name ?? program.facultyCode, 'PROGRAM'),
      fullName: field(user.name, 'USER'),
      languageCertificate: field(
        certificate
          ? [certificate.attributes?.certificateCode, certificate.attributes?.score]
              .filter((value) => value !== null && value !== undefined && value !== '')
              .join(' - ')
          : null,
        'ACHIEVEMENT',
      ),
      majorName: field(studentMajorName, 'PROGRAM'),
      phone: field(profilePhone, profilePhone ? 'USER' : null),
      placeOfBirth: field(profilePlaceOfBirth, profilePlaceOfBirth ? 'USER' : null),
      specialization: field(
        studentSpecialization,
        studentSpecialization ? (profileSpecialization ? 'USER' : 'PROGRAM') : null,
      ),
      studentCode: field(user.institutionalCode, 'USER'),
    };
  }

  private assertCanUploadAttachment(user: AuthUser): void {
    if (
      !user.roleCodes.some((role) =>
        [
          'STUDENT',
          'ACADEMIC_AFFAIRS_REPRESENTATIVE',
          'FACULTY_ADMINISTRATOR',
          'MAJOR_HEAD',
          'KSTN_PROGRAM_COORDINATOR',
        ].includes(role),
      )
    ) {
      throw new ForbiddenException('Bạn không có quyền tải tệp đính kèm.');
    }
  }

  async loadCycleForStudent(
    user: AuthUser,
    cycleId: string,
    options?: {
      allowSupplement?: boolean;
      checkUniqueActiveProgramApplication?: boolean;
      allowClosed?: boolean;
    },
  ): Promise<EvaluationCycleDocument> {
    const cycle = await this.evaluationCycleModel.findById(cycleId).exec();
    if (!cycle) {
      throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
    }
    if (!options?.allowClosed) {
      this.assertCycleAcceptsApplications(cycle, options?.allowSupplement);
    }
    const program = await this.programModel.findById(cycle.programId).lean().exec();
    if (!program) {
      throw new ForbiddenException({
        code: 'CYCLE_NOT_ELIGIBLE',
        message: 'Bạn không thuộc ngành/chương trình của đợt xét duyệt này.',
      });
    }
    if (isRosterCycleType(cycle.type)) {
      // Promotion/completion rosters are fixed when the cycle opens: only the
      // students on that list may open or submit a profile, and only through the
      // application row created for their own enrollment.
      const rosterApplication = await this.findCurrentApplication(cycle._id, user.id, {
        select: { _id: 1, enrollmentId: 1 },
      });
      const enrollment = rosterApplication?.enrollmentId
        ? await this.programEnrollmentModel
            .findOne({ _id: rosterApplication.enrollmentId, studentId: user.id })
            .select({ _id: 1 })
            .lean()
            .exec()
        : null;
      if (!rosterApplication || !enrollment) {
        throw new ForbiddenException({
          code: 'CYCLE_NOT_IN_ROSTER',
          message: 'Bạn không thuộc danh sách xét duyệt của đợt này.',
        });
      }
      return cycle;
    }
    const inDirectProgram = user.programIds.includes(cycle.programId);
    const inMajor = (user.majorCodes || []).includes(program.majorCode);
    const facultyConsistent =
      !(user.facultyCodes || []).length ||
      !program.facultyCode ||
      (user.facultyCodes || []).includes(program.facultyCode);
    if ((!inDirectProgram && !inMajor) || (!inDirectProgram && !facultyConsistent)) {
      throw new ForbiddenException({
        code: 'CYCLE_NOT_ELIGIBLE',
        message: 'Bạn không thuộc ngành/chương trình của đợt xét duyệt này.',
      });
    }
    if (!inDirectProgram) {
      const studentCohort = await this.resolveStudentCohort(user);
      if (studentCohort && program.entryCohortCode) {
        const normProgramCohort = this.normalizeCohort(program.entryCohortCode);
        if (normProgramCohort && normProgramCohort !== studentCohort) {
          const hasApplication = await this.applicationModel.exists({
            evaluationCycleId: cycle._id,
            studentId: user.id,
          });
          if (!hasApplication) {
            throw new ForbiddenException({
              code: 'CYCLE_NOT_ELIGIBLE',
              message: 'Bạn không thuộc khóa của đợt xét duyệt này.',
            });
          }
        }
      }
    }
    // Chỉ chặn đợt ADMISSION khi sinh viên hiện đang có phân lớp KSTN trong
    // database (enrollment ACTIVE + classId trỏ lớp còn tồn tại). ACTIVE với
    // classId null, lastClassId, lịch sử từng xếp lớp hay application.status
    // đều không gây chặn. Hồ sơ lịch sử vẫn được xem.
    if (isAdmissionCycleType(cycle.type)) {
      const currentAssignment = await this.findCurrentClassAssignment(user.id);
      if (currentAssignment) {
        throw new ForbiddenException({
          code: 'ADMISSION_BLOCKED_BY_CLASS_ASSIGNMENT',
          message:
            'Bạn đang có lớp KSTN nên không thể nộp hồ sơ xét tuyển đầu vào. Hồ sơ lịch sử vẫn xem được.',
        });
      }
    }
    if (options?.checkUniqueActiveProgramApplication) {
      const otherApplications = await this.applicationModel
        .find({
          evaluationCycleId: { $ne: cycleId },
          status: {
            $in: [
              'PENDING',
              'NEEDS_SUPPLEMENT',
              'APPROVED',
              'CLASS_ASSIGNED',
              'CONTINUED',
              'COMPLETED',
            ],
          },
          studentId: user.id,
        })
        .lean()
        .exec();

      for (const existing of otherApplications) {
        const existingCycle = await this.evaluationCycleModel
          .findById(existing.evaluationCycleId)
          .lean()
          .exec();
        if (
          existingCycle?.programId === cycle.programId &&
          existingCycle?.status === 'IN_PROGRESS'
        ) {
          throw new ConflictException({
            code: 'APPLICATION_ALREADY_EXISTS_IN_PROGRAM',
            message: `Bạn đã nộp một hồ sơ xét tuyển trong chương trình này ở đợt "${existingCycle.name}".`,
          });
        }
      }
    }
    return cycle;
  }

  private async getCycleCriteria(cycle: EvaluationCycleDocument) {
    const criteria = await this.criterionModel
      .find({ scoringRuleSetVersionId: cycle.scoringRuleSetVersionId })
      .sort({ code: 1 })
      .lean()
      .exec();
    return criteria;
  }

  /**
   * The attempt the student is working on: the highest attempt number inside the
   * cycle. Deliberately not ordered by updatedAt, because a historical record can
   * be touched by unrelated work.
   */
  private async findCurrentApplication(
    cycleId: string,
    studentId: string,
    options?: { select?: Record<string, 1>; session?: ClientSession },
  ) {
    const query = this.applicationModel
      .findOne({ evaluationCycleId: cycleId, studentId })
      .sort({ attemptNumber: -1 });
    if (options?.select) {
      query.select(options.select);
    }
    if (options?.session) {
      query.session(options.session);
    }
    return query.exec();
  }

  /**
   * A record can be corrected while it is a draft, while a supplement is awaited,
   * while it is submitted and awaiting review, or while it holds a decision that
   * is still reopenable (approved / needs-supplement / rejected) inside a
   * running cycle. A confirmed record (class assigned / continued / completed)
   * never re-enters editing.
   */
  private isApplicationEditable(application: {
    requiresCriteriaResubmission?: boolean;
    status: string;
  }) {
    if (DRAFT_APPLICATION_STATUSES.includes(application.status as ApplicationStatus)) {
      return true;
    }
    // PENDING: hồ sơ đã nộp chờ duyệt được sửa + nộp lại. APPROVED /
    // NEEDS_SUPPLEMENT / REJECTED: được sửa + nộp lại trên cùng hồ sơ khi còn
    // hạn và còn đủ điều kiện (guard deadline + guard phân lớp ở call-site).
    return ['PENDING', 'NEEDS_SUPPLEMENT', 'REJECTED'].includes(application.status);
  }

  /**
   * Phân lớp KSTN hiện hành của sinh viên: enrollment ACTIVE có classId trỏ tới
   * lớp còn tồn tại trong database. Không dùng lastClassId, lịch sử từng xếp
   * lớp hay application.status. Dữ liệu lịch sử không nhất
   * quán (classId trỏ lớp đã xóa) không được coi là phân lớp hiện hành và được
   * báo trong migration dry-run để xử lý theo nguồn phân lớp chuẩn.
   */
  private async findCurrentClassAssignment(
    studentId: string,
    session?: ClientSession,
  ): Promise<{ classId: string; enrollmentId: string; programId: string } | null> {
    const query = this.programEnrollmentModel.find({
      classId: { $ne: null },
      status: 'ACTIVE',
      studentId,
    });
    if (session) {
      query.session(session);
    }
    const enrollments = await query.lean().exec();
    for (const enrollment of enrollments ?? []) {
      const classId = enrollment.classId as string | null;
      if (!classId) {
        continue;
      }
      const programClass = await this.connection
        .collection('program_classes')
        .findOne({ _id: classId } as never);
      if (programClass) {
        return {
          classId,
          enrollmentId: String(enrollment._id),
          programId: enrollment.programId as string,
        };
      }
    }
    return null;
  }

  /**
   * Tuần tự hóa thao tác nộp ADMISSION và xếp lớp theo studentId trong
   * transaction (tái sử dụng khóa nếu đã có). Chỉ đọc enrollment trong
   * transaction không đủ chống hai thao tác đồng thời ở hai đợt khác nhau.
   */
  private async lockStudentSubmission(studentId: string, session: ClientSession): Promise<void> {
    await this.studentSubmissionLockModel
      .findOneAndUpdate(
        { _id: studentId },
        { $inc: { revision: 1 }, $setOnInsert: { _id: studentId } },
        { session, upsert: true },
      )
      .exec();
  }

  /**
   * Capability hiển thị cho frontend: quyền sửa/nộp do backend tính, tách
   * quyền đọc lịch sử khỏi quyền ghi.
   */
  private async resolveStudentCapability(
    user: AuthUser,
    cycle: { _id: string; programId: string; status: string; type: string },
    application: { status: string } | null,
    program: { facultyCode?: string | null; majorCode: string } | null,
  ): Promise<{
    blockedReasonCode: EligibilityBlockedReasonCode | null;
    canEdit: boolean;
    canSubmit: boolean;
  }> {
    const now = Date.now();
    const cycleDoc = await this.evaluationCycleModel.findById(cycle._id).lean().exec();
    const cycleOpen =
      cycleDoc?.status === 'IN_PROGRESS' &&
      now >= new Date(cycleDoc.applicationStartAt).getTime() &&
      now < new Date(cycleDoc.applicationEndAt).getTime();
    if (isAdmissionCycleType(cycle.type)) {
      const hasCurrentClassAssignment = Boolean(await this.findCurrentClassAssignment(user.id));
      const programEligible =
        user.programIds.includes(cycle.programId) ||
        (user.majorCodes || []).includes(program?.majorCode ?? '');
      const facultyConsistent =
        !(user.facultyCodes || []).length ||
        !program?.facultyCode ||
        (user.facultyCodes || []).includes(program?.facultyCode ?? '');
      return resolveApplicationEligibility({
        cycleOpen,
        cycleType: cycle.type,
        facultyConsistent,
        hasCurrentClassAssignment,
        hasEditableApplication: Boolean(
          application && this.isApplicationEditable(application) && cycleOpen,
        ),
        hasSubmittableApplication: Boolean(
          application && canSubmitApplication(application) && cycleOpen,
        ),
        inRoster: false,
        programEligible,
      });
    }
    const rosterApplication = application
      ? await this.applicationModel
          .findOne({
            enrollmentId: { $ne: null },
            evaluationCycleId: cycle._id,
            studentId: user.id,
          })
          .select({ _id: 1 })
          .lean()
          .exec()
      : null;
    return resolveApplicationEligibility({
      cycleOpen,
      cycleType: cycle.type,
      facultyConsistent: true,
      hasCurrentClassAssignment: false,
      hasEditableApplication: Boolean(
        application && this.isApplicationEditable(application) && cycleOpen,
      ),
      hasSubmittableApplication: Boolean(
        application && canSubmitApplication(application) && cycleOpen,
      ),
      inRoster: Boolean(rosterApplication),
      programEligible: true,
    });
  }

  /**
   * Revision hiện tại của hồ sơ đã nộp, cùng quyền với detail. Kênh phát hiện
   * bản mới cho màn hình duyệt, không phụ thuộc gửi notification thành công.
   */
  async getApplicationRevision(
    user: AuthUser,
    id: string,
  ): Promise<{ reviewRevision: number; submissionRevision: number; submittedAt: string | null }> {
    const app = await this.applicationModel.findById(id).exec();
    if (!app || app.status === 'DRAFT') {
      throw new NotFoundException('Không tìm thấy hồ sơ.');
    }
    const cycle = await this.evaluationCycleModel.findById(app.evaluationCycleId).exec();
    if (!cycle || !(await this.canReviewProgram(user, cycle.programId))) {
      throw new ForbiddenException('Bạn không có quyền truy cập hồ sơ này.');
    }
    return {
      reviewRevision: (app as any).reviewRevision ?? 0,
      submissionRevision: (app as any).submissionRevision ?? 0,
      submittedAt: app.submittedAt ? new Date(app.submittedAt).toISOString() : null,
    };
  }

  /**
   * Keeps only the highest attempt per student so a rejected record plus its
   * re-application never reads as two applicants. Screens that mean "students in
   * this cycle" use this; screens that mean "every attempt" list them explicitly.
   */
  private currentAttemptsOf<T extends { attemptNumber?: number | null; studentId: string }>(
    applications: T[],
  ): T[] {
    const latestByStudent = new Map<string, number>();
    for (const application of applications) {
      const attemptNumber = application.attemptNumber ?? 1;
      latestByStudent.set(
        application.studentId,
        Math.max(latestByStudent.get(application.studentId) ?? 0, attemptNumber),
      );
    }
    return applications.filter(
      (application) =>
        (application.attemptNumber ?? 1) === latestByStudent.get(application.studentId),
    );
  }

  private assertCycleAcceptsApplications(
    cycle: EvaluationCycleDocument,
    allowSupplement = false,
  ): void {
    const now = Date.now();
    if (
      cycle.status !== 'IN_PROGRESS' ||
      now < cycle.applicationStartAt.getTime() ||
      now >= cycle.applicationEndAt.getTime()
    ) {
      throw new ForbiddenException('Đợt xét tuyển đã kết thúc thời gian đăng ký');
    }
  }

  private async validateSelections(
    studentId: string,
    cycle: EvaluationCycleDocument,
    dto: SaveApplicationDraftDto,
  ): Promise<{
    profile: EvaluationCriterionDocument[];
    selections: Array<{ criterionCode: string; achievementIds: string[] }>;
  }> {
    const profile = await this.getCycleCriteria(cycle);
    if (!profile) {
      throw new ConflictException('Bộ tiêu chí của đợt xét tuyển không còn tồn tại.');
    }
    const allowedCodes = new Set(profile.map((item) => item.code));

    const seenCodes = new Set<string>();
    const seenPairs = new Set<string>();
    const selections = dto.selections.map((selection) => ({
      criterionCode: selection.criterionCode.trim().toUpperCase(),
      achievementIds: [...new Set(selection.achievementIds)],
    }));
    for (const selection of selections) {
      if (!allowedCodes.has(selection.criterionCode)) {
        throw new BadRequestException(
          `Tiêu chí ${selection.criterionCode} không thuộc đợt xét tuyển.`,
        );
      }
      if (seenCodes.has(selection.criterionCode)) {
        throw new BadRequestException(`Tiêu chí ${selection.criterionCode} bị khai báo lặp.`);
      }
      seenCodes.add(selection.criterionCode);
      for (const id of selection.achievementIds) {
        const pair = `${selection.criterionCode}:${id}`;
        if (seenPairs.has(pair)) {
          throw new BadRequestException('Thành tích bị chọn trùng.');
        }
        seenPairs.add(pair);
      }
    }
    const achievementIds = [...new Set(selections.flatMap((item) => item.achievementIds))];
    const ownedCount = await this.studentAchievementModel.countDocuments({
      _id: { $in: achievementIds },
      studentId,
    });
    if (ownedCount !== achievementIds.length) {
      throw new NotFoundException('Không tìm thấy một hoặc nhiều thành tích khả dụng.');
    }
    const customCriteria = new Map(
      profile
        .filter((criterion) => criterion.achievementTypeId)
        .map((criterion) => [criterion.code, criterion.achievementTypeId]),
    );
    if (customCriteria.size) {
      const achievements = await this.studentAchievementModel
        .find({ _id: { $in: achievementIds }, studentId })
        .select({ _id: 1, achievementTypeId: 1 })
        .lean()
        .exec();
      const typeByAchievementId = new Map(
        achievements.map((achievement) => [achievement._id, achievement.achievementTypeId]),
      );
      for (const selection of selections) {
        const requiredTypeId = customCriteria.get(selection.criterionCode);
        if (
          requiredTypeId &&
          selection.achievementIds.some((id) => typeByAchievementId.get(id) !== requiredTypeId)
        ) {
          throw new BadRequestException(
            `Tiêu chí ${selection.criterionCode} chỉ nhận thành tích khai báo theo đúng biểu mẫu của tiêu chí.`,
          );
        }
      }
    }
    return { profile, selections };
  }

  /**
   * Selections suy ra từ bản đã nộp hiện hành (dùng khi client chưa lưu nháp
   * tách biệt). Không dùng riêng sourceAchievementId để so sánh nội dung.
   */
  private async linkSelectionsOf(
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
  private async buildSubmissionLines(
    studentId: string,
    profile: EvaluationCriterionDocument[],
    selections: Array<{ achievementIds: string[]; criterionCode: string }>,
    session: ClientSession,
  ): Promise<
    Array<{
      achievementSnapshot: Record<string, unknown>;
      contentFingerprint: string;
      criterionCode: string;
      sourceAchievementId: string;
    }>
  > {
    const criterionByCode = new Map(profile.map((criterion) => [criterion.code, criterion]));
    const lines: Array<{
      achievementSnapshot: Record<string, unknown>;
      contentFingerprint: string;
      criterionCode: string;
      sourceAchievementId: string;
    }> = [];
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
        const links = await this.achievementFileModel
          .find({ achievementId })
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

  private async replaceApplicationSelections(
    applicationId: string,
    studentId: string,
    profile: EvaluationCriterionDocument[],
    selections: Array<{ criterionCode: string; achievementIds: string[] }>,
    session: ClientSession,
  ): Promise<void> {
    const existingApp = await this.applicationModel
      .findById(applicationId)
      .select({ attachedAchievements: 1 })
      .session(session)
      .lean()
      .exec();
    const existingById = new Map<string, AttachedAchievement>();
    for (const item of (existingApp?.attachedAchievements ?? []) as AttachedAchievement[]) {
      existingById.set(`${item.criterionCode}_${item.sourceAchievementId}`, item);
    }

    const rows: Array<Record<string, unknown>> = [];
    const attachedRows: AttachedAchievement[] = [];
    const criterionByCode = new Map(profile.map((criterion) => [criterion.code, criterion]));

    // Batch fetch achievements and files upfront to eliminate N+1 queries
    const allAchievementIds = [
      ...new Set(selections.flatMap((s) => s.achievementIds).filter(Boolean)),
    ];
    let achievementMap = new Map<string, any>();
    const linksByAchievementId = new Map<string, any[]>();
    let fileMap = new Map<string, any>();

    if (allAchievementIds.length > 0 && typeof this.studentAchievementModel.find === 'function') {
      const [achievements, allLinks] = await Promise.all([
        this.studentAchievementModel
          .find({ _id: { $in: allAchievementIds }, studentId })
          .session(session)
          .lean()
          .exec(),
        this.achievementFileModel
          .find({ achievementId: { $in: allAchievementIds } })
          .session(session)
          .lean()
          .exec(),
      ]);

      achievementMap = new Map((achievements || []).map((a: any) => [a._id, a]));
      for (const link of allLinks || []) {
        const list = linksByAchievementId.get(link.achievementId) || [];
        list.push(link);
        linksByAchievementId.set(link.achievementId, list);
      }

      const allFileIds = [...new Set((allLinks || []).map((l: any) => l.fileId))];
      const files = allFileIds.length
        ? await this.fileModel
            .find({ _id: { $in: allFileIds }, deletedAt: null })
            .session(session)
            .lean()
            .exec()
        : [];

      fileMap = new Map((files || []).map((f: any) => [f._id, f]));
    }

    for (const selection of selections) {
      const criterion = criterionByCode.get(selection.criterionCode);
      for (const achievementId of selection.achievementIds) {
        let achievement = achievementMap.get(achievementId);
        if (!achievement) {
          achievement = await this.studentAchievementModel
            .findOne({ _id: achievementId, studentId })
            .session(session)
            .lean()
            .exec();
        }
        if (!achievement) {
          throw new ConflictException('Thành tích vừa bị thay đổi.');
        }

        let links = linksByAchievementId.get(achievementId);
        if (!links) {
          links = await this.achievementFileModel
            .find({ achievementId })
            .session(session)
            .lean()
            .exec();
        }
        const fileIds = (links || []).map((link: any) => link.fileId);
        let files = fileIds.map((fId: string) => fileMap.get(fId)).filter(Boolean);
        if (files.length === 0 && fileIds.length > 0) {
          files = await this.fileModel
            .find({ _id: { $in: fileIds }, deletedAt: null })
            .session(session)
            .lean()
            .exec();
        }
        const pairKey = `${selection.criterionCode}_${achievementId}`;
        const prev = existingById.get(pairKey);
        const rowId = prev?._id ?? uuidv7();
        const snapshot = {
          title: achievement.title,
          issuer: achievement.issuer,
          issuedDate: achievement.issuedDate,
          numericValue: achievement.numericValue,
          textValue: achievement.textValue,
          level: achievement.level,
          attributes: achievement.attributes,
          attributesSchemaVersion: achievement.attributesSchemaVersion ?? 1,
          criterionInputSchema: criterion?.inputSchema ?? [],
          achievementTypeId: achievement.achievementTypeId,
          status: achievement.status,
          files: files.map((file) => ({
            fileId: file._id,
            originalName: file.originalName,
            url: `/api/achievements/files/${file._id}`,
            checksum: file.checksum,
          })),
        };

        const attachedItem: AttachedAchievement = {
          _id: rowId,
          sourceAchievementId: achievementId,
          criterionCode: selection.criterionCode,
          achievementSnapshot: snapshot,
          reviewStatus: 'PENDING',
          reviewerComment: null,
          contentFingerprint: null,
          isResubmitted: false,
          lastChangedSubmissionRevision: null,
          reviewedSubmissionRevision: null,
          createdAt: prev?.createdAt ? new Date(prev.createdAt) : new Date(),
        };
        attachedRows.push(attachedItem);

        rows.push({
          _id: rowId,
          applicationId,
          sourceAchievementId: achievementId,
          criterionCode: selection.criterionCode,
          achievementSnapshot: snapshot,
          reviewStatus: 'PENDING',
          reviewerComment: null,
          createdAt: attachedItem.createdAt,
        });
      }
    }

    // Dual-write to applicationAchievementModel for backward compatibility
    await this.applicationAchievementModel.deleteMany({ applicationId }, { session });
    if (rows.length) {
      await this.applicationAchievementModel.insertMany(rows, { session });
    }

    // Embed directly in application document
    await this.applicationModel.updateOne(
      { _id: applicationId },
      {
        $set: {
          attachedAchievements: attachedRows,
          attachedAchievementsMigratedAt: new Date(),
        },
      },
      { session },
    );
  }

  private async mapApplication(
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
      const resolved = await this.resolveStudentCapability(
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

  private async mapActiveCycle(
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

  private requiresStudentSelection(evidence: string): boolean {
    return !evidence.toLocaleLowerCase('vi').includes('sinh viên không phải tải file');
  }

  private mapType(type: Record<string, any>): AchievementTypeResponse {
    return {
      id: String(type._id),
      code: type.code,
      name: type.name,
      description: type.description,
      configurationType:
        type.configurationType ||
        (type.code === 'FOREIGN_LANGUAGE_CERTIFICATE' || type.code === 'LANGUAGE_CERTIFICATE'
          ? 'LANGUAGE_CERTIFICATE'
          : 'STANDARD'),
      attributesSchema: type.attributesSchema ?? [],
      schemas: type.schemas ?? [],
      currentSchemaVersion: type.currentSchemaVersion ?? 1,
    };
  }

  private mapEvidence(
    link: Record<string, any>,
    file: Record<string, any>,
  ): AchievementEvidenceResponse {
    return {
      id: String(link._id),
      fileId: String(file._id),
      documentType: link.documentType,
      originalName: file.originalName,
      mimeType: file.mimeType,
      sizeBytes: file.sizeBytes,
      verificationStatus: link.verificationStatus,
    };
  }

  private async detectMimeType(path: string, originalName?: string): Promise<string> {
    const handle = await open(path, 'r');
    try {
      const buffer = Buffer.alloc(4100);
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
      const header = buffer.subarray(0, bytesRead);
      if (header.subarray(0, 5).toString('ascii') === '%PDF-') {
        return 'application/pdf';
      }
      if (
        header.length >= 8 &&
        header.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      ) {
        return 'image/png';
      }
      if (header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
        return 'image/jpeg';
      }
      throw new UnsupportedMediaTypeException(
        originalName
          ? `Tệp "${originalName}" không hợp lệ: chỉ chấp nhận PDF, PNG hoặc JPEG (mỗi tệp tối đa 10 MB).`
          : 'Tệp không hợp lệ: chỉ chấp nhận PDF, PNG hoặc JPEG (mỗi tệp tối đa 10 MB).',
      );
    } finally {
      await handle.close();
    }
  }

  private async calculateChecksum(path: string): Promise<string> {
    const hash = createHash('sha256');
    await pipeline(
      createReadStream(path),
      new Transform({
        transform(chunk: Buffer, _encoding, callback) {
          hash.update(chunk);
          callback(null, chunk);
        },
      }),
      new Transform({
        transform(_chunk, _encoding, callback) {
          callback();
        },
      }),
    );
    return hash.digest('hex');
  }

  private extensionForMime(mimeType: string): string {
    if (mimeType === 'application/pdf') {
      return '.pdf';
    }
    if (mimeType === 'image/png') {
      return '.png';
    }
    return '.jpg';
  }

  private async moveFile(source: string, destination: string): Promise<void> {
    try {
      await rename(source, destination);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EXDEV') {
        throw error;
      }
      await copyFile(source, destination);
      await unlink(source);
    }
  }

  private async safeUnlink(path: string): Promise<void> {
    try {
      await unlink(path);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw error;
      }
    }
  }

  async removeUnreferencedFiles(fileIds: string[]): Promise<void> {
    for (const fileId of new Set(fileIds)) {
      await this.removeUnreferencedFile(fileId);
    }
  }

  private async removeUnreferencedFile(fileId: string): Promise<void> {
    const [
      achievementReferenceCount,
      paperFormReferenceCount,
      appPdfReferenceCount,
      appAchievementRefCount,
      appAttachedRefCount,
    ] = await Promise.all([
      this.achievementFileModel.countDocuments({ fileId, deletedAt: null }),
      this.applicationModel.countDocuments({ paperFormFileId: fileId }),
      this.applicationModel.countDocuments({ applicationPdfFileId: fileId }),
      this.applicationAchievementModel.countDocuments({
        'achievementSnapshot.files.fileId': fileId,
      }),
      this.applicationModel.countDocuments({
        'attachedAchievements.achievementSnapshot.files.fileId': fileId,
      }),
    ]);
    if (
      achievementReferenceCount > 0 ||
      paperFormReferenceCount > 0 ||
      appPdfReferenceCount > 0 ||
      appAchievementRefCount > 0 ||
      appAttachedRefCount > 0
    ) {
      return;
    }
    const file = await this.fileModel.findById(fileId).select('+storageKey').exec();
    if (!file || file.deletedAt) {
      return;
    }
    file.deletedAt = new Date();
    await file.save();
    if (file.storageProvider === 'minio') {
      await this.minioStorageService.deleteFile(file.storageKey);
    } else {
      await this.safeUnlink(join(this.uploadDirectory, file.storageKey));
    }
  }

  private assertAdminOrMajorHead(user: AuthUser): void {
    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const isMajorHead = user.roleCodes.includes('MAJOR_HEAD');
    if (!isSystemAdmin && !isMajorHead) {
      throw new ForbiddenException('Bạn không có quyền quản lý danh mục thành tích.');
    }
  }

  async getTypeById(user: AuthUser, id: string): Promise<AchievementTypeResponse> {
    const type = await this.achievementTypeModel.findById(id).exec();
    if (!type) {
      throw new NotFoundException('Không tìm thấy loại thành tích.');
    }
    return this.mapType(type);
  }

  async createType(
    user: AuthUser,
    dto: CreateAchievementTypeDto,
  ): Promise<AchievementTypeResponse> {
    this.assertAdminOrMajorHead(user);
    const existing = await this.achievementTypeModel
      .findOne({ code: dto.code.trim().toUpperCase() })
      .exec();
    if (existing) {
      throw new ConflictException('Mã loại thành tích đã tồn tại.');
    }
    const attributesSchema = dto.attributesSchema ?? [];
    if (attributesSchema.length) {
      this.attributesValidator.validateSchemaConfig(attributesSchema);
    }
    const type = await this.achievementTypeModel.create({
      _id: uuidv7(),
      code: dto.code.trim().toUpperCase(),
      name: dto.name.trim(),
      description: dto.description?.trim() ?? '',
      configurationType:
        dto.configurationType ||
        (dto.code.trim().toUpperCase() === 'LANGUAGE_CERTIFICATE'
          ? 'LANGUAGE_CERTIFICATE'
          : 'STANDARD'),
      classificationAliases: dto.classificationAliases ?? [],
      attributesSchema,
      schemas: [{ version: 1, fields: attributesSchema }],
      currentSchemaVersion: 1,
    });
    return this.mapType(type);
  }

  async updateType(
    user: AuthUser,
    id: string,
    dto: UpdateAchievementTypeDto,
  ): Promise<AchievementTypeResponse> {
    this.assertAdminOrMajorHead(user);
    const type = await this.achievementTypeModel.findById(id).exec();
    if (!type) {
      throw new NotFoundException('Không tìm thấy loại thành tích.');
    }

    if (dto.attributesSchema !== undefined) {
      this.attributesValidator.validateSchemaConfig(dto.attributesSchema);
      type.attributesSchema = dto.attributesSchema;
    }
    if (dto.name !== undefined) {
      type.name = dto.name.trim();
    }
    if (dto.description !== undefined) {
      type.description = dto.description.trim();
    }
    if (dto.configurationType !== undefined) {
      type.configurationType = dto.configurationType;
    }
    if (dto.classificationAliases !== undefined) {
      type.classificationAliases = dto.classificationAliases;
    }

    await type.save();
    return this.mapType(type);
  }

  async publishTypeSchema(user: AuthUser, id: string): Promise<AchievementTypeResponse> {
    this.assertAdminOrMajorHead(user);
    const type = await this.achievementTypeModel.findById(id).exec();
    if (!type) {
      throw new NotFoundException('Không tìm thấy loại thành tích.');
    }

    const nextVersion = type.currentSchemaVersion + 1;
    type.schemas.push({ version: nextVersion, fields: type.attributesSchema });
    type.currentSchemaVersion = nextVersion;

    await type.save();
    return this.mapType(type);
  }

  async deleteType(user: AuthUser, id: string): Promise<{ success: boolean; message: string }> {
    this.assertAdminOrMajorHead(user);
    const type = await this.achievementTypeModel.findById(id).exec();
    if (!type) {
      throw new NotFoundException('Không tìm thấy loại thành tích.');
    }

    const inUse = await this.studentAchievementModel.exists({ achievementTypeId: id }).exec();
    if (inUse) {
      throw new ConflictException(
        'Không thể xóa loại thành tích này do đã có minh chứng/thành tích của sinh viên sử dụng.',
      );
    }

    await this.achievementTypeModel.deleteOne({ _id: id }).exec();
    return { success: true, message: 'Đã xóa loại thành tích thành công.' };
  }

  /** Các trạng thái đã có quyết định (tab "Đã duyệt"), đồng bộ với frontend. */
  private static readonly DECIDED_APPLICATION_STATUSES = [
    'NEEDS_SUPPLEMENT',
    'APPROVED',
    'REJECTED',
    'CLASS_ASSIGNED',
    'CONTINUED',
    'COMPLETED',
  ];

  /**
   * Trạng thái minh chứng của một tiêu chí trong bộ lọc server-side, đồng bộ
   * với frontend. NOT_SUBMITTED = hồ sơ chưa nộp minh chứng cho tiêu chí đó.
   */
  private static readonly CRITERION_REVIEW_STATUSES = [
    'PENDING',
    'APPROVED',
    'REJECTED',
    'NEEDS_SUPPLEMENT',
    'NOT_SUBMITTED',
  ];

  private static escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  private static encodePageCursor(payload: { v: unknown; id: string }): string {
    return Buffer.from(JSON.stringify(payload)).toString('base64url');
  }

  private static decodePageCursor(cursor: string): { v: unknown; id: string } | null {
    try {
      const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as {
        v?: unknown;
        id?: unknown;
      };
      if (!parsed || typeof parsed.id !== 'string' || !('v' in parsed)) {
        return null;
      }
      return { v: parsed.v, id: parsed.id };
    } catch {
      return null;
    }
  }

  /**
   * Chuẩn hóa mã tiêu chí từ query: uppercase + whitelist ký tự để không bao
   * giờ lọt regex/NoSQL injection xuống MongoDB. Không hợp lệ thì bỏ lọc.
   */
  private static normalizeCriterionCode(value: unknown): string | null {
    const raw = typeof value === 'string' ? value.trim().toUpperCase() : '';
    return /^[A-Z0-9_-]{1,64}$/.test(raw) ? raw : null;
  }

  /**
   * Scope filter theo chương trình/đợt/quyền truy cập, dùng chung cho list và
   * stats. Trả về null khi phạm vi yêu cầu nằm ngoài quyền (caller quy về
   * tập rỗng) để không lộ sự tồn tại của đợt/chương trình khác.
   */
  private async buildReviewerScopedFilter(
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
  private async resolveCriterionCandidates(
    coarseFilter: Record<string, any>,
    criterionCode: string,
    options: { allowedStatuses?: Set<string> | null; submittedOnly?: boolean } = {},
  ): Promise<{
    entries: Array<{
      id: string;
      studentId: string;
      submittedAt: Date | null;
      status: string;
      score: number;
      hasSubmission: boolean;
      fileCount: number;
      attributes: Record<string, unknown>;
    }>;
    scoreByAppId: Map<string, { status: string; score: number; hasSubmission: boolean }>;
  }> {
    const entries: Array<{
      id: string;
      studentId: string;
      submittedAt: Date | null;
      status: string;
      score: number;
      hasSubmission: boolean;
      fileCount: number;
      attributes: Record<string, unknown>;
    }> = [];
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

  async listApplicationsForReviewer(
    user: AuthUser,
    query: {
      programId?: string;
      cycleId?: string;
      status?: string;
      q?: string;
      submissionMethod?: string;
      sortBy?: string;
      order?: string;
      limit?: number;
      cursor?: string;
      decisionGroup?: string;
      criterionCode?: string;
      criterionStatus?: string;
    },
  ): Promise<any[] | { items: any[]; nextCursor: string | null; hasMore: boolean; total: number }> {
    const hasAdminRole = ADMIN_ROLE_CODES.some((r) => user.roleCodes.includes(r));

    if (!hasAdminRole) {
      throw new ForbiddenException('Bạn không có quyền xem danh sách hồ sơ.');
    }

    const filter: Record<string, any> = {};
    if (query.cycleId) {
      filter.evaluationCycleId = query.cycleId;
    }
    if (query.status === 'DRAFT') {
      return [];
    }
    // Tab "Chờ duyệt" / "Đã duyệt": nhóm theo tập trạng thái đã quyết định.
    // Ưu tiên decisionGroup khi client gửi; ngược lại giữ hành vi cũ.
    const decided = AchievementsService.DECIDED_APPLICATION_STATUSES;
    if (query.decisionGroup === 'DECIDED') {
      filter.status = { $in: decided };
    } else if (query.decisionGroup === 'PENDING') {
      filter.status = { $nin: [...decided, 'DRAFT'] };
    } else if (query.status) {
      filter.status = query.status;
    } else {
      filter.status = { $ne: 'DRAFT' };
    }

    if (query.submissionMethod === 'ONLINE' || query.submissionMethod === 'PAPER') {
      filter.submissionMethod = query.submissionMethod;
    }

    // Tìm kiếm theo tên / MSSV / studentId: bước 1 resolve ra studentIds
    // từ collection users (có index name/institutionalCode), bước 2 mới
    // lọc applications — tránh regex scan toàn bộ bảng applications.
    const searchText = query.q?.trim() ?? '';
    if (searchText) {
      const safe = AchievementsService.escapeRegExp(searchText.slice(0, 100));
      // Chỉ match _id khi từ khóa đúng dạng ObjectId, tránh CastError khi
      // người dùng gõ tên/MSSV tự do.
      const userOrConditions: Array<Record<string, unknown>> = [
        { name: { $regex: safe, $options: 'i' } },
        { institutionalCode: { $regex: safe, $options: 'i' } },
      ];
      if (/^[0-9a-fA-F]{24}$/.test(searchText)) {
        userOrConditions.push({ _id: searchText });
      }
      const matchedUsers = await this.authUserModel
        .find({ $or: userOrConditions })
        .select({ _id: 1 })
        .limit(200)
        .lean()
        .exec();
      const matchedIds = matchedUsers.map((u: any) => String(u._id));
      filter.$and = [
        {
          $or: [{ studentId: { $in: matchedIds } }, { studentId: { $regex: safe, $options: 'i' } }],
        },
      ];
    }

    // Scope theo chương trình/đợt/quyền truy cập (dùng chung với stats).
    const scopedFilter = await this.buildReviewerScopedFilter(user, query);
    if (!scopedFilter) {
      return [];
    }
    Object.assign(filter, scopedFilter);

    // Lọc theo từng tiêu chí hoàn toàn ở server: chuẩn hóa + whitelist input,
    // resolve tập hồ sơ khớp qua collection links (có index) rồi giao với
    // filter DB thô bên trên bằng _id $in — frontend không bao giờ tải full
    // danh sách về filter()/sort() ở client.
    const criterionCode = AchievementsService.normalizeCriterionCode(query.criterionCode);
    const criterionStatus = AchievementsService.CRITERION_REVIEW_STATUSES.includes(
      query.criterionStatus ?? '',
    )
      ? (query.criterionStatus as string)
      : null;

    // Server-side filter + sort + keyset (cursor) pagination: frontend chỉ gửi
    // filter/sort/pagination lên API, database dùng index để lọc/sort và chỉ
    // trả về một trang (20–100 records). Sort luôn kèm _id tie-breaker để
    // record không bị trùng/mất giữa các trang khi nhiều hồ sơ cùng giá trị.
    const sortBy =
      query.sortBy === 'totalScore' || query.sortBy === 'name' || query.sortBy === 'status'
        ? query.sortBy
        : query.sortBy === 'criterionScore' && criterionCode
          ? 'criterionScore'
          : 'submittedAt';
    const order =
      query.order === 'asc' || query.order === 'desc'
        ? query.order
        : sortBy === 'name'
          ? 'asc'
          : 'desc';
    const dir = order === 'asc' ? 1 : -1;
    const limitParam =
      query.limit === undefined
        ? undefined
        : Math.min(Math.max(Math.floor(Number(query.limit)), 1), 100);
    const paginated = limitParam !== undefined || query.cursor !== undefined;
    const limit = limitParam ?? 20;

    // Giao tập hồ sơ khớp tiêu chí (đã resolve ở server) vào filter DB để
    // mọi nhánh sort/pagination bên dưới (name/totalScore/submittedAt) đều
    // chỉ làm việc trên tập đã lọc, đúng tổng số (total) đã lọc.
    let criterionScores: Map<
      string,
      { status: string; score: number; hasSubmission: boolean }
    > | null = null;
    let criterionDetailsByAppId: Map<
      string,
      { attributes: Record<string, unknown>; fileCount: number }
    > | null = null;
    if (criterionCode) {
      // Lọc theo tiêu chí nghĩa là chỉ lấy hồ sơ ĐÃ NỘP tiêu chí đó (ẩn hồ
      // sơ chưa nộp), trừ khi client lọc tường minh NOT_SUBMITTED. Khi không
      // truyền criterionStatus, mặc định submittedOnly để danh sách đúng kỳ
      // vọng (không hiện sinh viên chưa nộp tiêu chí đang lọc).
      const resolved = await this.resolveCriterionCandidates(filter, criterionCode, {
        allowedStatuses: criterionStatus ? new Set([criterionStatus]) : null,
        submittedOnly: !criterionStatus,
      });
      criterionScores = resolved.scoreByAppId;
      criterionDetailsByAppId = new Map(
        resolved.entries.map((entry) => [
          entry.id,
          { attributes: entry.attributes, fileCount: entry.fileCount },
        ]),
      );
      const matchedIds = resolved.entries.map((entry) => entry.id);
      if (matchedIds.length === 0) {
        return paginated ? { hasMore: false, items: [], nextCursor: null, total: 0 } : [];
      }
      filter._id = { $in: matchedIds };
    }

    let applications: any[] = [];
    let pagination: { nextCursor: string | null; hasMore: boolean; total: number } | null = null;

    if (sortBy === 'criterionScore' && criterionCode && criterionScores) {
      // Điểm từng tiêu chí là giá trị tính toán (auto/manual) nên không sort
      // bằng DB index được: sort ở server trên tập candidate đã lọc thô bằng
      // DB, cắt đúng 1 trang theo keyset (score, _id), FE chỉ nhận 1 trang.
      const scored = [...criterionScores.entries()].map(([id, state]) => ({
        id,
        score: state.score,
      }));
      const compareScored = (a: { id: string; score: number }, b: { id: string; score: number }) =>
        (order === 'asc' ? a.score - b.score : b.score - a.score) ||
        (order === 'asc' ? a.id.localeCompare(b.id) : b.id.localeCompare(a.id));
      const sorted = scored.sort(compareScored);
      let start = 0;
      if (query.cursor) {
        const decoded = AchievementsService.decodePageCursor(query.cursor);
        if (decoded) {
          const cursorScore = Number(decoded.v);
          if (!Number.isNaN(cursorScore)) {
            const found = sorted.findIndex((candidate) => {
              const compared =
                (order === 'asc' ? candidate.score - cursorScore : cursorScore - candidate.score) ||
                (order === 'asc'
                  ? candidate.id.localeCompare(decoded.id)
                  : decoded.id.localeCompare(candidate.id));
              return compared > 0;
            });
            start = found === -1 ? sorted.length : found;
          }
        }
      }
      const total = sorted.length;
      const window = paginated ? sorted.slice(start, start + limit + 1) : sorted.slice(start);
      const hasMore = paginated && window.length > limit;
      const pageSlice = hasMore ? window.slice(0, limit) : window;
      const pageIds = pageSlice.map((candidate) => candidate.id);
      const docs =
        pageIds.length > 0
          ? await this.applicationModel
              .find({ _id: { $in: pageIds } })
              .lean()
              .exec()
          : [];
      const docById = new Map(docs.map((doc: any) => [String(doc._id), doc]));
      applications = pageIds
        .map((id: string) => docById.get(String(id)))
        .filter((doc): doc is Record<string, unknown> => Boolean(doc));
      if (paginated) {
        const last = pageSlice.length > 0 ? pageSlice[pageSlice.length - 1] : null;
        pagination = {
          hasMore,
          nextCursor:
            hasMore && last
              ? AchievementsService.encodePageCursor({ id: last.id, v: last.score })
              : null,
          total,
        };
      }
    } else if (sortBy === 'name') {
      // Tên sinh viên nằm ở collection users nên sort bằng 1 query nhẹ
      // (_id + studentId) + 1 query users, sort trong memory rồi cắt trang —
      // vẫn là server-side (client không tải toàn bộ chi tiết).
      const candidates = await this.applicationModel
        .find(filter)
        .select({ _id: 1, studentId: 1 })
        .lean()
        .exec();
      const uniqueStudentIds = [...new Set(candidates.map((c: any) => String(c.studentId)))];
      const nameUsers =
        uniqueStudentIds.length > 0
          ? await this.authUserModel
              .find({ _id: { $in: uniqueStudentIds } })
              .select({ _id: 1, name: 1 })
              .lean()
              .exec()
          : [];
      const nameByStudent = new Map(
        nameUsers.map((u: any) => [String(u._id), String(u.name ?? '')]),
      );
      // Tên người Việt: sắp theo tên gọi (từ cuối), rồi họ tên đầy đủ, cuối
      // cùng _id tie-breaker — đồng bộ với comparator phía client để thứ tự
      // ổn định khi client sort lại trên các trang đã tải.
      const givenOf = (fullName: string): string => fullName.trim().split(/\s+/).pop() ?? '';
      const compareCandidateNames = (
        nameA: string,
        nameB: string,
        idA: string,
        idB: string,
      ): number =>
        givenOf(nameA).localeCompare(givenOf(nameB), 'vi') ||
        nameA.localeCompare(nameB, 'vi') ||
        idA.localeCompare(idB);
      const sorted = [...candidates].sort((a: any, b: any) => {
        const compared = compareCandidateNames(
          nameByStudent.get(String(a.studentId)) ?? '',
          nameByStudent.get(String(b.studentId)) ?? '',
          String(a._id),
          String(b._id),
        );
        return order === 'asc' ? compared : -compared;
      });
      let start = 0;
      if (query.cursor) {
        const decoded = AchievementsService.decodePageCursor(query.cursor);
        if (decoded) {
          const found = sorted.findIndex((c: any) => {
            const candidateName = nameByStudent.get(String(c.studentId)) ?? '';
            const compared = compareCandidateNames(
              candidateName,
              String(decoded.v),
              String(c._id),
              decoded.id,
            );
            return order === 'asc' ? compared > 0 : compared < 0;
          });
          start = found === -1 ? sorted.length : found;
        }
      }
      const total = sorted.length;
      const window = paginated ? sorted.slice(start, start + limit + 1) : sorted.slice(start);
      const hasMore = paginated && window.length > limit;
      const pageSlice = hasMore ? window.slice(0, limit) : window;
      const pageIds = pageSlice.map((c: any) => c._id);
      const docs =
        pageIds.length > 0
          ? await this.applicationModel
              .find({ _id: { $in: pageIds } })
              .lean()
              .exec()
          : [];
      const docById = new Map(docs.map((d: any) => [String(d._id), d]));
      applications = pageIds
        .map((id: unknown) => docById.get(String(id)))
        .filter((d): d is Record<string, unknown> => Boolean(d));
      if (paginated) {
        const last = pageSlice.length > 0 ? pageSlice[pageSlice.length - 1] : null;
        pagination = {
          hasMore,
          nextCursor:
            hasMore && last
              ? AchievementsService.encodePageCursor({
                  id: String((last as any)._id),
                  v: nameByStudent.get(String((last as any).studentId)) ?? '',
                })
              : null,
          total,
        };
      }
    } else {
      const sortField =
        sortBy === 'totalScore' ? 'totalScore' : sortBy === 'status' ? 'status' : 'submittedAt';
      const sortSpec: Record<string, 1 | -1> = { [sortField]: dir, _id: dir };
      const pageFilter: Record<string, any> = { ...filter };
      if (query.cursor) {
        const decoded = AchievementsService.decodePageCursor(query.cursor);
        if (decoded) {
          let cursorValue: unknown = decoded.v;
          if (sortField === 'submittedAt') {
            cursorValue = decoded.v ? new Date(String(decoded.v)) : null;
          }
          if (sortField === 'totalScore') {
            cursorValue = Types.Decimal128.fromString(String(decoded.v ?? '0'));
          }
          if (sortField === 'status') {
            cursorValue = String(decoded.v ?? '');
          }
          const operator = dir === 1 ? '$gt' : '$lt';
          pageFilter.$and = [
            ...(pageFilter.$and ?? []),
            {
              $or: [
                { [sortField]: { [operator]: cursorValue } },
                { [sortField]: cursorValue, _id: { [operator]: decoded.id } },
              ],
            },
          ];
        }
      }
      if (!paginated) {
        applications = await this.applicationModel.find(pageFilter).sort(sortSpec).lean().exec();
      } else {
        const docs = await this.applicationModel
          .find(pageFilter)
          .sort(sortSpec)
          .limit(limit + 1)
          .lean()
          .exec();
        const hasMore = docs.length > limit;
        const page = hasMore ? docs.slice(0, limit) : docs;
        applications = page;
        const total = await this.applicationModel.countDocuments(filter).exec();
        const last = page.length > 0 ? page[page.length - 1] : null;
        let nextCursor: string | null = null;
        if (hasMore && last) {
          const rawValue = (last as any)[sortField];
          const value =
            sortField === 'submittedAt'
              ? rawValue
                ? new Date(rawValue).toISOString()
                : null
              : sortField === 'status'
                ? String(rawValue ?? '')
                : Number(rawValue?.toString?.() ?? rawValue ?? 0);
          nextCursor = AchievementsService.encodePageCursor({
            id: String((last as any)._id),
            v: value,
          });
        }
        pagination = { hasMore, nextCursor, total };
      }
    }

    const resultList: any[] = [];

    // Batch load sinh viên 1 lần (fix N+1: trước đây mỗi hồ sơ 1 query).
    const pageStudentIds = compactIdStrings(applications.map((app: any) => app.studentId));
    const pageStudents =
      pageStudentIds.length > 0
        ? await this.authUserModel
            .find({ _id: { $in: pageStudentIds } })
            .lean()
            .exec()
        : [];
    const studentById = new Map(pageStudents.map((s: any) => [String(s._id), s]));

    const cyclesCache = new Map<string, any>();
    const programsCache = new Map<string, any>();
    const facultiesCache = new Map<string, any>();

    // Pre-warm cycles/programs/faculties bằng 3 query $in thay vì N query.
    if (applications.length > 0) {
      const cycleIds = compactIdStrings(applications.map((app: any) => app.evaluationCycleId));
      const cycles = await this.evaluationCycleModel
        .find({ _id: { $in: cycleIds } })
        .lean()
        .exec();
      for (const cycle of cycles) {
        cyclesCache.set(String((cycle as any)._id), cycle);
      }
      const programIds = compactIdStrings(cycles.map((cycle: any) => cycle.programId));
      if (programIds.length > 0) {
        const programs = await this.programModel
          .find({ _id: { $in: programIds } })
          .lean()
          .exec();
        for (const program of programs) {
          programsCache.set(String((program as any)._id), program);
        }
        const facultyIds = compactIdStrings(programs.map((program: any) => program.facultyId));
        if (facultyIds.length > 0) {
          const faculties = await this.facultyModel
            .find({ _id: { $in: facultyIds } })
            .lean()
            .exec();
          for (const faculty of faculties) {
            facultiesCache.set(String((faculty as any)._id), faculty);
          }
        }
      }
    }

    // Minh chứng của toàn bộ hồ sơ trong danh sách (1 query duy nhất) để tính
    // lại tổng điểm tự động cho các hồ sơ nộp trước khi hệ thống lưu điểm lúc
    // nộp (stored totalScore = 0). Chỉ đọc, không ghi.
    const linksByApplication = new Map<string, any[]>();
    const unmigratedAppIds: string[] = [];
    for (const app of applications) {
      if (isApplicationAchievementsMigrated(app)) {
        linksByApplication.set(String(app._id), (app.attachedAchievements ?? []) as any[]);
      } else {
        unmigratedAppIds.push(String(app._id));
      }
    }
    if (unmigratedAppIds.length > 0) {
      const allLinks = await this.applicationAchievementModel
        .find({ applicationId: { $in: unmigratedAppIds } })
        .lean()
        .exec();
      for (const link of allLinks) {
        const key = String(link.applicationId);
        const bucket = linksByApplication.get(key);
        if (bucket) {
          bucket.push(link);
        } else {
          linksByApplication.set(key, [link]);
        }
      }
    }
    const criteriaByVersion = new Map<string, any[]>();

    // Sinh viên nào đã vào lớp (enrollment ACTIVE + có classId) — gom theo chương trình để
    // gắn nhãn "Đã vào lớp" mà không cần N+1 query.
    // Bỏ khỏi lớp chỉ set classId=null (giữ ACTIVE) nên phải lọc classId ở đây.
    const enrolledKeys = new Set<string>();
    if (applications.length > 0) {
      const programByCycle = new Map<string, string>();
      const missingCycleIds: string[] = [];
      for (const app of applications) {
        const cId = String(app.evaluationCycleId);
        const cached = cyclesCache.get(cId);
        if (cached?.programId) {
          programByCycle.set(cId, String(cached.programId));
        } else if (!cached && !missingCycleIds.includes(cId)) {
          missingCycleIds.push(cId);
        }
      }
      if (missingCycleIds.length > 0) {
        const fetchedCycles = await this.evaluationCycleModel
          .find({ _id: { $in: missingCycleIds } })
          .select({ programId: 1 })
          .lean()
          .exec();
        for (const item of fetchedCycles) {
          programByCycle.set(String((item as any)._id), String((item as any).programId));
        }
      }
      const studentIdsByProgram = new Map<string, Set<string>>();
      for (const app of applications) {
        const programId = programByCycle.get(String(app.evaluationCycleId));
        if (!programId || !app.studentId) {
          continue;
        }
        let bucket = studentIdsByProgram.get(programId);
        if (!bucket) {
          bucket = new Set<string>();
          studentIdsByProgram.set(programId, bucket);
        }
        bucket.add(String(app.studentId));
      }

      const orConditions = Array.from(studentIdsByProgram.entries()).map(
        ([programId, studentIds]) => ({
          programId,
          studentId: { $in: Array.from(studentIds) },
        }),
      );

      if (
        this.programEnrollmentModel &&
        typeof this.programEnrollmentModel.find === 'function' &&
        orConditions.length > 0
      ) {
        const actives = await this.programEnrollmentModel
          .find(
            orConditions.length === 1
              ? { status: 'ACTIVE', ...orConditions[0] }
              : { status: 'ACTIVE', $or: orConditions },
          )
          .select({ classId: 1, programId: 1, studentId: 1 })
          .lean()
          .exec();
        for (const enrollment of actives) {
          if (!enrollment.classId) {
            continue;
          }
          enrolledKeys.add(`${String(enrollment.programId)}:::${String(enrollment.studentId)}`);
        }
      }
    }

    for (const app of applications) {
      const student = studentById.get(String(app.studentId));

      let cycle = cyclesCache.get(app.evaluationCycleId);
      if (!cycle) {
        cycle = await this.evaluationCycleModel.findById(app.evaluationCycleId).exec();
        if (cycle) {
          cyclesCache.set(app.evaluationCycleId, cycle);
        }
      }

      let program: any = null;
      let faculty: any = null;
      if (cycle?.programId) {
        program = programsCache.get(cycle.programId);
        if (!program) {
          program = await this.programModel.findById(cycle.programId).exec();
          if (program) {
            programsCache.set(cycle.programId, program);
          }
        }
        if (program?.facultyId) {
          faculty = facultiesCache.get(program.facultyId);
          if (!faculty) {
            faculty = await this.facultyModel.findById(program.facultyId).exec();
            if (faculty) {
              facultiesCache.set(program.facultyId, faculty);
            }
          }
        }
      }

      // Hồ sơ chưa từng được chấm thủ công (stored total = 0, không có dòng
      // điểm thủ công) thì tính lại tổng điểm tự động ngay lúc đọc để cột
      // HỆ THỐNG CHẤM hiển thị đúng. Hồ sơ đã có điểm thủ công/quyết định thì
      // giữ nguyên điểm đã lưu.
      let displayTotalScore = fromDecimal128(app.totalScore as never);
      const storedBreakdown = Array.isArray(app.scoreBreakdown) ? app.scoreBreakdown : [];
      const hasManualScore = storedBreakdown.some((row: any) => row.isAutoScored === false);
      if (!hasManualScore && !(displayTotalScore > 0) && cycle?.scoringRuleSetVersionId) {
        const versionKey = String(cycle.scoringRuleSetVersionId);
        let versionCriteria = criteriaByVersion.get(versionKey);
        if (!versionCriteria) {
          versionCriteria = await this.criterionModel
            .find({ scoringRuleSetVersionId: cycle.scoringRuleSetVersionId })
            .lean()
            .exec();
          criteriaByVersion.set(versionKey, versionCriteria);
        }
        const appLinks = linksByApplication.get(String(app._id)) ?? [];
        if (appLinks.length > 0 && versionCriteria.length > 0) {
          let liveTotal = 0;
          for (const criterion of versionCriteria) {
            const matches = appLinks.filter((link) => link.criterionCode === criterion.code);
            liveTotal += Number(scoreCriterion(criterion as any, matches as any).score) || 0;
          }
          displayTotalScore = Math.round(liveTotal * 100) / 100;
        }
      }

      const resolvedProgramId = String(program?._id ?? cycle?.programId ?? '');
      const criterionState =
        criterionCode && criterionScores ? criterionScores.get(String(app._id)) : undefined;
      const criterionDetails =
        criterionCode && criterionDetailsByAppId
          ? criterionDetailsByAppId.get(String(app._id))
          : undefined;
      resultList.push({
        id: app._id,
        enrolled: enrolledKeys.has(`${resolvedProgramId}:::${String(app.studentId)}`),
        ...(criterionCode
          ? {
              criterionCode,
              criterionScore: criterionState?.score ?? 0,
              criterionStatus: criterionState?.status ?? 'NOT_SUBMITTED',
              criterionHasSubmission: criterionState?.hasSubmission ?? false,
              criterionAttributes: criterionDetails?.attributes ?? {},
              criterionFileCount: criterionDetails?.fileCount ?? 0,
            }
          : {}),
        studentId: app.studentId,
        studentName:
          student?.name ??
          (app.applicationForm as any)?.fullName ??
          (app.studentProfileSnapshot as any)?.fullName ??
          (app.studentProfileSnapshot as any)?.name ??
          'Sinh viên',
        studentCode:
          student?.institutionalCode ??
          (app.applicationForm as any)?.studentCode ??
          (app.studentProfileSnapshot as any)?.studentCode ??
          (app.studentProfileSnapshot as any)?.institutionalCode ??
          '—',
        cycleId: app.evaluationCycleId,
        cycleName: cycle?.name ?? 'Đợt xét tuyển KSTN',
        cycleStatus: cycle?.status ?? null,
        academicYear: cycle?.academicYear ?? null,
        programId: program?._id ?? cycle?.programId ?? null,
        programName: program?.name ?? 'Chương trình KSTN',
        programCode: program?.code ?? '',
        facultyId: faculty?._id ?? program?.facultyId ?? null,
        facultyName: faculty?.name ?? 'Khoa đào tạo',
        status: app.status,
        outcomeStatus: app.outcomeStatus ?? null,
        totalScore: displayTotalScore,
        rank: app.rank,
        requiresCriteriaResubmission: app.requiresCriteriaResubmission === true,
        submittedAt: app.submittedAt?.toISOString() ?? null,
        resubmitCount: app.resubmitCount ?? 0,
        lastResubmittedAt: app.lastResubmittedAt?.toISOString() ?? null,
        updatedAt: app.updatedAt?.toISOString() ?? null,
      });
    }
    if (pagination) {
      return {
        hasMore: pagination.hasMore,
        items: resultList,
        nextCursor: pagination.nextCursor,
        total: pagination.total,
      };
    }
    return resultList;
  }

  /**
   * Thống kê nhẹ số lượng hồ sơ cho dashboard: chỉ chạy count/group trên DB
   * (dùng index sẵn có), không tải danh sách hồ sơ về client.
   */
  async getReviewerApplicationStats(
    user: AuthUser,
    query: { programId?: string; cycleId?: string },
  ): Promise<{
    total: number;
    byStatus: Record<string, number>;
    byCycle: Array<{ cycleId: string; count: number }>;
  }> {
    const empty = { byCycle: [], byStatus: {}, total: 0 };
    const hasAdminRole = ADMIN_ROLE_CODES.some((r) => user.roleCodes.includes(r));
    if (!hasAdminRole) {
      throw new ForbiddenException('Bạn không có quyền xem thống kê hồ sơ.');
    }
    const scopedFilter = await this.buildReviewerScopedFilter(user, query);
    if (!scopedFilter) {
      return empty;
    }
    const baseFilter: Record<string, any> = { ...scopedFilter, status: { $ne: 'DRAFT' } };
    const [total, statusGroups, cycleGroups] = await Promise.all([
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
    ]);
    const byStatus: Record<string, number> = {};
    for (const group of statusGroups as Array<{ _id: string; count: number }>) {
      byStatus[String(group._id)] = Number(group.count) || 0;
    }
    const byCycle = (cycleGroups as Array<{ _id: string; count: number }>).map((group) => ({
      count: Number(group.count) || 0,
      cycleId: String(group._id),
    }));
    return { byCycle, byStatus, total: Number(total) || 0 };
  }

  private async assertAchievementLinkedApplicationsWritable(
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

  async getApplicationDetails(user: AuthUser, id: string): Promise<any> {
    const isSystemAdmin =
      user.roleCodes?.includes('SYSTEM_ADMINISTRATOR') ||
      user.roleCodes?.includes('SCHOOL_LEADERSHIP') ||
      user.roleCodes?.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE');
    const hasAdminRole = ADMIN_ROLE_CODES.some((r) => user.roleCodes?.includes(r));

    if (!hasAdminRole) {
      throw new ForbiddenException('Bạn không có quyền xem chi tiết hồ sơ.');
    }

    const app = await this.applicationModel.findById(id).exec();
    if (!app) {
      throw new NotFoundException('Không tìm thấy hồ sơ.');
    }

    if (app.status === 'DRAFT') {
      throw new NotFoundException('Hồ sơ không tồn tại.');
    }

    let scopedCycle: any = null;
    if (!isSystemAdmin) {
      scopedCycle = await this.evaluationCycleModel.findById(app.evaluationCycleId).exec();
      if (!scopedCycle || !(await this.canReviewProgram(user, scopedCycle.programId))) {
        throw new ForbiddenException('Bạn không có quyền truy cập hồ sơ này.');
      }
    }

    const student = await this.authUserModel.findById(app.studentId).exec();
    const achievements = isApplicationAchievementsMigrated(app)
      ? ([...(app.attachedAchievements ?? [])] as any[])
      : await this.applicationAchievementModel.find({ applicationId: id }).exec();
    const cycle =
      scopedCycle ?? (await this.evaluationCycleModel.findById(app.evaluationCycleId).exec());
    let criteria: any[] = [];
    if (cycle?.scoringRuleSetVersionId) {
      criteria = await this.criterionModel
        .find({ scoringRuleSetVersionId: cycle.scoringRuleSetVersionId })
        .sort({ code: 1 })
        .lean()
        .exec();
    }
    const achievementTypeIds = achievements
      .map((achievement) => (achievement.achievementSnapshot as any)?.achievementTypeId)
      .filter(Boolean);
    const types = await this.achievementTypeModel
      .find({ _id: { $in: achievementTypeIds } })
      .lean()
      .exec();
    const typeMap = new Map(types.map((type) => [type._id.toString(), type]));

    // Hồ sơ chưa có điểm thủ công/quyết định đã lưu nhưng stored totalScore = 0
    // (nộp trước khi hệ thống tự lưu điểm lúc nộp) thì tính lại live giống list view,
    // tránh sidebar hiển thị 0đ trong khi computedBreakdown có điểm.
    const storedBreakdown = Array.isArray(app.scoreBreakdown) ? app.scoreBreakdown : [];
    const hasManualScore = storedBreakdown.some((row: any) => row.isAutoScored === false);
    const storedTotal = fromDecimal128(app.totalScore as never);
    const computedBreakdown: any[] = cycle?.scoringRuleSetVersionId
      ? await this.calculateCriterionScores(id, cycle.scoringRuleSetVersionId, 'PREVIEW', {
          app,
          criteria,
          achievements,
        })
      : [];
    let displayTotalScore = storedTotal;
    if (!hasManualScore && !(storedTotal > 0) && computedBreakdown.length > 0) {
      const liveTotal = computedBreakdown.reduce((sum, row) => sum + (Number(row?.score) || 0), 0);
      displayTotalScore = Math.round(liveTotal * 100) / 100;
    }

    // Hành động cán bộ được phép + thao tác hoàn tác được, do backend suy ra
    // để giao diện không tự suy đoán (kể cả khi đợt đã hết hạn/ENDED).
    const undoableTransitionDoc = await this.getUndoableTransition(id);
    const allowedActions: ApplicationAllowedAction[] = allowedActionsForApplication({
      cycleType: cycle?.type ?? '',
      hasUndoableTransition: Boolean(undoableTransitionDoc),
      status: app.status,
      outcomeStatus: app.outcomeStatus ?? null,
    });

    return {
      id: app._id,
      studentId: app.studentId,
      applicationForm: app.applicationForm ?? null,
      studyPlan: app.studyPlan ?? null,
      applicationPdfFileId: app.applicationPdfFileId ?? null,
      studentName: student?.name ?? 'Sinh viên',
      studentCode: student?.institutionalCode ?? 'N/A',
      evaluationCycleId: app.evaluationCycleId,
      cycleName: cycle?.name ?? 'Đợt xét tuyển KSTN',
      cycleStatus: cycle?.status ?? null,
      cycleType: cycle?.type ?? null,
      status: app.status,
      outcomeStatus: app.outcomeStatus ?? null,
      allowedActions,
      undoableTransition: this.presentUndoableTransition(undoableTransitionDoc),
      totalScore: displayTotalScore,
      scoreBreakdown: app.scoreBreakdown ?? [],
      computedBreakdown,
      rank: app.rank,
      decisionReason: app.decisionReason ?? null,
      decisionEffect: app.decisionEffect ?? null,
      requiresCriteriaResubmission: app.requiresCriteriaResubmission === true,
      submittedAt: app.submittedAt?.toISOString() ?? null,
      submissionRevision: (app as any).submissionRevision ?? 0,
      reviewRevision: (app as any).reviewRevision ?? 0,
      resubmitCount: app.resubmitCount ?? 0,
      lastResubmittedAt: app.lastResubmittedAt?.toISOString() ?? null,
      updatedAt: app.updatedAt?.toISOString() ?? null,
      criteria: criteria.map((c) => ({
        id: c._id,
        code: c.code,
        name: c.name,
        description: c.description,
        maxScore: Number(c.maxScore?.toString?.() ?? c.maxScore ?? 10),
        weight: Number(c.weight?.toString?.() ?? c.weight ?? 1),
        isMandatory: c.isMandatory ?? false,
        inputSchema: c.inputSchema ?? [],
        scoring: c.scoring ?? { groups: [] },
      })),
      achievements: achievements.map((ach) => {
        const snap = (ach.achievementSnapshot || {}) as any;
        const typeInfo = typeMap.get(snap.achievementTypeId?.toString());
        return {
          id: ach._id,
          sourceAchievementId: ach.sourceAchievementId,
          criterionCode: ach.criterionCode,
          reviewStatus: ach.reviewStatus,
          reviewerComment: ach.reviewerComment ?? null,
          isResubmitted: (ach as any).isResubmitted === true,
          contentFingerprint: (ach as any).contentFingerprint ?? null,
          lastChangedSubmissionRevision: (ach as any).lastChangedSubmissionRevision ?? null,
          reviewedSubmissionRevision: (ach as any).reviewedSubmissionRevision ?? null,
          achievementTypeName: typeInfo?.name ?? snap.achievementTypeName ?? 'Thành tích',
          snapshot: {
            ...snap,
            achievementTypeName: typeInfo?.name ?? snap.achievementTypeName ?? 'Thành tích',
          },
        };
      }),
    };
  }

  async getCriteriaAppraisalForReviewer(
    user: AuthUser,
    cycleId: string,
    applicationIds?: string[],
    pageQuery?: {
      q?: string;
      reviewStatus?: string;
      sortBy?: string;
      order?: string;
      limit?: number;
      cursor?: string;
      criterionCode?: string;
    },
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
    if (!isSystemAdmin && !(await this.canReviewProgram(user, cycle.programId))) {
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
        applications = await this.resolveCriteriaAppraisalPage(cycleId, pageQuery ?? {}, (page) => {
          appraisalPage = page;
        });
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
          : this.currentAttemptsOf(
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
          computedScores = await this.calculateCriterionScores(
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

  /**
   * Resolve đúng 1 trang hồ sơ cho bảng thẩm định theo tiêu chí: lọc thô bằng
   * DB (đợt + trạng thái + tìm kiếm), resolve điểm/trạng thái từng hồ sơ ở
   * server, sort trong memory trên tập candidates rồi cắt keyset. Chỉ các hồ
   * sơ trong trang mới được chấm điểm chi tiết (calculateCriterionScores) ở
   * bước dựng rows — không bao giờ chấm + tải toàn bộ đợt về client.
   */
  private async resolveCriteriaAppraisalPage(
    cycleId: string,
    pageQuery: {
      q?: string;
      reviewStatus?: string;
      sortBy?: string;
      order?: string;
      limit?: number;
      cursor?: string;
      criterionCode?: string;
    },
    onPage: (page: {
      total: number;
      submittedTotal: number;
      cycleTotal: number;
      nextCursor: string | null;
      hasMore: boolean;
    }) => void,
  ): Promise<any[]> {
    const criterionCode = AchievementsService.normalizeCriterionCode(pageQuery.criterionCode);
    if (!criterionCode) {
      throw new BadRequestException({ code: 'CRITERION_CODE_INVALID' });
    }
    const reviewStatus = ['PENDING', 'APPROVED', 'REJECTED', 'NEEDS_SUPPLEMENT'].includes(
      pageQuery.reviewStatus ?? '',
    )
      ? (pageQuery.reviewStatus as string)
      : null;
    const rawSortBy = pageQuery.sortBy ?? 'score';
    const sortBy: string =
      rawSortBy === 'score' ||
      rawSortBy === 'name' ||
      rawSortBy === 'code' ||
      rawSortBy === 'status' ||
      rawSortBy === 'evidence' ||
      rawSortBy.startsWith('attr:')
        ? rawSortBy.startsWith('attr:')
          ? 'attr'
          : rawSortBy
        : 'score';
    const attrKey = sortBy === 'attr' ? rawSortBy.slice('attr:'.length) : '';
    const order = pageQuery.order === 'asc' ? 'asc' : 'desc';
    const dir = order === 'asc' ? 1 : -1;
    const limit =
      pageQuery.limit === undefined
        ? 50
        : Math.min(Math.max(Math.floor(Number(pageQuery.limit)), 1), 100);

    const coarseFilter: Record<string, any> = {
      evaluationCycleId: cycleId,
      status: { $ne: 'DRAFT' },
    };
    const searchText = pageQuery.q?.trim() ?? '';
    if (searchText) {
      const safe = AchievementsService.escapeRegExp(searchText.slice(0, 100));
      const userOrConditions: Array<Record<string, unknown>> = [
        { name: { $regex: safe, $options: 'i' } },
        { institutionalCode: { $regex: safe, $options: 'i' } },
      ];
      if (/^[0-9a-fA-F]{24}$/.test(searchText)) {
        userOrConditions.push({ _id: searchText });
      }
      const matchedUsers = await this.authUserModel
        .find({ $or: userOrConditions })
        .select({ _id: 1 })
        .limit(200)
        .lean()
        .exec();
      const matchedIds = matchedUsers.map((u: any) => String(u._id));
      coarseFilter.$and = [
        {
          $or: [{ studentId: { $in: matchedIds } }, { studentId: { $regex: safe, $options: 'i' } }],
        },
      ];
    }

    const resolved = await this.resolveCriterionCandidates(coarseFilter, criterionCode, {
      submittedOnly: true,
    });
    const submittedTotal = resolved.entries.length;
    const [cycleTotal, studentUsers] = await Promise.all([
      this.applicationModel
        .countDocuments({ evaluationCycleId: cycleId, status: { $ne: 'DRAFT' } })
        .exec(),
      resolved.entries.length > 0
        ? this.authUserModel
            .find({
              _id: { $in: [...new Set(resolved.entries.map((entry) => entry.studentId))] },
            })
            .select({ _id: 1, name: 1, institutionalCode: 1 })
            .lean()
            .exec()
        : Promise.resolve([]),
    ]);
    const userByStudent = new Map<string, any>(
      (studentUsers as any[]).map((u: any) => [String(u._id), u]),
    );

    const sortValueOf = (entry: (typeof resolved.entries)[number]): string | number => {
      switch (sortBy) {
        case 'name':
          return String(userByStudent.get(entry.studentId)?.name ?? '');
        case 'code':
          return String(userByStudent.get(entry.studentId)?.institutionalCode ?? '');
        case 'status':
          return entry.status;
        case 'evidence':
          return entry.fileCount;
        case 'attr': {
          const raw = entry.attributes[attrKey];
          if (typeof raw === 'number') {
            return raw;
          }
          const numeric = Number(raw);
          if (raw !== undefined && raw !== null && raw !== '' && !Number.isNaN(numeric)) {
            return numeric;
          }
          return String(raw ?? '');
        }
        case 'score':
        default:
          return entry.score;
      }
    };
    const compareValues = (a: string | number, b: string | number): number => {
      if (typeof a === 'number' && typeof b === 'number') {
        return a - b;
      }
      return String(a).localeCompare(String(b), 'vi', { numeric: true });
    };
    const filtered = reviewStatus
      ? resolved.entries.filter((entry) => entry.status === reviewStatus)
      : [...resolved.entries];
    const sorted = filtered.sort(
      (a, b) =>
        compareValues(sortValueOf(a), sortValueOf(b)) * dir ||
        (order === 'asc' ? a.id.localeCompare(b.id) : b.id.localeCompare(a.id)),
    );

    let start = 0;
    if (pageQuery.cursor) {
      const decoded = AchievementsService.decodePageCursor(pageQuery.cursor);
      if (decoded) {
        const isNumericSort = sortBy === 'score' || sortBy === 'evidence';
        const cursorValue: string | number = isNumericSort
          ? Number(decoded.v)
          : String(decoded.v ?? '');
        if (!isNumericSort || !Number.isNaN(cursorValue)) {
          const found = sorted.findIndex((entry) => {
            const compared =
              compareValues(sortValueOf(entry), cursorValue) * dir ||
              (order === 'asc'
                ? entry.id.localeCompare(decoded.id)
                : decoded.id.localeCompare(entry.id));
            return compared > 0;
          });
          start = found === -1 ? sorted.length : found;
        }
      }
    }
    const total = sorted.length;
    const window = sorted.slice(start, start + limit + 1);
    const hasMore = window.length > limit;
    const pageSlice = hasMore ? window.slice(0, limit) : window;
    const pageIds = pageSlice.map((entry) => entry.id);
    const docs =
      pageIds.length > 0
        ? await this.applicationModel
            .find({ _id: { $in: pageIds } })
            .lean()
            .exec()
        : [];
    const docById = new Map(docs.map((doc: any) => [String(doc._id), doc]));
    const pageDocs = pageIds
      .map((id) => docById.get(String(id)))
      .filter((doc): doc is Record<string, unknown> => Boolean(doc));
    const last = pageSlice.length > 0 ? pageSlice[pageSlice.length - 1] : null;
    onPage({
      cycleTotal: Number(cycleTotal) || 0,
      hasMore,
      nextCursor:
        hasMore && last
          ? AchievementsService.encodePageCursor({ id: last.id, v: sortValueOf(last) })
          : null,
      submittedTotal,
      total,
    });
    return pageDocs;
  }

  async updateSingleCriterionScore(
    user: AuthUser,
    applicationId: string,
    criterionCode: string,
    dto: { score?: number; isAutoScored: boolean },
  ): Promise<any> {
    const isSystemAdmin = user.roleCodes?.includes('SYSTEM_ADMINISTRATOR') ?? false;
    const isMajorHead = user.roleCodes?.includes('MAJOR_HEAD') ?? false;
    const isCoordinator = user.roleCodes?.includes('KSTN_PROGRAM_COORDINATOR') ?? false;

    if (!isSystemAdmin && !isMajorHead && !isCoordinator) {
      throw new ForbiddenException('Bạn không có quyền chấm điểm.');
    }

    const app = await this.applicationModel.findById(applicationId).exec();
    if (!app) {
      throw new NotFoundException('Không tìm thấy hồ sơ.');
    }
    const cycle = await this.evaluationCycleModel.findById(app.evaluationCycleId).exec();
    if (!cycle || !(await this.canReviewProgram(user, cycle.programId))) {
      throw new ForbiddenException('Bạn không có quyền chấm điểm hồ sơ này.');
    }
    this.assertReviewCanProceed(app, cycle);
    if (app.status !== 'PENDING') {
      throw new ConflictException({ code: 'APPLICATION_NOT_PENDING_REVIEW' });
    }

    let criteria: any[] = [];
    if (cycle.scoringRuleSetVersionId) {
      criteria = await this.criterionModel
        .find({ scoringRuleSetVersionId: cycle.scoringRuleSetVersionId })
        .lean()
        .exec();
    }

    let computedScores: any[] = [];
    if (cycle.scoringRuleSetVersionId) {
      try {
        computedScores = await this.calculateCriterionScores(
          applicationId,
          cycle.scoringRuleSetVersionId,
          'PREVIEW',
          { app, criteria },
        );
      } catch {
        computedScores = [];
      }
    }
    const computedMap = new Map<string, any>(computedScores.map((c) => [c.criterionCode, c]));

    const existingBreakdown = [...(app.scoreBreakdown || [])];
    const targetCriterion = criteria.find((c) => c.code === criterionCode);
    const critName = targetCriterion?.name || criterionCode;

    const autoScore = computedMap.get(criterionCode)?.score ?? 0;
    const finalScore = dto.isAutoScored ? autoScore : (dto.score ?? autoScore);

    const existingIdx = existingBreakdown.findIndex((b: any) => b.criterionCode === criterionCode);
    const computedRow = computedMap.get(criterionCode);
    const baseRow: CriterionScoreBreakdownRow = (existingIdx >= 0
      ? existingBreakdown[existingIdx]
      : computedRow) ?? {
      criterionId: targetCriterion?._id?.toString() ?? '',
      criterionCode,
      criterionName: critName,
      rawScore: finalScore,
      weight: Number(targetCriterion?.weight?.toString?.() ?? targetCriterion?.weight ?? 1),
      score: finalScore,
      maxScore: Number(targetCriterion?.maxScore?.toString?.() ?? targetCriterion?.maxScore ?? 10),
      maxWeightedScore: Number(
        targetCriterion?.maxScore?.toString?.() ?? targetCriterion?.maxScore ?? 10,
      ),
      isAutoScored: dto.isAutoScored,
      fellBack: false,
      disqualified: false,
      sourceAchievementId: null,
      details: [],
    };

    const updatedRow: CriterionScoreBreakdownRow = {
      ...baseRow,
      score: finalScore,
      rawScore: dto.isAutoScored ? (computedRow?.rawScore ?? finalScore) : finalScore,
      isAutoScored: dto.isAutoScored,
    };

    if (existingIdx >= 0) {
      existingBreakdown[existingIdx] = updatedRow;
    } else {
      existingBreakdown.push(updatedRow);
    }

    let newTotal = 0;
    for (const crit of criteria) {
      const breakdownRow = existingBreakdown.find((b: any) => b.criterionCode === crit.code);
      if (breakdownRow) {
        newTotal += Number(breakdownRow.score || 0);
      } else {
        newTotal += Number(computedMap.get(crit.code)?.score || 0);
      }
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.lockCycleReview(cycle._id, session);
        const updated = await this.applicationModel.updateOne(
          {
            _id: app._id,
            status: app.status,
            ...(app.updatedAt ? { updatedAt: app.updatedAt } : {}),
          },
          {
            $set: {
              scoreBreakdown: existingBreakdown,
              totalScore: toDecimal128(Math.round(newTotal * 100) / 100),
            },
          },
          { session },
        );
        if (updated.matchedCount !== 1) {
          throw new ConflictException({ code: 'APPLICATION_STATUS_CONFLICT' });
        }
      });
    } finally {
      await session.endSession();
    }

    return {
      applicationId: app._id,
      criterionCode,
      score: finalScore,
      isAutoScored: dto.isAutoScored,
      totalScore: Math.round(newTotal * 100) / 100,
      scoreBreakdown: existingBreakdown,
    };
  }

  async updateAchievementReviewStatus(
    user: AuthUser,
    id: string,
    achievementId: string,
    dto: ReviewAchievementDto & {
      status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'NEEDS_SUPPLEMENT';
      comment?: string;
    },
  ): Promise<any> {
    if (['REJECTED', 'NEEDS_SUPPLEMENT'].includes(dto.status) && !dto.comment?.trim()) {
      throw new BadRequestException({
        code: 'ACHIEVEMENT_REVIEW_REASON_REQUIRED',
        message: 'Vui lòng nhập lý do từ chối hoặc yêu cầu bổ sung.',
      });
    }
    const app = await this.applicationModel.findById(id).exec();
    if (!app) {
      throw new NotFoundException('Không tìm thấy hồ sơ.');
    }
    const cycle = await this.evaluationCycleModel.findById(app.evaluationCycleId).exec();
    if (!cycle || !(await this.canReviewProgram(user, cycle.programId))) {
      throw new ForbiddenException('Bạn không có quyền đánh giá hồ sơ này.');
    }
    this.assertReviewRevisionMatch(app as Record<string, any>, {
      expectedReviewRevision: dto.expectedReviewRevision,
      expectedSubmissionRevision: dto.expectedSubmissionRevision,
    });
    // Cho phép giảng viên chấm lại tiêu chí trên hồ sơ đã chốt (đồng bộ với
    // updateApplicationStatus vốn đã cho đổi trạng thái hồ sơ đã chốt). Mỗi lần
    // chấm lại vẫn ghi audit APPLICATION_ACHIEVEMENT_REVIEWED.
    this.assertReviewCanProceed(app, cycle, true);
    if (app.status !== 'PENDING') {
      throw new ConflictException({ code: 'APPLICATION_NOT_PENDING_REVIEW' });
    }

    let matchedAchs: any[];
    if (isApplicationAchievementsMigrated(app)) {
      matchedAchs = ((app.attachedAchievements ?? []) as any[]).filter(
        (a: any) => a._id === achievementId || a.sourceAchievementId === achievementId,
      );
    } else {
      matchedAchs = await this.applicationAchievementModel
        .find({
          applicationId: id,
          $or: [{ _id: achievementId }, { sourceAchievementId: achievementId }],
        })
        .exec();
    }
    if (matchedAchs.some((achievement) => achievement.reviewStatus === 'APPROVED')) {
      throw new ConflictException({ code: 'APPROVED_ACHIEVEMENT_IMMUTABLE' });
    }

    if (!matchedAchs || matchedAchs.length === 0) {
      throw new NotFoundException('Không tìm thấy thành tích trong hồ sơ.');
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.lockCycleReview(cycle._id, session);
        const currentApp = await this.applicationModel.findById(id).session(session).exec();
        if (!currentApp) {
          throw new NotFoundException('Không tìm thấy hồ sơ.');
        }
        // So revision client đã xem với revision hiện tại; không tự retry
        // quyết định trên bản mới. Ghi bằng điều kiện nguyên tử: nếu có người
        // khác (SV nộp lại / GV khác duyệt) thay đổi revision thì update bên
        // dưới khớp 0 dòng và báo 409.
        this.assertReviewRevisionMatch(currentApp as unknown as Record<string, any>, {
          expectedReviewRevision: dto.expectedReviewRevision,
          expectedSubmissionRevision: dto.expectedSubmissionRevision,
        });
        this.assertReviewCanProceed(currentApp, cycle, true);
        const seenSubmissionRevision = (currentApp as any).submissionRevision ?? 0;
        const seenReviewRevision = (currentApp as any).reviewRevision ?? 0;
        await this.applicationAchievementModel.updateMany(
          {
            applicationId: id,
            $or: [{ _id: achievementId }, { sourceAchievementId: achievementId }],
          },
          {
            $set: {
              reviewStatus: dto.status,
              reviewerComment: dto.comment || null,
            },
          },
          { session },
        );
        if (typeof this.applicationModel?.updateOne === 'function') {
          if (isApplicationAchievementsMigrated(currentApp)) {
            await this.applicationModel.updateOne(
              { _id: id },
              {
                $set: {
                  'attachedAchievements.$[elem].reviewStatus': dto.status,
                  'attachedAchievements.$[elem].reviewerComment': dto.comment || null,
                },
              },
              {
                arrayFilters: [
                  {
                    $or: [
                      { 'elem._id': achievementId },
                      { 'elem.sourceAchievementId': achievementId },
                    ],
                  },
                ],
                session,
              },
            );
          } else {
            // Unmigrated application: backfill attachedAchievements from legacy applicationAchievementModel
            const legacyQuery = this.applicationAchievementModel.find({ applicationId: id });
            if (typeof (legacyQuery as any).session === 'function') {
              (legacyQuery as any).session(session);
            }
            const legacyItems = ((await legacyQuery.exec()) || []) as any[];
            const attachedRows = legacyItems.map((item: any) => ({
              _id: String(item._id),
              sourceAchievementId: String(item.sourceAchievementId),
              criterionCode: String(item.criterionCode),
              achievementSnapshot: (item.achievementSnapshot ?? {}) as Record<string, unknown>,
              reviewStatus:
                item._id === achievementId || item.sourceAchievementId === achievementId
                  ? dto.status
                  : (item.reviewStatus ?? 'PENDING'),
              reviewerComment:
                item._id === achievementId || item.sourceAchievementId === achievementId
                  ? dto.comment || null
                  : (item.reviewerComment ?? null),
              createdAt: item.createdAt ? new Date(item.createdAt) : new Date(),
            }));
            await this.applicationModel.updateOne(
              { _id: id },
              {
                $set: {
                  attachedAchievements: attachedRows,
                  attachedAchievementsMigratedAt: new Date(),
                },
              },
              { session },
            );
          }
        }

        const reviewChanged = matchedAchs.some(
          (ach) =>
            ach.reviewStatus !== dto.status ||
            (ach.reviewerComment ?? null) !== (dto.comment || null),
        );
        if (reviewChanged) {
          const guarded = await this.applicationModel.updateOne(
            {
              _id: id,
              reviewRevision: seenReviewRevision,
              submissionRevision: seenSubmissionRevision,
            },
            { $inc: { reviewRevision: 1 } },
            { session },
          );
          if (guarded.matchedCount !== 1) {
            throw new ConflictException({
              code: APPLICATION_REVIEW_CHANGED,
              message: 'Hồ sơ vừa thay đổi. Vui lòng tải bản mới trước khi duyệt.',
            });
          }
        }

        for (const ach of matchedAchs) {
          await this.createSystemAdminReviewAudit(
            user,
            {
              action: 'APPLICATION_ACHIEVEMENT_REVIEWED',
              afterState: { reviewerComment: dto.comment || null, reviewStatus: dto.status },
              beforeState: { reviewerComment: ach.reviewerComment, reviewStatus: ach.reviewStatus },
              entityId: ach._id,
              entityType: 'APPLICATION_ACHIEVEMENT',
              metadata: {
                achievementId,
                applicationId: id,
                reviewRevision: seenReviewRevision + (reviewChanged ? 1 : 0),
                submissionRevision: seenSubmissionRevision,
              },
            },
            session,
          );
        }
      });
    } finally {
      await session.endSession();
    }

    return {
      achievementId,
      status: dto.status,
      comment: dto.comment || null,
      updatedCount: matchedAchs.length,
    };
  }

  /**
   * Guard chống ghi đè khi giảng viên duyệt/chốt trên bản cũ: so revision
   * client đã xem với revision hiện tại, trả 409 khi dữ liệu cũ.
   */
  private assertReviewRevisionMatch(
    application: Record<string, any>,
    expected: { expectedReviewRevision?: number; expectedSubmissionRevision?: number },
  ): void {
    const submissionRevision = application.submissionRevision ?? 0;
    const reviewRevision = application.reviewRevision ?? 0;
    if (
      expected.expectedSubmissionRevision !== undefined &&
      expected.expectedSubmissionRevision !== submissionRevision
    ) {
      throw new ConflictException({
        code: APPLICATION_SUBMISSION_CHANGED,
        message: 'Sinh viên đã cập nhật hồ sơ. Vui lòng tải bản mới trước khi tiếp tục duyệt.',
      });
    }
    if (
      expected.expectedReviewRevision !== undefined &&
      expected.expectedReviewRevision !== reviewRevision
    ) {
      throw new ConflictException({
        code: APPLICATION_REVIEW_CHANGED,
        message: 'Kết quả duyệt vừa thay đổi. Vui lòng tải bản mới trước khi tiếp tục.',
      });
    }
  }

  async updateApplicationStatus(
    user: AuthUser,
    id: string,
    dto: {
      status: ApplicationReviewDecision;
      reason?: string;
      decisionReason?: string;
      /** @deprecated Legacy alias, use `totalScore`. */
      score?: number;
      /** Canonical total score, service resolves `totalScore ?? score`. */
      totalScore?: number;
      scoreBreakdown?: ScoreBreakdownRowDto[];
      expectedSubmissionRevision?: number;
      expectedReviewRevision?: number;
    },
  ): Promise<any> {
    const app = await this.applicationModel.findById(id).exec();
    if (!app) {
      throw new NotFoundException('Không tìm thấy hồ sơ.');
    }
    if (app.outcomeStatus || isConfirmedApplicationStatus(app.status)) {
      throw new ConflictException({ code: 'APPLICATION_CONFIRMATION_MUST_BE_UNDONE_FIRST' });
    }

    const cycle = await this.evaluationCycleModel.findById(app.evaluationCycleId).exec();
    if (!cycle || !(await this.canReviewProgram(user, cycle.programId))) {
      throw new ForbiddenException('Bạn không có quyền cập nhật hồ sơ này.');
    }
    this.assertReviewRevisionMatch(app as unknown as Record<string, any>, {
      expectedReviewRevision: dto.expectedReviewRevision,
      expectedSubmissionRevision: dto.expectedSubmissionRevision,
    });
    this.assertReviewCanProceed(app, cycle, true);

    const decisionReason = (dto.decisionReason ?? dto.reason)?.trim() || null;
    if ((dto.status === 'REJECTED' || dto.status === 'NEEDS_SUPPLEMENT') && !decisionReason) {
      throw new BadRequestException({
        code: 'APPLICATION_DECISION_REASON_REQUIRED',
        message: 'Vui lòng nhập lý do cho quyết định không đạt hoặc yêu cầu bổ sung.',
      });
    }

    if (dto.status === 'APPROVED') {
      if (app.status === 'DRAFT') {
        throw new BadRequestException({
          code: 'APPLICATION_NOT_SUBMITTED',
          message: 'Không thể duyệt đạt hồ sơ chưa được nộp.',
        });
      }
      if (cycle?.scoringRuleSetVersionId) {
        const mandatoryCriteria = await this.criterionModel
          .find({ scoringRuleSetVersionId: cycle.scoringRuleSetVersionId, isMandatory: true })
          .lean()
          .exec();

        if (mandatoryCriteria.length > 0) {
          const achievements = isApplicationAchievementsMigrated(app)
            ? ((app.attachedAchievements ?? []) as any[])
            : await this.applicationAchievementModel.find({ applicationId: id }).lean().exec();

          for (const crit of mandatoryCriteria) {
            const matched = achievements.find((a) => a.criterionCode === crit.code);
            if (!matched) {
              throw new BadRequestException(
                `Không thể duyệt đạt hồ sơ: Tiêu chí bắt buộc "${crit.name}" chưa nộp minh chứng.`,
              );
            }
            if (matched.reviewStatus === 'REJECTED') {
              throw new BadRequestException(
                `Không thể duyệt đạt hồ sơ do tiêu chí bắt buộc "${crit.name}" không đạt.`,
              );
            }
            if (matched.reviewStatus === 'NEEDS_SUPPLEMENT') {
              throw new BadRequestException(
                `Không thể duyệt đạt hồ sơ do tiêu chí bắt buộc "${crit.name}" cần bổ sung minh chứng.`,
              );
            }
            if (matched.reviewStatus !== 'APPROVED') {
              throw new BadRequestException(
                `Không thể duyệt đạt hồ sơ: Tiêu chí bắt buộc "${crit.name}" chưa được thẩm định đạt.`,
              );
            }
          }
        }
      }
    }

    // Chỉ được từ chối cả hồ sơ khi có tiêu chí BẮT BUỘC không đạt (fail).
    // Tiêu chí tùy chọn không đạt chỉ bị trừ điểm (0đ ở FINAL), hồ sơ vẫn đạt.
    if (dto.status === 'REJECTED' && cycle?.scoringRuleSetVersionId) {
      const mandatoryCriteria = await this.criterionModel
        .find({ scoringRuleSetVersionId: cycle.scoringRuleSetVersionId, isMandatory: true })
        .lean()
        .exec();

      if (mandatoryCriteria.length > 0) {
        const achievements = await this.applicationAchievementModel
          .find({ applicationId: id })
          .lean()
          .exec();

        const hasMandatoryFailure = mandatoryCriteria.some((crit) => {
          const matched = achievements.find((a) => a.criterionCode === crit.code);
          return !matched || matched.reviewStatus !== 'APPROVED';
        });

        if (!hasMandatoryFailure) {
          throw new BadRequestException({
            code: 'REJECTED_REQUIRES_MANDATORY_FAILURE',
            message:
              'Chỉ được từ chối hồ sơ khi có tiêu chí bắt buộc không đạt. Tiêu chí tùy chọn không đạt chỉ bị trừ điểm.',
          });
        }
      }
    }

    let scoreBreakdown: Array<ScoreBreakdownRowDto | CriterionScoreBreakdownRow> = [];
    let decisionChanged = false;
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.lockCycleReview(cycle._id, session);
        const current = await this.applicationModel.findById(id).session(session).exec();
        if (!current) {
          throw new NotFoundException('Không tìm thấy hồ sơ.');
        }
        // Guard bản cũ: giảng viên tải revision 1, SV nộp revision 2 rồi GV
        // duyệt/chốt revision 1 phải bị 409 và không ghi quyết định.
        this.assertReviewRevisionMatch(current as unknown as Record<string, any>, {
          expectedReviewRevision: dto.expectedReviewRevision,
          expectedSubmissionRevision: dto.expectedSubmissionRevision,
        });
        this.assertReviewCanProceed(current, cycle, true);
        const reviewRows = isApplicationAchievementsMigrated(current)
          ? (current.attachedAchievements ?? [])
          : await this.applicationAchievementModel
              .find({ applicationId: id })
              .session(session)
              .lean()
              .exec();
        if (reviewRows.some((row) => row.reviewStatus === 'PENDING')) {
          throw new ConflictException({
            code: 'APPLICATION_REVIEW_INCOMPLETE',
            message: 'Còn thành tích chưa được thẩm định.',
          });
        }
        const seenSubmissionRevision = (current as any).submissionRevision ?? 0;
        const seenReviewRevision = (current as any).reviewRevision ?? 0;
        // Gửi trùng quyết định giống hệt thì no-op (chống bấm lặp), kể cả khi
        // bảng chuyển trạng thái không cho "chuyển" sang chính nó.
        if (current.status === dto.status && (current.decisionReason ?? null) === decisionReason) {
          return;
        }
        const allowed = allowedDecisionsFrom(current.status);
        if (!allowed) {
          throw new ConflictException({
            code: 'APPLICATION_CONFIRMATION_MUST_BE_UNDONE_FIRST',
            message: 'Hồ sơ đã xác nhận. Hãy hoàn tác bước xác nhận trước khi sửa kết luận.',
          });
        }
        if (!allowed.includes(dto.status)) {
          throw new ConflictException({
            code: 'APPLICATION_TRANSITION_NOT_ALLOWED',
            fromStatus: current.status,
            message: `Không thể chuyển hồ sơ từ ${current.status} sang ${dto.status}.`,
            toStatus: dto.status,
          });
        }
        if (current.status === 'DRAFT' && dto.status === 'APPROVED') {
          throw new ConflictException({ code: 'APPLICATION_NOT_SUBMITTED' });
        }
        if (dto.status === 'APPROVED' && cycle.scoringRuleSetVersionId) {
          const mandatory = await this.criterionModel
            .find({ scoringRuleSetVersionId: cycle.scoringRuleSetVersionId, isMandatory: true })
            .session(session)
            .lean()
            .exec();
          const reviewed = isApplicationAchievementsMigrated(current)
            ? ((current.attachedAchievements ?? []) as any[])
            : await this.applicationAchievementModel
                .find({ applicationId: id })
                .session(session)
                .lean()
                .exec();
          const unapproved = mandatory.find(
            (criterion) =>
              !reviewed.some(
                (achievement) =>
                  achievement.criterionCode === criterion.code &&
                  achievement.reviewStatus === 'APPROVED',
              ),
          );
          if (unapproved) {
            throw new ConflictException({
              code: 'MANDATORY_CRITERION_NOT_APPROVED',
              criterionCode: unapproved.code,
            });
          }
        }
        if (dto.status === 'REJECTED' && cycle.scoringRuleSetVersionId) {
          const mandatory = await this.criterionModel
            .find({ scoringRuleSetVersionId: cycle.scoringRuleSetVersionId, isMandatory: true })
            .session(session)
            .lean()
            .exec();
          if (mandatory.length > 0) {
            const reviewed = await this.applicationAchievementModel
              .find({ applicationId: id })
              .session(session)
              .lean()
              .exec();
            const hasMandatoryFailure = mandatory.some(
              (criterion) =>
                !reviewed.some(
                  (achievement) =>
                    achievement.criterionCode === criterion.code &&
                    achievement.reviewStatus === 'APPROVED',
                ),
            );
            if (!hasMandatoryFailure) {
              throw new ConflictException({
                code: 'REJECTED_REQUIRES_MANDATORY_FAILURE',
                message:
                  'Chỉ được từ chối hồ sơ khi có tiêu chí bắt buộc không đạt. Tiêu chí tùy chọn không đạt chỉ bị trừ điểm.',
              });
            }
          }
        }
        const calculatedScores = cycle.scoringRuleSetVersionId
          ? await this.calculateCriterionScores(id, cycle.scoringRuleSetVersionId, 'FINAL', {
              app: current,
            })
          : [];
        const manualScores = (dto.scoreBreakdown ?? []).filter(
          (item) => item.isAutoScored === false,
        );
        const manualCriterionCodes = new Set(manualScores.map((item) => item.criterionCode));
        scoreBreakdown = [
          ...manualScores,
          ...calculatedScores.filter((item) => !manualCriterionCodes.has(item.criterionCode)),
        ];
        const beforeState = {
          status: current.status,
          decisionEffect: current.decisionEffect,
        };
        if (current.status !== dto.status) {
          decisionChanged = true;
          // Quyết định duyệt không tự tạo tác động enrollment/progression nữa:
          // từ chối không loại sinh viên khỏi chương trình, duyệt đạt chờ bước
          // xác nhận riêng. Lịch sử tác động cũ (nếu có) được giữ trong snapshot
          // transition và audit, enrollment giữ nguyên hiện trạng.
          current.decisionEffect = null;
        }
        current.status = dto.status;
        current.decisionReason = decisionReason;
        current.scoreBreakdown = scoreBreakdown as any;
        // Canonical `totalScore`, fallback legacy `score`; breakdown sum when absent.
        const explicitTotal = normalizeScoreInput({
          score: dto.score,
          totalScore: dto.totalScore,
        });
        const derivedTotal = scoreBreakdown.reduce(
          (total, item) => total + (Number(item.score) || 0),
          0,
        );
        current.totalScore = toDecimal128(explicitTotal ?? derivedTotal);
        // Ghi bằng điều kiện nguyên tử trên revision: hai giảng viên cùng chốt
        // hoặc sinh viên nộp lại xen giữa thì bên sau bị 409, không ghi đè
        // bản mới. reviewRevision tăng khi kết quả duyệt thay đổi.
        const persisted = await this.applicationModel.updateOne(
          {
            _id: id,
            reviewRevision: seenReviewRevision,
            submissionRevision: seenSubmissionRevision,
          },
          {
            $set: {
              decisionEffect: current.decisionEffect,
              decisionReason: current.decisionReason,
              scoreBreakdown: current.scoreBreakdown,
              status: current.status,
              totalScore: current.totalScore,
            },
            $inc: { reviewRevision: decisionChanged ? 1 : 0 },
          },
          { session },
        );
        if (persisted.matchedCount !== 1) {
          throw new ConflictException({
            code: APPLICATION_REVIEW_CHANGED,
            message: 'Hồ sơ vừa thay đổi. Vui lòng tải bản mới trước khi chốt.',
          });
        }
        if (decisionChanged) {
          await this.recordApplicationTransition(
            {
              action: 'DECISION',
              actorUserId: user.id,
              applicationId: id,
              applicationVersion: await this.readCycleReviewRevision(cycle._id, session),
              fromStatus: beforeState.status,
              reason: decisionReason,
              snapshot: {
                after: {
                  ...this.snapshotApplicationState(current),
                  submissionRevision: seenSubmissionRevision,
                },
                before: {
                  decisionEffect: beforeState.decisionEffect ?? null,
                  decisionReason: null,
                  status: beforeState.status,
                  submissionRevision: seenSubmissionRevision,
                },
              },
              toStatus: current.status,
            },
            session,
          );
        }
        await this.createSystemAdminReviewAudit(
          user,
          {
            action: 'APPLICATION_DECISION_UPDATED',
            afterState: {
              reason: decisionReason,
              status: current.status,
              decisionEffect: current.decisionEffect,
            },
            beforeState,
            entityId: id,
            entityType: 'APPLICATION',
            metadata: {
              reviewRevision: seenReviewRevision + (decisionChanged ? 1 : 0),
              submissionRevision: seenSubmissionRevision,
            },
          },
          session,
        );
      });
    } finally {
      await session.endSession();
    }

    if (decisionChanged && dto.status === 'APPROVED') {
      const score = scoreBreakdown.reduce((total, item) => total + (Number(item.score) || 0), 0);
      this.notificationsService?.notifyApplicationApproved(id, score)?.catch((error) => {
        this.logger.error(
          `Failed to send application-approved notification for application ${id}`,
          error instanceof Error ? error.stack : String(error),
        );
      });
    }

    if (decisionChanged && dto.status === 'NEEDS_SUPPLEMENT') {
      // Thông báo nền (chỉ in-app, không gửi mail trong khâu duyệt):
      // không chặn response, lỗi chỉ log, không làm fail request chốt hồ sơ.
      void this.sendSupplementNotificationInBackground(
        (cycle as { scoringRuleSetVersionId?: string } | null)?.scoringRuleSetVersionId,
        id,
      ).catch((error) => {
        this.logger.error(
          `Failed to send supplement notification for application ${id}`,
          error instanceof Error ? error.stack : String(error),
        );
      });
    }

    if (decisionChanged && dto.status === 'REJECTED') {
      this.notificationsService
        ?.notifyApplicationRejected(id, dto.decisionReason)
        ?.catch((error) => {
          this.logger.error(
            `Failed to send application-rejected notification for application ${id}`,
            error instanceof Error ? error.stack : String(error),
          );
        });
    }

    return this.getApplicationDetails(user, id);
  }

  private snapshotApplicationState(app: {
    decisionEffect?: unknown;
    decisionReason?: string | null;
    enrollmentId?: string | null;
    scoreBreakdown?: unknown;
    status: string;
    outcomeStatus?: string | null;
    totalScore?: unknown;
  }): Record<string, unknown> {
    return {
      decisionEffect: app.decisionEffect ?? null,
      decisionReason: app.decisionReason ?? null,
      enrollmentId: app.enrollmentId ?? null,
      scoreBreakdown: app.scoreBreakdown ?? [],
      status: app.status,
      outcomeStatus: app.outcomeStatus ?? null,
      totalScore: app.totalScore?.toString?.() ?? String(app.totalScore ?? '0'),
    };
  }

  private async recordApplicationTransition(
    input: {
      action: 'BASELINE' | 'DECISION' | 'CONFIRM_OUTCOME' | 'UNASSIGN_CLASS' | 'UNDO';
      actorUserId?: string | null;
      applicationId: string;
      applicationVersion?: number | null;
      fromStatus: ApplicationStatusTransitionStatus;
      reason?: string | null;
      revertsTransitionId?: string | null;
      snapshot?: Record<string, unknown>;
      toStatus: ApplicationStatusTransitionStatus;
    },
    session?: ClientSession,
  ) {
    const [created] = await this.applicationTransitionModel.create(
      [
        {
          _id: uuidv7(),
          action: input.action,
          actorUserId: input.actorUserId ?? null,
          applicationId: input.applicationId,
          applicationVersion: input.applicationVersion ?? null,
          fromStatus: input.fromStatus,
          reason: input.reason ?? null,
          revertedByTransitionId: null,
          revertsTransitionId: input.revertsTransitionId ?? null,
          snapshot: input.snapshot ?? {},
          toStatus: input.toStatus,
        },
      ],
      { session },
    );
    return created;
  }

  /**
   * Thao tác mới nhất còn hiệu lực của hồ sơ (bỏ qua BASELINE và các bản ghi
   * UNDO). Sau mỗi lần hoàn tác, thao tác trước đó tự trở thành đối tượng
   * hoàn tác tiếp theo nếu trạng thái và dữ liệu phụ thuộc vẫn khớp.
   */
  private async getUndoableTransition(
    applicationId: string,
    session?: ClientSession,
  ): Promise<ApplicationStatusTransitionDocument | null> {
    const query = this.applicationTransitionModel
      .findOne({
        action: { $in: ['DECISION', 'CONFIRM_OUTCOME', 'UNASSIGN_CLASS'] },
        applicationId,
        revertedByTransitionId: null,
      })
      .sort({ createdAt: -1, _id: -1 });
    if (session) {
      query.session(session);
    }
    return query.exec();
  }

  private presentUndoableTransition(
    transition: ApplicationStatusTransitionDocument | null,
  ): Record<string, unknown> | null {
    if (!transition) {
      return null;
    }
    return {
      action: transition.action,
      actedAt:
        transition.createdAt instanceof Date
          ? transition.createdAt.toISOString()
          : String(transition.createdAt ?? ''),
      actorUserId: transition.actorUserId,
      fromStatus: transition.fromStatus,
      id: transition._id,
      reason: transition.reason,
      toStatus: transition.toStatus,
    };
  }

  /**
   * Bước xác nhận riêng sau APPROVED theo loại đợt: xét tuyển thì xếp lớp
   * (CLASS_ASSIGNED), tiếp tục học thì ghi progression (CONTINUED), hoàn
   * thành thì chuyển enrollment sang COMPLETED. Hồ sơ, enrollment,
   * progression và lịch sử chuyển trạng thái nằm cùng một transaction;
   * thông báo chỉ gửi sau commit.
   */
  async confirmApplicationOutcome(user: AuthUser, id: string): Promise<any> {
    const app = await this.applicationModel.findById(id).exec();
    if (!app) {
      throw new NotFoundException('Không tìm thấy hồ sơ.');
    }
    const cycle = await this.evaluationCycleModel.findById(app.evaluationCycleId).exec();
    if (!cycle || !(await this.canReviewProgram(user, cycle.programId))) {
      throw new ForbiddenException('Bạn không có quyền xác nhận hồ sơ này.');
    }
    this.assertReviewCanProceed(app, cycle, true);
    if (app.status !== 'APPROVED' || app.outcomeStatus) {
      throw new ConflictException({
        code: 'APPLICATION_NOT_APPROVED_FOR_CONFIRMATION',
        message: 'Chỉ xác nhận hồ sơ đã duyệt đạt.',
      });
    }
    const target = confirmTargetForCycleType(cycle.type);
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.lockStudentSubmission(app.studentId, session);
        await this.lockCycleReview(cycle._id, session);
        const current = await this.applicationModel.findById(id).session(session).exec();
        if (!current) {
          throw new NotFoundException('Không tìm thấy hồ sơ.');
        }
        this.assertReviewCanProceed(current, cycle, true);
        if (current.status !== 'APPROVED' || current.outcomeStatus) {
          throw new ConflictException({ code: 'APPLICATION_STATUS_CONFLICT' });
        }
        const before = this.snapshotApplicationState(current);
        let effect: Record<string, unknown>;
        if (target === 'CLASS_ASSIGNED') {
          effect = await this.applyAdmissionConfirmation(current, cycle, user.id, session);
        } else {
          effect = await this.applyRosterConfirmation(
            current,
            cycle,
            target === 'CONTINUED' ? 'PROMOTED' : 'COMPLETED',
            user.id,
            session,
          );
        }
        current.outcomeStatus = target;
        await current.save({ session });
        await this.recordApplicationTransition(
          {
            action: 'CONFIRM_OUTCOME',
            actorUserId: user.id,
            applicationId: id,
            applicationVersion: await this.readCycleReviewRevision(cycle._id, session),
            fromStatus: 'APPROVED',
            snapshot: {
              after: {
                ...this.snapshotApplicationState(current),
                submissionRevision: (current as any).submissionRevision ?? 0,
              },
              before: {
                ...before,
                submissionRevision: (current as any).submissionRevision ?? 0,
              },
              effect,
            },
            toStatus: 'APPROVED',
          },
          session,
        );
        await this.createSystemAdminReviewAudit(
          user,
          {
            action: 'APPLICATION_OUTCOME_CONFIRMED',
            afterState: { effect, status: current.status },
            beforeState: { status: 'APPROVED' },
            entityId: id,
            entityType: 'APPLICATION',
          },
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    return this.getApplicationDetails(user, id);
  }

  /**
   * Xác nhận xếp lớp cho đợt xét tuyển: ghi danh + phân lớp (tái dùng logic
   * "Cho vào lớp"), cập nhật CLASS_ASSIGNED, enrollmentId và liên kết
   * admissionApplicationId trong cùng transaction.
   *
   * Tái trúng tuyển sau khi bị loại: enrollment REMOVED cũ giữ nguyên lịch sử,
   * tạo enrollment ACTIVE mới liên kết hồ sơ/đợt mới; nếu đang có enrollment
   * ACTIVE chưa có lớp thì tái sử dụng enrollment đó (ghi lịch sử nguồn tuyển
   * sinh trước khi cập nhật liên kết). Bảo đảm một enrollment ACTIVE cho mỗi
   * student/program (unique index) và kiểm tra sức chứa lớp trong transaction.
   */
  private async applyAdmissionConfirmation(
    current: ApplicationDocument,
    cycle: EvaluationCycleDocument,
    decidedByUserId: string,
    session: ClientSession,
  ): Promise<Record<string, unknown>> {
    const existingEnrollment = await this.programEnrollmentModel
      .findOne({ programId: cycle.programId, status: 'ACTIVE', studentId: current.studentId })
      .session(session)
      .exec();
    let enrollmentId: string;
    let created = false;
    let beforeClassId: string | null = null;
    let afterClassId: string | null = null;
    let previousAdmissionSource: Record<string, unknown> | null = null;
    if (existingEnrollment?.classId) {
      enrollmentId = String(existingEnrollment._id);
      beforeClassId = String(existingEnrollment.classId);
      afterClassId = beforeClassId;
      this.logger.log(
        `Application ${String(current._id)} already enrolled in class ${beforeClassId}, confirming without re-enroll.`,
      );
      previousAdmissionSource = (await this.enrollmentsService.relinkAdmissionSource(
        enrollmentId,
        { admissionApplicationId: String(current._id), entryCycleId: cycle._id },
        session,
      )) as Record<string, unknown> | null;
    } else if (existingEnrollment) {
      enrollmentId = String(existingEnrollment._id);
      beforeClassId = null;
      const reassigned = await this.enrollmentsService.assignClassToUnassignedEnrollment(
        enrollmentId,
        String(cycle.programId),
        session,
      );
      afterClassId = String((reassigned as { classId: string }).classId ?? '');
      previousAdmissionSource = (await this.enrollmentsService.relinkAdmissionSource(
        enrollmentId,
        { admissionApplicationId: String(current._id), entryCycleId: cycle._id },
        session,
      )) as Record<string, unknown> | null;
    } else {
      let createdEnrollments: Array<{ _id: unknown; classId: string }>;
      try {
        createdEnrollments = (await this.enrollmentsService.applyAdmissionOutcomes(
          [
            {
              cycleId: cycle._id,
              decidedByUserId,
              effectiveAt: new Date(),
              programId: cycle.programId,
              result: 'ADMITTED',
              studentId: current.studentId,
              type: 'ADMISSION',
            },
          ],
          session,
        )) as Array<{ _id: unknown; classId: string }>;
      } catch (error) {
        // Hai xác nhận đồng thời cho cùng SV: bên thua báo conflict để tải
        // lại thay vì để lại hai enrollment ACTIVE.
        if (this.isDuplicateKeyError(error)) {
          throw new ConflictException({ code: 'APPLICATION_CONFIRMATION_CONFLICT' });
        }
        throw error;
      }
      const createdEnrollment = createdEnrollments[0];
      if (!createdEnrollment) {
        throw new ConflictException({ code: 'APPLICATION_CONFIRMATION_FAILED' });
      }
      enrollmentId = String(createdEnrollment._id);
      created = true;
      afterClassId = String(createdEnrollment.classId ?? '');
      await this.enrollmentsService.linkAdmissionApplication(
        enrollmentId,
        String(current._id),
        session,
      );
    }
    current.enrollmentId = enrollmentId;
    return {
      afterClassId,
      beforeClassId,
      created,
      enrollmentId,
      kind: 'ADMISSION_ENROLLMENT',
      previousAdmissionSource,
    };
  }

  /**
   * Xác nhận cho đợt tiếp tục học (ghi progression, giữ ACTIVE) và đợt hoàn
   * thành (chuyển enrollment sang COMPLETED + ghi progression).
   */
  private async applyRosterConfirmation(
    current: ApplicationDocument,
    cycle: EvaluationCycleDocument,
    outcome: 'PROMOTED' | 'COMPLETED',
    decidedByUserId: string,
    session: ClientSession,
  ): Promise<Record<string, unknown>> {
    if (!current.enrollmentId) {
      throw new ConflictException({ code: 'ENROLLMENT_NOT_FOUND' });
    }
    const enrollment = await this.programEnrollmentModel
      .findById(current.enrollmentId)
      .session(session)
      .exec();
    if (
      !enrollment ||
      enrollment.studentId !== current.studentId ||
      enrollment.programId !== cycle.programId ||
      enrollment.status !== 'ACTIVE'
    ) {
      throw new ConflictException({ code: 'ENROLLMENT_NOT_ACTIVE' });
    }
    const appliedAt = new Date();
    const existingProgression = await this.enrollmentsService.findProgression(
      String(enrollment._id),
      cycle._id,
      outcome,
      session,
    );
    if (!existingProgression) {
      await this.enrollmentsService.applyRosterOutcome(
        {
          cycleId: cycle._id,
          decidedByUserId,
          effectiveAt: appliedAt,
          enrollmentId: String(enrollment._id),
          result: outcome,
        },
        session,
      );
    }
    return {
      afterStatus: outcome === 'COMPLETED' ? 'COMPLETED' : 'ACTIVE',
      appliedAt: appliedAt.toISOString(),
      beforeStatus: 'ACTIVE',
      enrollmentId: String(enrollment._id),
      kind: 'ROSTER_OUTCOME',
      outcome,
    };
  }

  /**
   * Hoàn tác thao tác mới nhất còn hiệu lực của hồ sơ: khôi phục đúng trạng
   * thái trước thao tác (không cố định về APPROVED) cùng kết quả, điểm,
   * enrollment và progression liên quan. Lý do tùy chọn, lịch sử luôn ghi.
   *
   * Chặn 409 khi sinh viên đã nộp bổ sung, có lần nộp mới hoặc có quyết định
   * tiếp theo phụ thuộc (trạng thái hiện tại lệch khỏi trạng thái sau thao
   * tác, hoặc dữ liệu phụ thuộc đã đổi); không ghi đè dữ liệu mới.
   */
  async undoApplicationTransition(
    user: AuthUser,
    id: string,
    dto: { reason?: string; transitionId: string },
  ): Promise<any> {
    const app = await this.applicationModel.findById(id).exec();
    if (!app) {
      throw new NotFoundException('Không tìm thấy hồ sơ.');
    }
    const cycle = await this.evaluationCycleModel.findById(app.evaluationCycleId).exec();
    if (!cycle || !(await this.canReviewProgram(user, cycle.programId))) {
      throw new ForbiddenException('Bạn không có quyền hoàn tác hồ sơ này.');
    }
    // Hoàn tác yêu cầu quyền thực hiện thao tác gốc (cùng quyền duyệt chu trình).
    const transition = await this.applicationTransitionModel.findById(dto.transitionId).exec();
    if (!transition || String(transition.applicationId) !== String(id)) {
      throw new NotFoundException({
        code: 'APPLICATION_TRANSITION_NOT_FOUND',
        message: 'Không tìm thấy thao tác cần hoàn tác.',
      });
    }
    if (!['DECISION', 'CONFIRM_OUTCOME', 'UNASSIGN_CLASS'].includes(transition.action)) {
      throw new ConflictException({
        code: 'APPLICATION_TRANSITION_NOT_UNDOABLE',
        message: 'Thao tác này không thuộc cơ chế hoàn tác.',
      });
    }
    if (transition.revertedByTransitionId) {
      throw new ConflictException({
        code: 'APPLICATION_TRANSITION_ALREADY_UNDONE',
        message: 'Thao tác này đã được hoàn tác.',
      });
    }
    const latest = await this.getUndoableTransition(id);
    if (!latest || String(latest._id) !== String(transition._id)) {
      throw new ConflictException({
        code: 'APPLICATION_TRANSITION_NOT_LATEST',
        message: 'Chỉ hoàn tác thao tác mới nhất còn hiệu lực của hồ sơ.',
      });
    }
    const matchesTransitionState = (
      status: string,
      outcomeStatus: string | null | undefined,
    ): boolean =>
      status === transition.toStatus ||
      (transition.action === 'CONFIRM_OUTCOME' &&
        status === 'APPROVED' &&
        outcomeStatus === transition.toStatus);
    if (!matchesTransitionState(app.status, app.outcomeStatus)) {
      throw new ConflictException({
        code: 'APPLICATION_UNDO_STATE_CONFLICT',
        message:
          'Hồ sơ đã phát sinh thay đổi sau thao tác (nộp bổ sung hoặc quyết định tiếp theo). Không thể hoàn tác thao tác cũ.',
      });
    }
    if (
      transition.action === 'CONFIRM_OUTCOME' &&
      app.status === 'APPROVED' &&
      !app.outcomeStatus
    ) {
      throw new ConflictException({ code: 'APPLICATION_UNDO_STATE_CONFLICT' });
    }
    this.assertReviewCanProceed(app, cycle, true);
    const reason = dto.reason?.trim() || null;
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.lockCycleReview(cycle._id, session);
        const current = await this.applicationModel.findById(id).session(session).exec();
        if (!current || !matchesTransitionState(current.status, current.outcomeStatus)) {
          throw new ConflictException({ code: 'APPLICATION_UNDO_STATE_CONFLICT' });
        }
        if (
          transition.action === 'CONFIRM_OUTCOME' &&
          current.status === 'APPROVED' &&
          !current.outcomeStatus
        ) {
          throw new ConflictException({ code: 'APPLICATION_UNDO_STATE_CONFLICT' });
        }
        const snapshot = (transition.snapshot ?? {}) as Record<string, unknown>;
        const before = (snapshot.before ?? {}) as Record<string, unknown>;
        // Undo quyết định trước lần nộp lại bị từ chối: không phục hồi kết quả
        // của bản cũ vào bản mới.
        const decidedSubmissionRevision =
          typeof before.submissionRevision === 'number' ? before.submissionRevision : null;
        if (
          transition.action === 'DECISION' &&
          decidedSubmissionRevision !== null &&
          (current as any).submissionRevision !== undefined &&
          (current as any).submissionRevision !== decidedSubmissionRevision
        ) {
          throw new ConflictException({
            code: 'APPLICATION_UNDO_STATE_CONFLICT',
            message:
              'Hồ sơ đã có bản nộp mới sau quyết định này. Không thể hoàn tác quyết định của bản cũ.',
          });
        }
        if (transition.action === 'CONFIRM_OUTCOME') {
          await this.reverseConfirmEffect(current, cycle, snapshot, session);
        } else if (transition.action === 'UNASSIGN_CLASS') {
          await this.reverseUnassignEffect(current, cycle, snapshot, session);
        }
        current.status = String(before.status ?? transition.fromStatus) as ApplicationStatus;
        current.outcomeStatus =
          (before.outcomeStatus as ApplicationEntity['outcomeStatus']) ?? null;
        current.decisionReason = (before.decisionReason as string | null) ?? null;
        if (before.totalScore !== undefined) {
          current.totalScore = toDecimal128(Number(before.totalScore));
        }
        if (before.scoreBreakdown !== undefined) {
          current.scoreBreakdown = before.scoreBreakdown as any;
        }
        if (before.decisionEffect !== undefined) {
          current.decisionEffect = (before.decisionEffect as any) ?? null;
        }
        if (before.enrollmentId !== undefined) {
          current.enrollmentId = (before.enrollmentId as string | null) ?? null;
        }
        await current.save({ session });
        const [undoRecord] = await this.applicationTransitionModel.create(
          [
            {
              _id: uuidv7(),
              action: 'UNDO',
              actorUserId: user.id,
              applicationId: id,
              applicationVersion: await this.readCycleReviewRevision(cycle._id, session),
              fromStatus: transition.toStatus,
              reason,
              revertedByTransitionId: null,
              revertsTransitionId: String(transition._id),
              snapshot: { revertedSnapshot: snapshot },
              toStatus: current.status,
            },
          ],
          { session },
        );
        const marked = await this.applicationTransitionModel
          .updateOne(
            { _id: transition._id, revertedByTransitionId: null },
            { $set: { revertedByTransitionId: String(undoRecord._id) } },
            { session },
          )
          .exec();
        if (marked.matchedCount !== 1) {
          throw new ConflictException({ code: 'APPLICATION_TRANSITION_ALREADY_UNDONE' });
        }
        await this.createSystemAdminReviewAudit(
          user,
          {
            action: 'APPLICATION_TRANSITION_UNDONE',
            afterState: { status: current.status },
            beforeState: { status: transition.toStatus },
            entityId: id,
            entityType: 'APPLICATION',
          },
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    return this.getApplicationDetails(user, id);
  }

  /** Đảo tác động enrollment/progression của bước xác nhận khi hoàn tác. */
  private async reverseConfirmEffect(
    current: ApplicationDocument,
    cycle: EvaluationCycleDocument,
    snapshot: Record<string, unknown>,
    session: ClientSession,
  ): Promise<void> {
    const effect = (snapshot.effect ?? {}) as Record<string, unknown>;
    if (effect.kind === 'ADMISSION_ENROLLMENT') {
      const enrollmentId = String(effect.enrollmentId ?? '');
      if (!enrollmentId) {
        throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
      }
      if (effect.created === true) {
        await this.enrollmentsService.deleteCreatedEnrollment(
          enrollmentId,
          String(current._id),
          session,
        );
        return;
      }
      const enrollment = await this.programEnrollmentModel
        .findById(enrollmentId)
        .session(session)
        .exec();
      const afterClassId = effect.afterClassId === null ? null : String(effect.afterClassId ?? '');
      if (!enrollment || (enrollment.classId ?? null) !== afterClassId) {
        throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
      }
      const beforeClassId =
        effect.beforeClassId === null ? null : String(effect.beforeClassId ?? '');
      if (beforeClassId === afterClassId) {
        return;
      }
      if (beforeClassId === null) {
        await this.programEnrollmentModel
          .updateOne({ _id: enrollmentId }, { $set: { classId: null } }, { session })
          .exec();
        return;
      }
      await this.enrollmentsService.restoreClassAssignment(
        enrollmentId,
        String(cycle.programId),
        beforeClassId,
        session,
      );
      return;
    }
    if (effect.kind === 'ROSTER_OUTCOME') {
      const enrollmentId = String(effect.enrollmentId ?? '');
      const outcome = effect.outcome as 'PROMOTED' | 'COMPLETED';
      if (!enrollmentId || (outcome !== 'PROMOTED' && outcome !== 'COMPLETED')) {
        throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
      }
      const enrollment = await this.programEnrollmentModel
        .findById(enrollmentId)
        .session(session)
        .exec();
      if (!enrollment) {
        throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
      }
      if (outcome === 'COMPLETED') {
        if (enrollment.status !== 'COMPLETED') {
          throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
        }
        await this.enrollmentsService.reopenCompletedEnrollment(enrollmentId, session);
      } else if (enrollment.status !== 'ACTIVE') {
        throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
      }
      const progression = await this.enrollmentsService.findProgression(
        enrollmentId,
        cycle._id,
        outcome,
        session,
      );
      if (!progression) {
        throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
      }
      await this.enrollmentsService.deleteProgression(enrollmentId, cycle._id, outcome, session);
      return;
    }
    throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
  }

  /**
   * Đảo bước bỏ lớp khi hoàn tác: khôi phục lớp trước đó nếu còn hợp lệ và
   * còn chỗ (kiểm tra trong restoreClassAssignment). Hoàn tác bước bỏ lớp sau
   * khi sinh viên đã tái nhập học phải trả conflict khi phục hồi gây hai phân
   * lớp/enrollment ACTIVE; không được đảo enrollment mới.
   */
  private async reverseUnassignEffect(
    current: ApplicationDocument,
    cycle: EvaluationCycleDocument,
    snapshot: Record<string, unknown>,
    session: ClientSession,
  ): Promise<void> {
    const effect = (snapshot.effect ?? {}) as Record<string, unknown>;
    const enrollmentId = String(effect.enrollmentId ?? '');
    const previousClassId =
      effect.beforeClassId === null || effect.beforeClassId === undefined
        ? null
        : String(effect.beforeClassId);
    if (!enrollmentId || !previousClassId) {
      throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
    }
    const enrollment = await this.programEnrollmentModel
      .findById(enrollmentId)
      .session(session)
      .exec();
    if (
      !enrollment ||
      enrollment.status !== 'ACTIVE' ||
      (enrollment.classId ?? null) !== null ||
      enrollment.studentId !== current.studentId ||
      enrollment.programId !== cycle.programId
    ) {
      throw new ConflictException({ code: 'DECISION_EFFECT_CHANGED' });
    }
    const competingAssignment = await this.programEnrollmentModel
      .findOne({
        _id: { $ne: enrollmentId },
        classId: { $ne: null },
        programId: cycle.programId,
        status: 'ACTIVE',
        studentId: current.studentId,
      })
      .session(session)
      .lean()
      .exec();
    if (competingAssignment) {
      throw new ConflictException({
        code: 'APPLICATION_UNDO_STATE_CONFLICT',
        message:
          'Sinh viên đã có phân lớp mới sau thao tác này. Không thể hoàn tác vì sẽ gây trùng tư cách/phân lớp.',
      });
    }
    await this.enrollmentsService.restoreClassAssignment(
      enrollmentId,
      String(cycle.programId),
      previousClassId,
      session,
    );
  }

  /**
   * Cho sinh viên đã duyệt đạt vào lớp (ghi danh + phân lớp). Duyệt đạt không
   * tự ghi danh nữa nên bước này chạy riêng theo nút "Cho vào lớp".
   */
  async enrollApplication(user: AuthUser, id: string): Promise<any> {
    const app = await this.applicationModel.findById(id).exec();
    if (!app) {
      throw new NotFoundException('Không tìm thấy hồ sơ.');
    }

    const cycle = await this.evaluationCycleModel.findById(app.evaluationCycleId).exec();
    if (!cycle || !(await this.canReviewProgram(user, cycle.programId))) {
      throw new ForbiddenException('Bạn không có quyền cho sinh viên này vào lớp.');
    }
    this.assertReviewCanProceed(app, cycle, true);

    if (app.status !== 'APPROVED' || isRosterCycleType(cycle.type)) {
      throw new ConflictException({ code: 'APPLICATION_NOT_APPROVED_FOR_ENROLLMENT' });
    }

    // SV từng bị Bỏ khỏi lớp vẫn còn enrollment ACTIVE với classId=null.
    // applyAdmissionOutcomes sẽ lọc bỏ (no-op im lặng) khiến nút báo thành công
    // nhưng nhãn Đã vào lớp không đổi, nên xếp lại lớp tường minh ở đây.
    // Chạy trong transaction cùng khóa theo SV để tuần tự hóa với nộp đầu vào.
    let outcome: unknown;
    const session = await this.connection.startSession();
    try {
      outcome = await session.withTransaction(async () => {
        await this.lockStudentSubmission(app.studentId, session);
        const existingEnrollment = await this.enrollmentsService.findActiveEnrollment(
          app.studentId,
          String(cycle.programId),
          session,
        );
        if (existingEnrollment && (existingEnrollment as { classId?: string | null }).classId) {
          this.logger.log(
            `Application ${String(app._id)} already enrolled in class ${String((existingEnrollment as { classId?: string | null }).classId)}, skipping re-enroll.`,
          );
          return existingEnrollment;
        }
        if (existingEnrollment) {
          const reassigned = await this.enrollmentsService.assignClassToUnassignedEnrollment(
            String((existingEnrollment as { _id: unknown })._id),
            String(cycle.programId),
            session,
          );
          await this.enrollmentsService.relinkAdmissionSource(
            String((existingEnrollment as { _id: unknown })._id),
            { admissionApplicationId: String(app._id), entryCycleId: cycle._id },
            session,
          );
          return reassigned;
        }
        try {
          const created = (await this.enrollmentsService.applyAdmissionOutcomes(
            [
              {
                cycleId: cycle._id,
                decidedByUserId: user.id,
                effectiveAt: new Date(),
                programId: cycle.programId,
                result: 'ADMITTED',
                studentId: app.studentId,
                type: 'ADMISSION',
              },
            ],
            session,
          )) as Array<{ _id: unknown }>;
          const createdEnrollment = created[0] as { _id: unknown } | undefined;
          if (createdEnrollment) {
            await this.enrollmentsService.linkAdmissionApplication(
              String(createdEnrollment._id),
              String(app._id),
              session,
            );
          }
          return created;
        } catch (error) {
          if (this.isDuplicateKeyError(error)) {
            throw new ConflictException({ code: 'APPLICATION_CONFIRMATION_CONFLICT' });
          }
          throw error;
        }
      });
    } finally {
      await session.endSession();
    }

    await this.createSystemAdminReviewAudit(user, {
      action: 'APPLICATION_ENROLLED',
      afterState: { enrolled: true },
      beforeState: {},
      entityId: id,
      entityType: 'APPLICATION',
    });

    return { applicationId: id, enrolled: true, outcome };
  }

  private async sendSupplementNotificationInBackground(
    ruleSetVersionId: string | undefined,
    applicationId: string,
  ): Promise<void> {
    const appQuery = this.applicationModel?.findById?.(applicationId);
    const app = appQuery?.select
      ? await appQuery
          .select({ attachedAchievements: 1, attachedAchievementsMigratedAt: 1 })
          .lean()
          .exec()
      : null;
    let supplementAchievements: Array<{ criterionCode: string; reviewerComment?: string | null }>;
    if (isApplicationAchievementsMigrated(app)) {
      supplementAchievements = ((app?.attachedAchievements ?? []) as any[])
        .filter((item) => item.reviewStatus === 'NEEDS_SUPPLEMENT')
        .map((item) => ({
          criterionCode: item.criterionCode,
          reviewerComment: item.reviewerComment,
        }));
    } else {
      supplementAchievements = await this.applicationAchievementModel
        .find({ applicationId, reviewStatus: 'NEEDS_SUPPLEMENT' })
        .select({ criterionCode: 1, reviewerComment: 1 })
        .lean()
        .exec();
    }
    const nameByCode = new Map<string, string>();
    if (ruleSetVersionId && supplementAchievements.length > 0) {
      const criteria = await this.criterionModel
        .find({
          code: {
            $in: [...new Set(supplementAchievements.map((item) => item.criterionCode))],
          },
          scoringRuleSetVersionId: ruleSetVersionId,
        })
        .select({ code: 1, name: 1 })
        .lean()
        .exec();
      for (const criterion of criteria) {
        nameByCode.set(criterion.code, criterion.name);
      }
    }
    await this.notificationsService.notifyApplicationNeedsSupplement(
      applicationId,
      supplementAchievements.map((item) => ({
        comment: item.reviewerComment ?? null,
        criterionCode: item.criterionCode,
        criterionName: nameByCode.get(item.criterionCode) ?? item.criterionCode,
      })),
    );
  }

  private async calculateCriterionScores(
    applicationId: string,
    versionId: string,
    mode: CriterionScoreMode,
    options?: {
      app?: any;
      criteria?: any[];
      achievements?: any[];
      policy?: 'LEGACY' | 'SUBMITTED_ONLY';
    },
  ): Promise<any[]> {
    let policy: 'LEGACY' | 'SUBMITTED_ONLY' | undefined = options?.policy;
    if (!policy) {
      const version =
        versionId && typeof this.ruleSetVersionModel?.findById === 'function'
          ? await this.ruleSetVersionModel.findById(versionId).lean().exec()
          : null;
      policy = ((version as any)?.scoringPolicy ?? 'LEGACY') as 'LEGACY' | 'SUBMITTED_ONLY';
    }

    let criteria: any[] = options?.criteria ?? [];
    if (!criteria.length) {
      criteria = await this.criterionModel
        .find({ scoringRuleSetVersionId: versionId })
        .lean()
        .exec();
    }
    if (!criteria.length) {
      return [];
    }

    let achievements: any[];
    if (options?.achievements && Array.isArray(options.achievements)) {
      achievements =
        mode === 'FINAL'
          ? options.achievements.filter((a) => a.reviewStatus === 'APPROVED')
          : options.achievements;
    } else {
      let app = options?.app;
      if (!app && typeof this.applicationModel?.findById === 'function') {
        const appQuery = this.applicationModel.findById(applicationId);
        app = appQuery?.select
          ? await appQuery
              .select({ attachedAchievements: 1, attachedAchievementsMigratedAt: 1 })
              .lean()
              .exec()
          : null;
      }

      if (isApplicationAchievementsMigrated(app)) {
        achievements = ((app?.attachedAchievements ?? []) as any[]).filter((achievement) =>
          mode === 'FINAL' ? achievement.reviewStatus === 'APPROVED' : true,
        );
      } else {
        achievements = await this.applicationAchievementModel
          .find(
            mode === 'FINAL'
              ? { applicationId, reviewStatus: 'APPROVED' as const }
              : { applicationId },
          )
          .lean()
          .exec();
      }
    }

    const targetCriteria =
      policy === 'SUBMITTED_ONLY'
        ? criteria.filter((criterion) =>
            achievements.some((achievement) => achievement.criterionCode === criterion.code),
          )
        : criteria;

    return targetCriteria.map((criterion) => {
      const matches = achievements.filter(
        (achievement) => achievement.criterionCode === criterion.code,
      );
      const score = scoreCriterion(criterion as any, matches as any, policy);
      if (mode === 'FINAL') {
        return score;
      }
      const selectedEvidence = matches.find(
        (achievement) => achievement.sourceAchievementId === score.sourceAchievementId,
      );
      return { ...score, evidenceReviewStatus: selectedEvidence?.reviewStatus ?? null };
    });
  }

  /**
   * Guard cho cán bộ: đợt chưa mở (DRAFT hoặc chưa tới ngày nhận hồ sơ) thì
   * không được xử lý; hết hạn hoặc ENDED không chặn duyệt, xác nhận, hoàn tác.
   */
  private assertReviewCanProceed(
    application: ApplicationDocument,
    cycle: EvaluationCycleDocument,
    allowFinalDecision = false,
  ): void {
    if (!isCycleOpenForStaff(cycle)) {
      throw new ConflictException({ code: 'CYCLE_REVIEW_NOT_ACTIVE' });
    }
    if (application.status === 'DRAFT') {
      throw new ConflictException({ code: 'APPLICATION_NOT_SUBMITTED' });
    }
    if (
      !allowFinalDecision &&
      (application.status === 'APPROVED' ||
        application.status === 'REJECTED' ||
        isConfirmedApplicationStatus(application.status))
    ) {
      throw new ConflictException({ code: 'APPLICATION_DECISION_ALREADY_FINAL' });
    }
  }

  private async canReviewProgram(user: AuthUser, programId: string): Promise<boolean> {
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
   * Khóa chu trình cho thao tác của cán bộ trong transaction: đợt đã mở
   * (không phải DRAFT, đã tới ngày nhận hồ sơ) thì khóa được kể cả khi đã
   * hết hạn hoặc ENDED. Sinh viên dùng lockCycleSubmission chặt hơn.
   */
  private async lockCycleReview(cycleId: string, session: ClientSession): Promise<void> {
    const result = await this.evaluationCycleModel.updateOne(
      {
        _id: cycleId,
        applicationStartAt: { $lte: new Date() },
        status: { $in: ['IN_PROGRESS', 'ENDED'] },
      },
      { $inc: { reviewRevision: 1 } },
      { session },
    );
    if (result.matchedCount !== 1) {
      throw new ConflictException({ code: 'CYCLE_REVIEW_NOT_ACTIVE' });
    }
  }

  private async readCycleReviewRevision(
    cycleId: string,
    session: ClientSession,
  ): Promise<number | null> {
    const cycle = await this.evaluationCycleModel
      .findById(cycleId)
      .session(session)
      .select({ reviewRevision: 1 })
      .lean()
      .exec();
    return typeof cycle?.reviewRevision === 'number' ? cycle.reviewRevision : null;
  }

  /**
   * The gate every student write passes through inside its transaction.
   * - Hồ sơ mới (nộp lần đầu, lưu nháp khi chưa từng nộp thành công, nộp lại
   *   sau từ chối tạo lượt mới): chỉ khi đợt đang mở nhận hồ sơ. Đợt ENDED
   *   không nhận mới nữa.
   * - Nộp lại / bổ sung minh chứng của hồ sơ đã từng nộp thành công: đợt ENDED
   *   vẫn cho qua để giảng viên duyệt tiếp.
   * A paused intake only blocks a first submission, decided by the submission evidence and
   * not by the operation the caller believes it is performing.
   */
  private async lockCycleSubmission(
    cycleId: string,
    lock: { hasSubmittedSuccessfully: boolean; operation: SubmissionLockOperation },
    session: ClientSession,
  ): Promise<void> {
    const blocksPausedIntake = lock.operation === 'SUBMIT' && !lock.hasSubmittedSuccessfully;
    const isNewApplication =
      lock.operation === 'REAPPLY' ||
      (lock.operation === 'SAVE_DRAFT' && !lock.hasSubmittedSuccessfully) ||
      blocksPausedIntake;
    const strict = await this.evaluationCycleModel.updateOne(
      {
        _id: cycleId,
        status: 'IN_PROGRESS',
        applicationStartAt: { $lte: new Date() },
        applicationEndAt: { $gt: new Date() },
        ...(blocksPausedIntake ? { intakePaused: { $ne: true } } : {}),
      },
      { $inc: { reviewRevision: 1 } },
      { session },
    );
    if (strict.matchedCount === 1) {
      return;
    }
    // Đợt đã kết thúc: chỉ cho nộp lại / bổ sung minh chứng của hồ sơ cũ,
    // không nhận hồ sơ mới.
    if (!isNewApplication) {
      const relaxed = await this.evaluationCycleModel.updateOne(
        {
          _id: cycleId,
          status: 'ENDED',
          applicationStartAt: { $lte: new Date() },
        },
        { $inc: { reviewRevision: 1 } },
        { session },
      );
      if (relaxed.matchedCount === 1) {
        return;
      }
    }
    if (blocksPausedIntake) {
      const current = await this.evaluationCycleModel
        .findById(cycleId)
        .session(session)
        .select({ intakePaused: 1 })
        .lean()
        .exec();
      if (current?.intakePaused) {
        throw new ConflictException({ code: 'CYCLE_INTAKE_PAUSED' });
      }
    }
    throw new ConflictException({ code: 'CYCLE_NOT_ACCEPTING_APPLICATIONS' });
  }

  private async createSystemAdminReviewAudit(
    user: AuthUser,
    input: {
      action: string;
      afterState: Record<string, unknown>;
      beforeState: Record<string, unknown>;
      entityId: string;
      entityType: string;
      metadata?: Record<string, unknown>;
    },
    session?: ClientSession,
  ): Promise<void> {
    if (!user.roleCodes?.includes('SYSTEM_ADMINISTRATOR')) {
      return;
    }
    const audit = {
      _id: uuidv7(),
      ...input,
      actorRole: 'SYSTEM_ADMINISTRATOR',
      actorUserId: user.id,
      reason: null,
    };
    if (session) {
      await this.auditModel.create([audit], { session });
      return;
    }
    await this.auditModel.create(audit);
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
