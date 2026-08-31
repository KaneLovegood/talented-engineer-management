import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { copyFile, mkdir, open, rename, unlink } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import type { ClientSession, Connection, Model } from 'mongoose';
import {
  type EvaluationCriterionDocument,
  EvaluationCriterionEntity,
} from '../scoring/schemas/scoring-criteria.schema';
import {
  type ScoringRuleSetVersionDocument,
  ScoringRuleSetVersionEntity,
} from '../scoring/schemas/scoring-set-version.schema';
import {
  type ScoringRuleSetDocument,
  ScoringRuleSetEntity,
} from '../scoring/schemas/scoring-set.schema';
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
  type ApplicationAchievementDocument,
  ApplicationAchievementEntity,
} from './schemas/application-achievement.schema';
import { type ApplicationDocument, ApplicationEntity } from './schemas/application.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from './schemas/program-cycle.schema';
import { type FileDocument, FileEntity } from './schemas/file.schema';
import {
  type StudentAchievementDocument,
  StudentAchievementEntity,
} from './schemas/student-achievement.schema';
import { AchievementAttributesValidatorService } from './services/achievement-attributes-validator.service';
import { AchievementEditPolicyService } from './services/achievement-edit-policy.service';
import { v7 as uuidv7 } from 'uuid';

import { LOCKING_APPLICATION_STATUSES } from './constants/application-status.constants';
import { CreateAchievementDto } from './dto/create-achievement.dto';
import { SaveApplicationDraftDto } from './dto/save-application-draft.dto';
import { UpdateAchievementDto } from './dto/update-achievement.dto';
import { CreateAchievementTypeDto } from './dto/create-achievement-type.dto';
import { UpdateAchievementTypeDto } from './dto/update-achievement-type.dto';
import { ApplicationFormDto } from '../cycles/dto/application-form.dto';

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
import { type ProgramDocument, ProgramEntity } from '../programs/schemas/program.schema';
import { AuthUserEntity, type AuthUserDocument } from '../auth/schemas/auth-user.schema';
import type { AuthUser } from '../auth/auth.types';
import { FacultyEntity, type FacultyDocument } from '../programs/schemas/faculty.schema';
import { MajorEntity, type MajorDocument } from '../programs/schemas/major.schema';

const DEFAULT_ACHIEVEMENT_TYPES: Array<{
  code: string;
  name: string;
  description: string;
  classificationAliases: string[];
  attributesSchema: AchievementAttributeField[];
}> = [
  {
    code: 'RESEARCH_PUBLICATION',
    name: 'Bài báo khoa học',
    description: 'Công bố khoa học trên tạp chí hoặc hội nghị.',
    classificationAliases: [
      'Công bố khoa học',
      'Research paper',
      'Journal article',
      'Conference paper',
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
      { key: 'doi', label: 'DOI hoặc đường dẫn công bố', type: 'text' },
    ],
  },
  {
    code: 'ACADEMIC_AWARD',
    name: 'Giải thưởng học thuật',
    description: 'Giải thưởng từ cuộc thi học thuật, nghiên cứu hoặc đổi mới sáng tạo.',
    classificationAliases: [
      'Giấy chứng nhận đạt giải',
      'Giải nghiên cứu khoa học',
      'Academic award',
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
    ],
  },
  {
    code: 'CERTIFICATE',
    name: 'Chứng chỉ chuyên môn',
    description: 'Chứng chỉ ngoại ngữ, công nghệ hoặc chuyên môn còn giá trị.',
    classificationAliases: [
      'Chứng chỉ ngoại ngữ',
      'Phiếu điểm ngoại ngữ',
      'Score report',
      'Certificate of proficiency',
      'IELTS',
      'TOEIC',
      'TOEFL',
      'VSTEP',
      'Cambridge English',
    ],
    attributesSchema: [
      { key: 'certificateCode', label: 'Mã chứng chỉ', type: 'text' },
      { key: 'score', label: 'Điểm', type: 'number' },
      { key: 'certificateLevel', label: 'Cấp độ', type: 'text' },
      { key: 'expiryDate', label: 'Ngày hết hạn', type: 'date' },
    ],
  },
  {
    code: 'ACADEMIC_TRANSCRIPT',
    name: 'Bảng điểm học tập',
    description: 'Bảng điểm, phiếu điểm học kỳ hoặc kết quả học tập của sinh viên.',
    classificationAliases: [
      'Phiếu điểm học kỳ',
      'Bảng điểm',
      'Academic transcript',
      'Grade report',
      'Statement of results',
    ],
    attributesSchema: [
      { key: 'semesterAverage', label: 'TB các môn', type: 'number' },
      { key: 'gradePointAverage', label: 'Điểm trung bình', type: 'number' },
      { key: 'academicClassification', label: 'Xếp loại', type: 'text' },
    ],
  },
  {
    code: 'CONDUCT_SCORE',
    name: 'Điểm rèn luyện',
    description: 'Kết quả đánh giá điểm rèn luyện của sinh viên.',
    classificationAliases: [
      'Kết quả rèn luyện',
      'Phiếu đánh giá kết quả rèn luyện',
      'Conduct score',
      'Student conduct assessment',
    ],
    attributesSchema: [
      { key: 'conductScore', label: 'Điểm rèn luyện', type: 'number' },
      { key: 'conductClassification', label: 'Xếp loại', type: 'text' },
    ],
  },
];

export interface UploadedFile {
  path: string;
  originalname: string;
  size: number;
}

export interface EvidenceDownload {
  path: string;
  mimeType: string;
  originalName: string;
}

@Injectable()
export class AchievementsService implements OnModuleInit {
  private readonly uploadDirectory: string;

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
    configService: ConfigService,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    @InjectModel(FacultyEntity.name)
    private readonly facultyModel: Model<FacultyDocument>,
    @InjectModel(MajorEntity.name)
    private readonly majorModel: Model<MajorDocument>,
  ) {
    this.uploadDirectory =
      configService.get<string>('ACHIEVEMENT_UPLOAD_DIR') ??
      join(process.cwd(), 'uploads', 'achievements');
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
  }

  async listTypes(user: AuthUser): Promise<AchievementTypeResponse[]> {
    const types = await this.achievementTypeModel.find().sort({ name: 1 }).lean().exec();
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
      const mimeType = await this.detectMimeType(uploadedFile.path);
      const checksum = await this.calculateChecksum(uploadedFile.path);
      let file = await this.fileModel
        .findOne({ checksum, deletedAt: null, uploadedByUserId: user.id })
        .lean()
        .exec();
      let duplicate = Boolean(file);

      if (file) {
        await this.safeUnlink(uploadedFile.path);
      } else {
        const extension = this.extensionForMime(mimeType);
        const storageKey = `${uuidv7()}${extension}`;
        const destination = join(this.uploadDirectory, storageKey);
        await this.moveFile(uploadedFile.path, destination);
        try {
          file = (
            await this.fileModel.create({
              _id: uuidv7(),
              checksum,
              mimeType,
              originalName: basename(uploadedFile.originalname),
              sizeBytes: uploadedFile.size,
              storageKey,
              storageProvider: 'local',
              uploadedByUserId: user.id,
            })
          ).toObject();
        } catch (error) {
          await this.safeUnlink(destination);
          if ((error as { code?: number }).code !== 11000) {
            throw error;
          }
          file = await this.fileModel
            .findOne({ checksum, deletedAt: null, uploadedByUserId: user.id })
            .lean()
            .exec();
          if (!file) {
            throw error;
          }
          duplicate = true;
        }
      }

      return {
        id: String(file._id),
        mimeType: file.mimeType,
        originalName: file.originalName,
        sizeBytes: file.sizeBytes,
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
    return {
      path: join(this.uploadDirectory, file.storageKey),
      mimeType: file.mimeType,
      originalName: file.originalName,
    };
  }

  async getAdmissionCycles(user: AuthUser): Promise<ActiveCycleResponse[]> {
    this.assertStudent(user);
    const programs = await this.programModel
      .find({
        $or: [
          { _id: { $in: user.programIds } },
          { majorCode: { $in: user.majorCodes } },
        ],
      })
      .select({ _id: 1 })
      .lean()
      .exec();
    const now = new Date();
    const cycles = await this.evaluationCycleModel
      .find({
        applicationEndAt: { $gte: now },
        applicationStartAt: { $lte: now },
        programId: { $in: programs.map((program) => program._id) },
        status: 'OPEN',
      })
      .sort({ applicationEndAt: 1 })
      .exec();
    return Promise.all(cycles.map((cycle) => this.getAdmissionCycle(user, cycle._id)));
  }

  async getAdmissionCycle(user: AuthUser, cycleId: string): Promise<ActiveCycleResponse> {
    this.assertStudent(user);
    const cycle = await this.loadCycleForStudent(user, cycleId);
    const profile = await this.getCycleCriteria(cycle);
    if (!profile) throw new ConflictException('Bộ tiêu chí của đợt xét tuyển không còn tồn tại.');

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
      .sort({ updatedAt: -1 })
      .lean()
      .exec();
    return Promise.all(applications.map((application) => this.mapApplication(application)));
  }

  async getMyApplication(user: AuthUser, cycleId: string): Promise<StudentApplicationResponse> {
    this.assertStudent(user);
    const cycle = await this.loadCycleForStudent(user, cycleId);
    const application = await this.applicationModel
      .findOne({ evaluationCycleId: cycle._id, studentId: user.id })
      .lean()
      .exec();
    if (!application) {
      return {
        id: null,
        cycleId: cycle._id,
        status: 'DRAFT',
        submittedAt: null,
        updatedAt: null,
        selections: [],
        applicationForm: null,
        paperReceivedAt: null,
        submissionMethod: 'ONLINE',
      };
    }
    return this.mapApplication(application);
  }

  async saveApplicationDraft(
    user: AuthUser,
    cycleId: string,
    dto: SaveApplicationDraftDto,
  ): Promise<StudentApplicationResponse> {
    this.assertStudent(user);
    const cycle = await this.loadCycleForStudent(user, cycleId);
    const { profile, selections } = await this.validateSelections(user.id, cycle, dto);
    void profile;
    const existing = await this.applicationModel
      .findOne({
        evaluationCycleId: cycle._id,
        studentId: user.id,
      })
      .exec();
    if (existing && existing.status !== 'DRAFT') {
      throw new ConflictException('Hồ sơ đã nộp không thể chỉnh sửa.');
    }
    const submissionMethod = dto.submissionMethod ?? existing?.submissionMethod ?? 'ONLINE';
    if (submissionMethod === 'PAPER' && !cycle.allowPaperSubmission) {
      throw new BadRequestException({ code: 'PAPER_SUBMISSION_NOT_ALLOWED' });
    }
    const applicationId = existing?._id ?? uuidv7();
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        if (!existing) {
          await this.applicationModel.create(
            [
              {
                _id: applicationId,
                studentId: user.id,
                evaluationCycleId: cycle._id,
                applicationForm: dto.applicationForm ? { ...dto.applicationForm } : null,
                status: 'DRAFT',
                submissionMethod,
              },
            ],
            { session },
          );
        }
        await this.replaceApplicationSelections(applicationId, user.id, selections, session);
        await this.applicationModel.updateOne(
          { _id: applicationId },
          {
            $set: {
              applicationForm: dto.applicationForm ?? existing?.applicationForm ?? null,
              submissionMethod,
              updatedAt: new Date(),
            },
          },
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    const saved = await this.applicationModel.findById(applicationId).lean().exec();
    return this.mapApplication(saved!);
  }

  async submitApplication(user: AuthUser, cycleId: string): Promise<StudentApplicationResponse> {
    this.assertStudent(user);
    const cycle = await this.loadCycleForStudent(user, cycleId);
    const profile = await this.getCycleCriteria(cycle);
    if (!profile) throw new ConflictException('Bộ tiêu chí của đợt xét tuyển không còn tồn tại.');

    const application = await this.applicationModel
      .findOne({
        evaluationCycleId: cycle._id,
        studentId: user.id,
        status: 'DRAFT',
      })
      .exec();
    if (!application) {
      throw new BadRequestException('Vui lòng lưu hồ sơ nháp trước khi nộp.');
    }
    if (validateSync(plainToInstance(ApplicationFormDto, application.applicationForm ?? {})).length) {
      throw new BadRequestException({ code: 'APPLICATION_FORM_REQUIRED' });
    }
    if (application.submissionMethod === 'PAPER' && !cycle.allowPaperSubmission) {
      throw new BadRequestException({ code: 'PAPER_SUBMISSION_NOT_ALLOWED' });
    }
    const links = await this.applicationAchievementModel
      .find({ applicationId: application._id })
      .lean()
      .exec();
    const selectedCodes = new Set(links.map((link) => link.criterionCode));
    const missing = profile.filter((item) => item.isMandatory && !selectedCodes.has(item.code));
    if (missing.length) {
      throw new BadRequestException(
        `Vui lòng bổ sung tiêu chí bắt buộc: ${missing.map((item) => item.name).join(', ')}.`,
      );
    }

    const sourceIds = [...new Set(links.map((link) => link.sourceAchievementId))];
    const draftAchievements = await this.studentAchievementModel
      .find({ _id: { $in: sourceIds }, studentId: user.id, status: 'DRAFT' })
      .select({ _id: 1 })
      .lean()
      .exec();
    const draftIds = draftAchievements.map((item) => item._id);
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const currentLinks = await this.applicationAchievementModel
          .find({ applicationId: application._id })
          .session(session)
          .lean()
          .exec();
        const selectedAchievementIds = [
          ...new Set(currentLinks.map((link) => link.sourceAchievementId)),
        ];
        if (application.submissionMethod === 'ONLINE') {
          const evidenceLinks = await this.achievementFileModel
          .find({ achievementId: { $in: selectedAchievementIds }, deletedAt: null })
          .select({ achievementId: 1 })
          .session(session)
          .lean()
          .exec();
          const withEvidence = new Set(evidenceLinks.map((link) => link.achievementId));
          const missingEvidenceAchievementIds = selectedAchievementIds.filter(
            (id) => !withEvidence.has(id),
          );
        if (missingEvidenceAchievementIds.length) {
          throw new BadRequestException({
            code: 'APPLICATION_EVIDENCE_REQUIRED',
            message: 'Một số thành tích chưa có tệp minh chứng.',
            achievementIds: missingEvidenceAchievementIds,
          });
          }
        }
        const result = await this.applicationModel.findOneAndUpdate(
          { _id: application._id, status: 'DRAFT' },
          {
            $set: {
              paperReceivedAt: application.submissionMethod === 'PAPER' ? null : application.paperReceivedAt,
              scoringRuleSetVersionId: cycle.scoringRuleSetVersionId,
              status: 'SUBMITTED',
              studentProfileSnapshot: application.applicationForm,
              submittedAt: new Date(),
            },
          },
          { returnDocument: 'after', session },
        );
        if (!result) {
          throw new ConflictException({
            code: 'APPLICATION_ALREADY_SUBMITTED',
            message: 'Hồ sơ đã được nộp hoặc không còn quyền chỉnh sửa.',
          });
        }
        await this.studentAchievementModel.updateMany(
          { _id: { $in: draftIds }, studentId: user.id, status: 'DRAFT' },
          { $set: { status: 'PENDING' } },
          { session },
        );
        if (draftIds.length) {
          await this.achievementHistoryModel.insertMany(
            draftIds.map((achievementId) => ({
              _id: uuidv7(),
              achievementId,
              actorId: user.id,
              action: 'SUBMIT',
              previousStatus: 'DRAFT',
              newStatus: 'PENDING',
              reason: `Nộp cùng hồ sơ ${application._id}.`,
            })),
            { session },
          );
        }
      });
    } finally {
      await session.endSession();
    }
    const submitted = await this.applicationModel.findById(application._id).lean().exec();
    return this.mapApplication(submitted!);
  }

  async withdrawApplication(user: AuthUser, cycleId: string): Promise<null> {
    this.assertStudent(user);
    await this.loadCycleForStudent(user, cycleId);
    const application = await this.applicationModel.findOne({
      evaluationCycleId: cycleId,
      status: 'DRAFT',
      studentId: user.id,
    });
    if (!application) {
      throw new ConflictException('Chỉ có thể rút hồ sơ nháp.');
    }
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.applicationAchievementModel.deleteMany({ applicationId: application._id }, { session });
        await this.applicationModel.deleteOne({ _id: application._id }, { session });
      });
    } finally {
      await session.endSession();
    }
    return null;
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
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.studentAchievementModel.create(
          [
            {
              _id: achievementId,
              studentId: user.id,
              achievementTypeId: type._id,
              title: dto.title.trim(),
              issuer: dto.issuer.trim(),
              issuedDate: new Date(dto.issuedDate),
              numericValue: dto.numericValue ?? null,
              textValue: dto.textValue?.trim() || null,
              level: dto.level?.trim() || null,
              attributes: dto.attributes ?? {},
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
      sourceFlow: AchievementSourceFlow;
      aiJobId: string | null;
    },
  ): Promise<StudentAchievementResponse> {
    this.assertStudent(user);
    if (options.aiJobId) {
      const existing = await this.studentAchievementModel
        .findOne({ aiJobId: options.aiJobId, studentId: user.id })
        .lean()
        .exec();
      if (existing) {
        return this.getOwnedResponse(user.id, existing._id);
      }
    }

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
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.studentAchievementModel.create(
          [
            {
              _id: achievementId,
              aiJobId: options.aiJobId,
              achievementTypeId: type._id,
              attributes: dto.attributes ?? {},
              attributesSchemaVersion: schemaVersion,
              issuedDate: new Date(dto.issuedDate),
              issuer: dto.issuer.trim(),
              level: dto.level?.trim() || null,
              numericValue: dto.numericValue ?? null,
              sourceFlow: options.sourceFlow,
              status: 'PENDING',
              studentId: user.id,
              submittedAt,
              textValue: dto.textValue?.trim() || null,
              title: dto.title.trim(),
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
              reason:
                options.sourceFlow === 'AI_ASSISTED'
                  ? 'Sinh viên xác nhận dữ liệu trích xuất.'
                  : 'Sinh viên khai báo và nộp trực tiếp.',
            },
          ],
          { session },
        );
      });
    } catch (error) {
      if (options.aiJobId && (error as { code?: number }).code === 11000) {
        const existing = await this.studentAchievementModel
          .findOne({ aiJobId: options.aiJobId, studentId: user.id })
          .lean()
          .exec();
        if (existing) {
          return this.getOwnedResponse(user.id, existing._id);
        }
      }
      throw error;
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

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.studentAchievementModel.updateOne({ _id: id }, { $set: update }, { session });
        await this.achievementHistoryModel.create(
          [
            {
              achievementId: id,
              actorId: user.id,
              action: 'UPDATE',
              previousStatus: current.status,
              newStatus: current.status,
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

  async remove(user: AuthUser, id: string): Promise<null> {
    this.assertStudent(user);
    const current = await this.editPolicy.assertAchievementEditable(id, user.id);
    const links = await this.achievementFileModel.find({ achievementId: id }).lean().exec();
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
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
      await this.editPolicy.assertAchievementEditable(achievementId, user.id);
      const mimeType = await this.detectMimeType(uploadedFile.path);
      const checksum = await this.calculateChecksum(uploadedFile.path);
      let file = await this.fileModel
        .findOne({ checksum, deletedAt: null, uploadedByUserId: user.id })
        .lean()
        .exec();

      if (file) {
        await this.safeUnlink(uploadedFile.path);
      } else {
        const extension = this.extensionForMime(mimeType);
        const storageKey = `${uuidv7()}${extension}`;
        const destination = join(this.uploadDirectory, storageKey);
        await this.moveFile(uploadedFile.path, destination);
        try {
          file = (
            await this.fileModel.create({
              _id: uuidv7(),
              originalName: basename(uploadedFile.originalname),
              storageProvider: 'local',
              storageKey,
              mimeType,
              sizeBytes: uploadedFile.size,
              checksum,
              uploadedByUserId: user.id,
            })
          ).toObject();
        } catch (error) {
          await this.safeUnlink(destination);
          if ((error as { code?: number }).code !== 11000) {
            throw error;
          }
          file = await this.fileModel
            .findOne({ checksum, deletedAt: null, uploadedByUserId: user.id })
            .lean()
            .exec();
          if (!file) {
            throw error;
          }
        }
      }

      const existingLink = await this.achievementFileModel
        .findOne({ achievementId, fileId: file._id })
        .lean()
        .exec();
      if (existingLink && !existingLink.deletedAt) {
        throw new ConflictException('Tệp minh chứng này đã được đính kèm vào thành tích.');
      }
      const session = await this.connection.startSession();
      let link: AchievementFileDocument | undefined;
      try {
        await session.withTransaction(async () => {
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
      return this.mapEvidence(link!.toObject(), file);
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
    link.deletedAt = new Date();
    await link.save();
    await this.removeUnreferencedFile(fileId);
    return null;
  }

  async getEvidenceDownload(user: AuthUser, fileId: string): Promise<EvidenceDownload> {
    const link = await this.achievementFileModel.findOne({ fileId, deletedAt: null }).lean().exec();
    if (!link) {
      throw new NotFoundException('Không tìm thấy tệp minh chứng.');
    }
    const achievement = await this.studentAchievementModel
      .findById(link.achievementId)
      .lean()
      .exec();
    if (!achievement) {
      throw new NotFoundException('Không tìm thấy thành tích của tệp minh chứng.');
    }
    let authorized =
      achievement.studentId === user.id || user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    if (
      !authorized &&
      user.roleCodes.some((role) => role === 'MAJOR_HEAD' || role === 'KSTN_PROGRAM_COORDINATOR')
    ) {
      const links = await this.applicationAchievementModel
        .find({ sourceAchievementId: achievement._id })
        .select({ applicationId: 1 })
        .lean()
        .exec();
      const applications = await this.applicationModel
        .find({ _id: { $in: links.map((item) => item.applicationId) } })
        .select({ evaluationCycleId: 1 })
        .lean()
        .exec();
      const cycles = await this.evaluationCycleModel
        .find({ _id: { $in: applications.map((item) => item.evaluationCycleId) } })
        .select({ programId: 1 })
        .lean()
        .exec();
      authorized = cycles.some((cycle) => user.programIds.includes(cycle.programId));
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
    return {
      path: join(this.uploadDirectory, file.storageKey),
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

  private async requireOwnedEditable(
    studentId: string,
    id: string,
  ): Promise<StudentAchievementDocument> {
    const achievement = await this.studentAchievementModel.findOne({ _id: id, studentId }).exec();
    if (!achievement) {
      throw new NotFoundException('Không tìm thấy thành tích.');
    }
    if ((await this.applicationAchievementModel.countDocuments({ sourceAchievementId: id })) > 0) {
      throw new ConflictException('Thành tích đang được sử dụng trong hồ sơ nên đã bị khóa.');
    }
    if (achievement.status !== 'DRAFT' && achievement.status !== 'NEEDS_SUPPLEMENT') {
      throw new ConflictException('Chỉ có thể chỉnh sửa bản nháp hoặc hồ sơ cần bổ sung.');
    }
    return achievement;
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
      if (field.type === 'number' && (typeof value !== 'number' || !Number.isFinite(value))) {
        throw new BadRequestException(`"${field.label}" phải là số hợp lệ.`);
      }
      if (field.type !== 'number' && typeof value !== 'string') {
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
    const [types, links, applicationLinks] = await Promise.all([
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
    ]);
    const lockingApplications = await this.applicationModel
      .find({
        _id: { $in: applicationLinks.map((link) => link.applicationId) },
        status: { $in: LOCKING_APPLICATION_STATUSES },
      })
      .select({ _id: 1 })
      .lean()
      .exec();
    const lockingApplicationIds = new Set(lockingApplications.map((item) => item._id));
    const lockedIds = new Set(
      applicationLinks
        .filter((link) => lockingApplicationIds.has(link.applicationId))
        .map((link) => link.sourceAchievementId),
    );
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
        locked: lockedIds.has(achievement._id),
        createdAt: new Date(achievement.createdAt).toISOString(),
        updatedAt: new Date(achievement.updatedAt).toISOString(),
      };
    });
  }

  async getApplicationFormPrefill(user: AuthUser, cycleId: string) {
    this.assertStudent(user);
    const cycle = await this.loadCycleForStudent(user, cycleId);
    const program = await this.programModel.findById(cycle.programId).lean().exec();
    if (!program) throw new NotFoundException('Không tìm thấy chương trình.');
    const [major, faculty, achievements, types] = await Promise.all([
      this.majorModel.findOne({ code: program.majorCode }).lean().exec(),
      this.facultyModel.findOne({ code: program.facultyCode }).lean().exec(),
      this.studentAchievementModel.find({ studentId: user.id }).sort({ issuedDate: -1 }).lean().exec(),
      this.achievementTypeModel.find().select({ _id: 1, code: 1 }).lean().exec(),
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

    return {
      academicAchievements: field(academicAchievements || null, 'ACHIEVEMENT'),
      academicResult: field(transcript?.attributes?.gradePointAverage?.toString() ?? null, 'ACHIEVEMENT'),
      className: field(null, null),
      cohortCode: field(program.entryCohortCode, 'PROGRAM'),
      conductResult: field(
        conduct
          ? [conduct.attributes?.conductScore, conduct.attributes?.conductClassification]
              .filter((value) => value !== null && value !== undefined && value !== '')
              .join(' - ')
          : null,
        'ACHIEVEMENT',
      ),
      dateOfBirth: field(null, null),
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
      majorName: field(major?.name ?? program.majorCode, 'PROGRAM'),
      phone: field(null, null),
      placeOfBirth: field(null, null),
      specialization: field(null, null),
      studentCode: field(user.institutionalCode, 'USER'),
    };
  }

  private assertCanUploadAttachment(user: AuthUser): void {
    if (
      !user.roleCodes.some((role) =>
        ['STUDENT', 'ACADEMIC_AFFAIRS_REPRESENTATIVE', 'FACULTY_ADMINISTRATOR', 'MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR'].includes(role),
      )
    ) {
      throw new ForbiddenException('Bạn không có quyền tải tệp đính kèm.');
    }
  }

  async loadCycleForStudent(
    user: AuthUser,
    cycleId: string,
  ): Promise<EvaluationCycleDocument> {
    const cycle = await this.evaluationCycleModel.findById(cycleId).exec();
    if (!cycle) {
      throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
    }
    this.assertCycleAcceptsApplications(cycle);
    const program = await this.programModel.findById(cycle.programId).lean().exec();
    if (!program || (!user.programIds.includes(cycle.programId) && !user.majorCodes.includes(program.majorCode))) {
      throw new ForbiddenException({
        code: 'CYCLE_NOT_ELIGIBLE',
        message: 'Bạn không thuộc ngành/chương trình của đợt xét tuyển này.',
      });
    }

    const hasMajorHead = await this.authUserModel.findOne({
      role: 'MAJOR_HEAD',
      majorCodes: ruleSet?.majorCode,
      status: 'ACTIVE',
    }).lean().exec();

    const hasCoordinator = await this.authUserModel.findOne({
      role: 'KSTN_PROGRAM_COORDINATOR',
      programIds: program._id.toString(),
      status: 'ACTIVE',
    }).lean().exec();

    if (!hasMajorHead || !hasCoordinator) {
      throw new BadRequestException(
        'Không thể mở đợt xét tuyển khi chương trình chưa được gán Chủ nhiệm ngành và Người phụ trách KSTN.'
      );
    }
    const ruleSetName = ruleSet?.name ?? 'KSTN';
    const currentYear = new Date().getFullYear();
    const cycleName = `Đợt xét tuyển ${ruleSetName} - Năm học ${currentYear}-${currentYear + 1}`;
    const now = new Date();
    return this.evaluationCycleModel
      .findOneAndUpdate(
        { scoringRuleSetVersionId: profile._id, status: 'OPEN' },
        {
          $setOnInsert: {
            _id: uuidv7(),
            name: cycleName,
            type: 'ADMISSION',
            scoringRuleSetVersionId: profile._id,
            programId: program._id.toString(),
            academicYear: `${currentYear}-${currentYear + 1}`,
            eligibleUniversityYear: 1,
            applicationStartAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
            applicationEndAt: new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000),
            reviewStartAt: new Date(now.getTime() + 91 * 24 * 60 * 60 * 1000),
            reviewEndAt: new Date(now.getTime() + 100 * 24 * 60 * 60 * 1000),
            status: 'OPEN',
          },
        },
        { returnDocument: 'after', upsert: true },
      )
    const existing = await this.applicationModel
      .findOne({
        evaluationCycleId: { $ne: cycleId },
        status: { $nin: ['CANCELLED', 'REJECTED'] },
        studentId: user.id,
      })
      .lean()
      .exec();
    if (existing) {
      const existingCycle = await this.evaluationCycleModel
        .findById(existing.evaluationCycleId)
        .lean()
        .exec();
      if (existingCycle?.programId === cycle.programId) {
        throw new ConflictException({ code: 'APPLICATION_ALREADY_EXISTS_IN_PROGRAM' });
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
    if (!criteria.length) {
      throw new ConflictException('Bộ tiêu chí của đợt xét tuyển không còn tồn tại.');
    }
    return criteria;
  }

  private assertCycleAcceptsApplications(cycle: EvaluationCycleDocument): void {
    const now = Date.now();
    if (
      cycle.status !== 'OPEN' ||
      now < cycle.applicationStartAt.getTime() ||
      now > cycle.applicationEndAt.getTime()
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
    if (!profile) throw new ConflictException('Bộ tiêu chí của đợt xét tuyển không còn tồn tại.');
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
      status: { $in: ['DRAFT', 'PENDING', 'APPROVED', 'NEEDS_SUPPLEMENT'] },
    });
    if (ownedCount !== achievementIds.length) {
      throw new NotFoundException('Không tìm thấy một hoặc nhiều thành tích khả dụng.');
    }
    return { profile, selections };
  }

  private async replaceApplicationSelections(
    applicationId: string,
    studentId: string,
    selections: Array<{ criterionCode: string; achievementIds: string[] }>,
    session: ClientSession,
  ): Promise<void> {
    await this.applicationAchievementModel.deleteMany({ applicationId }, { session });
    const rows: Array<Record<string, unknown>> = [];
    for (const selection of selections) {
      for (const achievementId of selection.achievementIds) {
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
        rows.push({
          _id: uuidv7(),
          applicationId,
          sourceAchievementId: achievementId,
          criterionCode: selection.criterionCode,
          achievementSnapshot: {
            title: achievement.title,
            issuer: achievement.issuer,
            issuedDate: achievement.issuedDate,
            numericValue: achievement.numericValue,
            textValue: achievement.textValue,
            level: achievement.level,
            attributes: achievement.attributes,
            attributesSchemaVersion: achievement.attributesSchemaVersion ?? 1,
            status: achievement.status,
            files: files.map((file) => ({
              fileId: file._id,
              originalName: file.originalName,
              url: `/api/achievements/files/${file._id}`,
              checksum: file.checksum,
            })),
          },
          reviewStatus: 'PENDING',
        });
      }
    }
    if (rows.length) {
      await this.applicationAchievementModel.insertMany(rows, { session });
    }
  }

  private async mapApplication(
    application: Record<string, any>,
  ): Promise<StudentApplicationResponse> {
    const links = await this.applicationAchievementModel
      .find({ applicationId: application._id })
      .sort({ criterionCode: 1, createdAt: 1 })
      .lean()
      .exec();
    const grouped = new Map<string, string[]>();
    for (const link of links) {
      const ids = grouped.get(link.criterionCode) ?? [];
      ids.push(link.sourceAchievementId);
      grouped.set(link.criterionCode, ids);
    }
    return {
      id: application._id,
      applicationForm: application.applicationForm ?? null,
      cycleId: application.evaluationCycleId,
      paperReceivedAt: application.paperReceivedAt
        ? new Date(application.paperReceivedAt).toISOString()
        : null,
      status: application.status,
      result: application.result ?? null,
      submittedAt: application.submittedAt ? new Date(application.submittedAt).toISOString() : null,
      submissionMethod: application.submissionMethod ?? 'ONLINE',
      updatedAt: application.updatedAt ? new Date(application.updatedAt).toISOString() : null,
      selections: [...grouped].map(([criterionCode, achievementIds]) => ({
        criterionCode,
        achievementIds,
      })),
    };
  }

  private mapActiveCycle(
    cycle: EvaluationCycleDocument,
    profile: Record<string, any>,
    ruleSet?: Record<string, any> | null,
    version?: Record<string, any> | null,
  ): ActiveCycleResponse {
    const ruleSetName = ruleSet?.name ?? cycle.name;
    const versionCode = version ? `Phiên bản ${version.versionNumber}` : 'Phiên bản 1';
    const programCode = ruleSet?.programId ?? 'KSTN';
    return {
      id: cycle._id,
      allowPaperSubmission: cycle.allowPaperSubmission,
      programId: cycle.programId,
      roundNumber: cycle.roundNumber,
      name: cycle.name && !cycle.name.includes('undefined') ? cycle.name : `Đợt xét tuyển ${ruleSetName}`,
      type: cycle.type,
      applicationStartAt: cycle.applicationStartAt.toISOString(),
      applicationEndAt: cycle.applicationEndAt.toISOString(),
      isExpired: Date.now() > cycle.applicationEndAt.getTime(),
      scoringRuleSet: {
        id: cycle.scoringRuleSetVersionId,
        code: programCode,
        versionCode: versionCode,
        title: ruleSetName,
      },
      criteria: profile.map((item: Record<string, any>) => ({
        code: item.code,
        name: item.name,
        condition: item.description,
        evidence: '',
        isMandatory: item.isMandatory,
        requiresStudentSelection: true,
        pointsDescription: String(item.maxScore),
      })),
    };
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

  private async detectMimeType(path: string): Promise<string> {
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
      throw new UnsupportedMediaTypeException('Chỉ chấp nhận tệp PDF, PNG hoặc JPEG hợp lệ.');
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

  private async removeUnreferencedFile(fileId: string): Promise<void> {
    if ((await this.achievementFileModel.countDocuments({ fileId, deletedAt: null })) > 0) {
      return;
    }
    const file = await this.fileModel.findById(fileId).select('+storageKey').exec();
    if (!file || file.deletedAt) {
      return;
    }
    file.deletedAt = new Date();
    await file.save();
    await this.safeUnlink(join(this.uploadDirectory, file.storageKey));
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

  async createType(user: AuthUser, dto: CreateAchievementTypeDto): Promise<AchievementTypeResponse> {
    this.assertAdminOrMajorHead(user);
    const existing = await this.achievementTypeModel.findOne({ code: dto.code.trim().toUpperCase() }).exec();
    if (existing) {
      throw new ConflictException('Mã loại thành tích đã tồn tại.');
    }
    const attributesSchema = dto.attributesSchema ?? [];
    const type = await this.achievementTypeModel.create({
      _id: uuidv7(),
      code: dto.code.trim().toUpperCase(),
      name: dto.name.trim(),
      description: dto.description?.trim() ?? '',
      classificationAliases: dto.classificationAliases ?? [],
      attributesSchema,
      schemas: [{ version: 1, fields: attributesSchema }],
      currentSchemaVersion: 1,
    });
    return this.mapType(type);
  }

  async updateType(user: AuthUser, id: string, dto: UpdateAchievementTypeDto): Promise<AchievementTypeResponse> {
    this.assertAdminOrMajorHead(user);
    const type = await this.achievementTypeModel.findById(id).exec();
    if (!type) {
      throw new NotFoundException('Không tìm thấy loại thành tích.');
    }

    if (dto.name !== undefined) type.name = dto.name.trim();
    if (dto.description !== undefined) type.description = dto.description.trim();
    if (dto.classificationAliases !== undefined) type.classificationAliases = dto.classificationAliases;
    if (dto.attributesSchema !== undefined) type.attributesSchema = dto.attributesSchema;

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

  async listApplicationsForReviewer(
    user: AuthUser,
    query: { cycleId?: string; status?: string },
  ): Promise<any[]> {
    const isSystemAdmin = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const isMajorHead = user.roleCodes.includes('MAJOR_HEAD');
    const isCoordinator = user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR');

    if (!isSystemAdmin && !isMajorHead && !isCoordinator) {
      throw new ForbiddenException('Bạn không có quyền xem danh sách hồ sơ.');
    }

    const filter: Record<string, any> = {};
    if (query.cycleId) {
      filter.evaluationCycleId = query.cycleId;
    }
    if (query.status) {
      filter.status = query.status;
    } else {
      filter.status = { $ne: 'DRAFT' };
    }

    if (!isSystemAdmin) {
      const allowedProgramIds = user.programIds || [];
      filter.evaluationCycleId = {
        $in: await this.evaluationCycleModel
          .find({ programId: { $in: allowedProgramIds } })
          .distinct('_id')
          .exec(),
      };
    }

    const applications = await this.applicationModel.find(filter).sort({ submittedAt: -1 }).exec();
    const resultList: any[] = [];
    for (const app of applications) {
      const student = await this.authUserModel.findById(app.studentId).exec();
      resultList.push({
        id: app._id,
        studentId: app.studentId,
        studentName: student?.name ?? 'Sinh viên',
        studentCode: student?.institutionalCode ?? 'N/A',
        status: app.status,
        totalScore: Number(app.totalScore.toString()),
        rank: app.rank,
        result: app.result,
        submittedAt: app.submittedAt?.toISOString() ?? null,
        updatedAt: app.updatedAt?.toISOString() ?? null,
      });
    }
    return resultList;
  }

  async getApplicationDetails(user: AuthUser, id: string): Promise<any> {
    const isSystemAdmin = user.roleCodes?.includes('SYSTEM_ADMINISTRATOR') ?? false;
    const isMajorHead = user.roleCodes?.includes('MAJOR_HEAD') ?? false;
    const isCoordinator = user.roleCodes?.includes('KSTN_PROGRAM_COORDINATOR') ?? false;

    if (!isSystemAdmin && !isMajorHead && !isCoordinator) {
      throw new ForbiddenException('Bạn không có quyền xem chi tiết hồ sơ.');
    }

    const app = await this.applicationModel.findById(id).exec();
    if (!app) {
      throw new NotFoundException('Không tìm thấy hồ sơ.');
    }

    if (!isSystemAdmin) {
      const cycle = await this.evaluationCycleModel.findById(app.evaluationCycleId).exec();
      if (!cycle || !user.programIds?.includes(cycle.programId)) {
        throw new ForbiddenException('Bạn không có quyền truy cập hồ sơ này.');
      }
    }

    const student = await this.authUserModel.findById(app.studentId).exec();
    const achievements = await this.applicationAchievementModel.find({ applicationId: id }).exec();
    const cycle = await this.evaluationCycleModel.findById(app.evaluationCycleId).exec();
    let criteria: any[] = [];
    if (cycle?.scoringRuleSetVersionId) {
      criteria = await this.criterionModel
        .find({ scoringRuleSetVersionId: cycle.scoringRuleSetVersionId })
        .sort({ code: 1 })
        .lean()
        .exec();
    }
    const allTypes = await this.achievementTypeModel.find().lean().exec();
    const typeMap = new Map(allTypes.map((t) => [t._id.toString(), t]));

    return {
      id: app._id,
      studentId: app.studentId,
      studentName: student?.name ?? 'Sinh viên',
      studentCode: student?.institutionalCode ?? 'N/A',
      evaluationCycleId: app.evaluationCycleId,
      cycleName: cycle?.name ?? 'Đợt xét tuyển KSTN',
      status: app.status,
      totalScore: Number(app.totalScore.toString()),
      scoreBreakdown: app.scoreBreakdown ?? [],
      rank: app.rank,
      result: app.result,
      submittedAt: app.submittedAt?.toISOString() ?? null,
      updatedAt: app.updatedAt?.toISOString() ?? null,
      criteria: criteria.map((c) => ({
        id: c._id,
        code: c.code,
        name: c.name,
        description: c.description,
        maxScore: Number(c.maxScore?.toString?.() ?? c.maxScore ?? 10),
        weight: Number(c.weight?.toString?.() ?? c.weight ?? 1),
        isMandatory: c.isMandatory ?? false,
        gpaConfig: c.gpaConfig,
        creditConfig: c.creditConfig,
        professionalTrainingConfig: c.professionalTrainingConfig,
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
          achievementTypeName: typeInfo?.name ?? snap.achievementTypeName ?? 'Thành tích',
          snapshot: {
            ...snap,
            achievementTypeName: typeInfo?.name ?? snap.achievementTypeName ?? 'Thành tích',
          },
        };
      }),
    };
  }

  async updateAchievementReviewStatus(
    user: AuthUser,
    id: string,
    achievementId: string,
    dto: { status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'NEEDS_SUPPLEMENT'; comment?: string },
  ): Promise<any> {
    const isSystemAdmin = user.roleCodes?.includes('SYSTEM_ADMINISTRATOR') ?? false;
    const isMajorHead = user.roleCodes?.includes('MAJOR_HEAD') ?? false;
    const isCoordinator = user.roleCodes?.includes('KSTN_PROGRAM_COORDINATOR') ?? false;

    if (!isSystemAdmin && !isMajorHead && !isCoordinator) {
      throw new ForbiddenException('Bạn không có quyền đánh giá thành tích.');
    }

    const app = await this.applicationModel.findById(id).exec();
    if (!app) {
      throw new NotFoundException('Không tìm thấy hồ sơ.');
    }

    if (!isSystemAdmin) {
      const cycle = await this.evaluationCycleModel.findById(app.evaluationCycleId).exec();
      if (!cycle || !user.programIds?.includes(cycle.programId)) {
        throw new ForbiddenException('Bạn không có quyền đánh giá hồ sơ này.');
      }
    }

    const ach = await this.applicationAchievementModel.findOne({
      applicationId: id,
      sourceAchievementId: achievementId,
    }).exec();
    if (!ach) {
      throw new NotFoundException('Không tìm thấy thành tích trong hồ sơ.');
    }

    ach.reviewStatus = dto.status;
    ach.reviewerComment = dto.comment || null;
    await ach.save();

    const studentAch = await this.studentAchievementModel.findById(achievementId).exec();
    if (studentAch) {
      studentAch.status = dto.status === 'NEEDS_SUPPLEMENT' ? 'NEEDS_SUPPLEMENT' : dto.status === 'APPROVED' ? 'APPROVED' : 'DRAFT';
      studentAch.reviewerComment = dto.comment || null;
      await studentAch.save();
    }

    return {
      achievementId,
      status: ach.reviewStatus,
      comment: ach.reviewerComment,
    };
  }

  async updateApplicationStatus(
    user: AuthUser,
    id: string,
    dto: { status: string; result?: string; score?: number; scoreBreakdown?: any[] },
  ): Promise<any> {
    const isSystemAdmin = user.roleCodes?.includes('SYSTEM_ADMINISTRATOR') ?? false;
    const isMajorHead = user.roleCodes?.includes('MAJOR_HEAD') ?? false;
    const isCoordinator = user.roleCodes?.includes('KSTN_PROGRAM_COORDINATOR') ?? false;

    if (!isSystemAdmin && !isMajorHead && !isCoordinator) {
      throw new ForbiddenException('Bạn không có quyền cập nhật trạng thái hồ sơ.');
    }

    const app = await this.applicationModel.findById(id).exec();
    if (!app) {
      throw new NotFoundException('Không tìm thấy hồ sơ.');
    }

    if (!isSystemAdmin) {
      const cycle = await this.evaluationCycleModel.findById(app.evaluationCycleId).exec();
      if (!cycle || !user.programIds?.includes(cycle.programId)) {
        throw new ForbiddenException('Bạn không có quyền cập nhật hồ sơ này.');
      }
    }

    app.status = dto.status as any;
    if (dto.result !== undefined) {
      app.result = dto.result;
    }
    if (dto.score !== undefined) {
      app.totalScore = Types.Decimal128.fromString(String(dto.score));
    }
    if (dto.scoreBreakdown !== undefined) {
      app.scoreBreakdown = dto.scoreBreakdown;
    }
    await app.save();

    return this.getApplicationDetails(user, id);
  }
}
