import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
  ServiceUnavailableException,
  UnsupportedMediaTypeException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import {
  copyFile,
  mkdir,
  open,
  rename,
  unlink,
} from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import type { ClientSession, Connection, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../auth/auth.types';
import {
  AuthUserEntity,
  type AuthUserDocument,
} from '../auth/schemas/auth-user.schema';
import {
  CriteriaProfileEntity,
  type CriteriaProfileDocument,
} from '../programs/schemas/criteria-profile.schema';
import type {
  ActiveCycleResponse,
  AchievementAttributeField,
  AchievementEvidenceResponse,
  AchievementTypeResponse,
  StudentAchievementResponse,
  StudentApplicationResponse,
} from './achievement.types';
import { SaveApplicationDraftDto } from './dto/save-application-draft.dto';
import { CreateAchievementDto } from './dto/create-achievement.dto';
import { UpdateAchievementDto } from './dto/update-achievement.dto';
import {
  type BatchReviewDto,
  type FinalizeReviewDto,
  type ReviewDecision,
} from './dto/review-achievement.dto';
import type { ReviewerApplicationsQueryDto } from './dto/reviewer-applications-query.dto';
import {
  AchievementFileEntity,
  type AchievementFileDocument,
} from './schemas/achievement-file.schema';
import {
  AchievementHistoryEntity,
  type AchievementHistoryDocument,
} from './schemas/achievement-history.schema';
import {
  AchievementTypeEntity,
  type AchievementTypeDocument,
} from './schemas/achievement-type.schema';
import { FileEntity, type FileDocument } from './schemas/file.schema';
import {
  StudentAchievementEntity,
  type StudentAchievementDocument,
} from './schemas/student-achievement.schema';
import {
  ApplicationAchievementEntity,
  type ApplicationAchievementDocument,
} from './schemas/application-achievement.schema';
import { ApplicationEntity, type ApplicationDocument } from './schemas/application.schema';
import {
  EvaluationCycleEntity,
  type EvaluationCycleDocument,
} from './schemas/evaluation-cycle.schema';
import {
  NotificationEntity,
  type NotificationDocument,
} from './schemas/notification.schema';

const DEFAULT_ACHIEVEMENT_TYPES: Array<{
  code: string;
  name: string;
  description: string;
  attributesSchema: AchievementAttributeField[];
}> = [
  {
    code: 'RESEARCH_PUBLICATION',
    name: 'Bài báo khoa học',
    description: 'Công bố khoa học trên tạp chí hoặc hội nghị.',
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
    attributesSchema: [
      { key: 'certificateCode', label: 'Mã chứng chỉ', type: 'text' },
      { key: 'expiryDate', label: 'Ngày hết hạn', type: 'date' },
    ],
  },
];

interface UploadedFile {
  path: string;
  originalname: string;
  size: number;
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
    @InjectModel(CriteriaProfileEntity.name)
    private readonly criteriaProfileModel: Model<CriteriaProfileDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    @InjectModel(NotificationEntity.name)
    private readonly notificationModel: Model<NotificationDocument>,
    configService: ConfigService,
  ) {
    this.uploadDirectory = configService.get<string>('ACHIEVEMENT_UPLOAD_DIR') ?? join(process.cwd(), 'uploads', 'achievements');
  }

  async onModuleInit(): Promise<void> {
    await mkdir(this.uploadDirectory, { recursive: true });
    await this.achievementTypeModel.bulkWrite(
      DEFAULT_ACHIEVEMENT_TYPES.map((type) => ({
        updateOne: {
          filter: { code: type.code },
          update: { $setOnInsert: { ...type, _id: uuidv7() } },
          upsert: true,
        },
      })),
    );
  }

  async listTypes(user: AuthUser): Promise<AchievementTypeResponse[]> {
    this.assertStudent(user);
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

  async getActiveCycle(user: AuthUser): Promise<ActiveCycleResponse> {
    this.assertStudent(user);
    const cycle = await this.ensureActiveCycle();
    const profile = await this.criteriaProfileModel.findById(cycle.criteriaProfileId).lean().exec();
    if (!profile) throw new ConflictException('Bộ tiêu chí của đợt xét tuyển không còn tồn tại.');
    return this.mapActiveCycle(cycle, profile);
  }

  async getActiveApplication(user: AuthUser): Promise<StudentApplicationResponse> {
    this.assertStudent(user);
    const cycle = await this.ensureActiveCycle();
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
      };
    }
    return this.mapApplication(application);
  }

  async saveApplicationDraft(
    user: AuthUser,
    dto: SaveApplicationDraftDto,
  ): Promise<StudentApplicationResponse> {
    this.assertStudent(user);
    const cycle = await this.ensureActiveCycle();
    this.assertCycleAcceptsApplications(cycle);
    const { profile, selections } = await this.validateSelections(user.id, cycle, dto);
    void profile;
    const existing = await this.applicationModel.findOne({
      evaluationCycleId: cycle._id,
      studentId: user.id,
    }).exec();
    if (existing && existing.status !== 'DRAFT') {
      throw new ConflictException('Hồ sơ đã nộp không thể chỉnh sửa.');
    }
    const applicationId = existing?._id ?? uuidv7();
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        if (!existing) {
          const majorCode = user.majorCodes[0];
          if (!majorCode) {
            throw new UnprocessableEntityException(
              'Tài khoản sinh viên chưa được gán ngành để tạo hồ sơ.',
            );
          }
          await this.applicationModel.create(
            [{
              _id: applicationId,
              studentId: user.id,
              evaluationCycleId: cycle._id,
              majorCode,
              programCode: user.programCodes[0] ?? null,
              status: 'DRAFT',
            }],
            { session },
          );
        }
        await this.replaceApplicationSelections(applicationId, selections, session);
        await this.applicationModel.updateOne(
          { _id: applicationId },
          { $set: { updatedAt: new Date() } },
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    const saved = await this.applicationModel.findById(applicationId).lean().exec();
    return this.mapApplication(saved!);
  }

  async submitApplication(user: AuthUser): Promise<StudentApplicationResponse> {
    this.assertStudent(user);
    const cycle = await this.ensureActiveCycle();
    this.assertCycleAcceptsApplications(cycle);
    const profile = await this.criteriaProfileModel.findById(cycle.criteriaProfileId).lean().exec();
    if (!profile) throw new ConflictException('Bộ tiêu chí của đợt xét tuyển không còn tồn tại.');
    const application = await this.applicationModel.findOne({
      evaluationCycleId: cycle._id,
      studentId: user.id,
      status: 'DRAFT',
    }).exec();
    if (!application) {
      throw new BadRequestException('Vui lòng lưu hồ sơ nháp trước khi nộp.');
    }
    const links = await this.applicationAchievementModel
      .find({ applicationId: application._id })
      .lean()
      .exec();
    const selectedCodes = new Set(links.map((link) => link.criterionCode));
    const missing = profile.items.filter(
      (item) =>
        item.group === 'MANDATORY' &&
        this.requiresStudentSelection(item.evidence) &&
        !selectedCodes.has(item.code),
    );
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
        const result = await this.applicationModel.updateOne(
          { _id: application._id, status: 'DRAFT' },
          { $set: { status: 'SUBMITTED', submittedAt: new Date() } },
          { session },
        );
        if (result.modifiedCount !== 1) {
          throw new ConflictException('Hồ sơ vừa được thay đổi. Vui lòng tải lại.');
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

  async listReviewerApplications(
    user: AuthUser,
    query: ReviewerApplicationsQueryDto,
  ) {
    this.assertReviewer(user);
    const scope = this.buildReviewerScope(user);
    const filter: Record<string, unknown> = {
      ...scope,
      status: query.status ?? {
        $in: ['SUBMITTED', 'UNDER_REVIEW', 'RESUBMITTED', 'NEEDS_SUPPLEMENT', 'SCORED'],
      },
    };
    if (query.cycleId) filter.evaluationCycleId = query.cycleId;
    if (query.reviewerId) {
      const reviewedApplicationIds = await this.applicationAchievementModel.distinct(
        'applicationId',
        { reviewHistory: { $elemMatch: { reviewerId: query.reviewerId } } },
      );
      filter._id = { $in: reviewedApplicationIds };
    }

    if (query.search) {
      const matchingStudents = await this.authUserModel
        .find({
          role: 'STUDENT',
          $or: [
            { name: { $regex: this.escapeRegex(query.search), $options: 'i' } },
            {
              institutionalCode: {
                $regex: this.escapeRegex(query.search),
                $options: 'i',
              },
            },
          ],
        })
        .select({ _id: 1 })
        .lean()
        .exec();
      filter.studentId = { $in: matchingStudents.map((student) => student._id.toString()) };
    }

    const skip = (query.page - 1) * query.limit;
    const [applications, total] = await Promise.all([
      this.applicationModel
        .find(filter)
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean()
        .exec(),
      this.applicationModel.countDocuments(filter),
    ]);
    const students = await this.authUserModel
      .find({ _id: { $in: applications.map((application) => application.studentId) } })
      .lean()
      .exec();
    const studentById = new Map(students.map((student) => [student._id.toString(), student]));

    return {
      items: applications.map((application) => {
        const student = studentById.get(application.studentId);
        return {
          id: application._id,
          student: {
            id: application.studentId,
            institutionalCode: student?.institutionalCode ?? application.studentId,
            name: student?.name ?? 'Sinh viên',
          },
          cycleId: application.evaluationCycleId,
          majorCode: application.majorCode,
          programCode: application.programCode,
          status: application.status,
          totalScore: application.totalScore?.toString() ?? '0',
          submittedAt: application.submittedAt?.toISOString() ?? null,
          updatedAt: application.updatedAt.toISOString(),
          version: application.__v ?? 0,
        };
      }),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async getReviewerApplication(user: AuthUser, applicationId: string) {
    const application = await this.requireScopedApplication(user, applicationId);
    const [student, achievements] = await Promise.all([
      this.authUserModel.findById(application.studentId).lean().exec(),
      this.applicationAchievementModel
        .find({ applicationId })
        .sort({ criterionCode: 1, createdAt: 1 })
        .lean()
        .exec(),
    ]);
    return {
      id: application._id,
      student: {
        id: application.studentId,
        institutionalCode: student?.institutionalCode ?? application.studentId,
        name: student?.name ?? 'Sinh viên',
      },
      cycleId: application.evaluationCycleId,
      majorCode: application.majorCode,
      programCode: application.programCode,
      status: application.status,
      totalScore: application.totalScore.toString(),
      submittedAt: application.submittedAt?.toISOString() ?? null,
      updatedAt: application.updatedAt.toISOString(),
      version: application.__v ?? 0,
      achievements: achievements.map((achievement) => ({
        id: achievement._id,
        sourceAchievementId: achievement.sourceAchievementId,
        criterionCode: achievement.criterionCode,
        snapshot: achievement.achievementSnapshot,
        reviewStatus: achievement.reviewStatus,
        reviewHistory: (achievement.reviewHistory ?? []).map((entry) => ({
          reviewerId: entry.reviewerId,
          reviewerRole: entry.reviewerRole,
          decision: entry.decision,
          comment: entry.comment,
          reviewedAt: new Date(entry.reviewedAt).toISOString(),
        })),
      })),
    };
  }

  async batchReview(user: AuthUser, applicationId: string, dto: BatchReviewDto) {
    const role = this.assertReviewer(user);
    const duplicateIds = dto.reviews
      .map((review) => review.achievementId)
      .filter((id, index, ids) => ids.indexOf(id) !== index);
    if (duplicateIds.length) {
      throw new BadRequestException('Không được gửi nhiều quyết định cho cùng một thành tích.');
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const application = await this.applicationModel
          .findById(applicationId)
          .session(session)
          .exec();
        if (!application) throw new NotFoundException('Không tìm thấy hồ sơ.');
        this.assertApplicationScope(user, application);
        this.assertReviewMutable(application.status);

        const touched = await this.applicationModel.updateOne(
          { _id: applicationId, __v: dto.version },
          { $inc: { __v: 1 }, $set: { status: 'UNDER_REVIEW', updatedAt: new Date() } },
          { session },
        );
        if (touched.modifiedCount !== 1) {
          throw new ConflictException(
            'Hồ sơ đã được cập nhật bởi người duyệt khác. Vui lòng tải lại dữ liệu.',
          );
        }

        const achievements = await this.applicationAchievementModel
          .find({ applicationId })
          .session(session)
          .exec();
        const byId = new Map(achievements.map((achievement) => [achievement._id, achievement]));
        for (const review of dto.reviews) {
          const achievement = byId.get(review.achievementId);
          if (!achievement) {
            throw new BadRequestException(
              `Thành tích ${review.achievementId} không thuộc hồ sơ này.`,
            );
          }
          this.applyReview(achievement, user.id, role, review.decision, review.comment);
        }
        if (dto.autoApproveRemaining) {
          for (const achievement of achievements) {
            if (
              achievement.reviewStatus === 'PENDING' &&
              !dto.reviews.some((review) => review.achievementId === achievement._id)
            ) {
              this.applyReview(achievement, user.id, role, 'APPROVED', '');
            }
          }
        }
        await Promise.all(achievements.map((achievement) => achievement.save({ session })));
      });
    } catch (error) {
      this.rethrowTransactionError(error);
    } finally {
      await session.endSession();
    }
    return this.getReviewerApplication(user, applicationId);
  }

  async finalizeReview(user: AuthUser, applicationId: string, dto: FinalizeReviewDto) {
    if (!user.roleCodes.includes('MAJOR_HEAD')) {
      throw new ForbiddenException('Chỉ Chủ nhiệm ngành được hoàn tất đánh giá.');
    }
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const application = await this.applicationModel
          .findById(applicationId)
          .session(session)
          .exec();
        if (!application) throw new NotFoundException('Không tìm thấy hồ sơ.');
        this.assertApplicationScope(user, application);
        this.assertReviewMutable(application.status);
        const achievements = await this.applicationAchievementModel
          .find({ applicationId })
          .session(session)
          .lean()
          .exec();
        if (!achievements.length || achievements.some((item) => item.reviewStatus === 'PENDING')) {
          throw new UnprocessableEntityException(
            'Cần đánh giá tất cả thành tích trước khi hoàn tất.',
          );
        }
        const hasSupplement = achievements.some(
          (item) => item.reviewStatus === 'NEEDS_SUPPLEMENT',
        );
        const nextStatus = hasSupplement ? 'NEEDS_SUPPLEMENT' : 'SCORED';
        const updated = await this.applicationModel.updateOne(
          { _id: applicationId, __v: dto.version },
          { $inc: { __v: 1 }, $set: { status: nextStatus, updatedAt: new Date() } },
          { session },
        );
        if (updated.modifiedCount !== 1) {
          throw new ConflictException(
            'Hồ sơ đã được cập nhật bởi người duyệt khác. Vui lòng tải lại dữ liệu.',
          );
        }
        const counts = achievements.reduce<Record<string, number>>((result, item) => {
          result[item.reviewStatus] = (result[item.reviewStatus] ?? 0) + 1;
          return result;
        }, {});
        await this.notificationModel.create(
          [{
            recipientUserId: application.studentId,
            applicationId,
            title: 'Kết quả đánh giá thành tích',
            message: hasSupplement
              ? `Hồ sơ cần bổ sung (${counts.NEEDS_SUPPLEMENT ?? 0} thành tích).`
              : `Đã duyệt hồ sơ: ${counts.APPROVED ?? 0} thành tích được chấp nhận, ${counts.REJECTED ?? 0} thành tích bị từ chối.`,
          }],
          { session },
        );
      });
    } catch (error) {
      this.rethrowTransactionError(error);
    } finally {
      await session.endSession();
    }
    return this.getReviewerApplication(user, applicationId);
  }

  async create(
    user: AuthUser,
    dto: CreateAchievementDto,
  ): Promise<StudentAchievementResponse> {
    this.assertStudent(user);
    const type = await this.requireType(dto.achievementTypeId);
    this.validateAttributes(type.attributesSchema, dto.attributes ?? {});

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

  async update(
    user: AuthUser,
    id: string,
    dto: UpdateAchievementDto,
  ): Promise<StudentAchievementResponse> {
    this.assertStudent(user);
    const current = await this.requireOwnedEditable(user.id, id);
    const type = await this.requireType(dto.achievementTypeId ?? current.achievementTypeId);
    const attributes = dto.attributes ?? current.attributes;
    this.validateAttributes(type.attributesSchema, attributes);

    const update: Record<string, unknown> = {
      achievementTypeId: type._id,
      attributes,
    };
    if (dto.title !== undefined) update.title = dto.title.trim();
    if (dto.issuer !== undefined) update.issuer = dto.issuer.trim();
    if (dto.issuedDate !== undefined) update.issuedDate = new Date(dto.issuedDate);
    if (dto.numericValue !== undefined) update.numericValue = dto.numericValue;
    if (dto.textValue !== undefined) update.textValue = dto.textValue.trim() || null;
    if (dto.level !== undefined) update.level = dto.level.trim() || null;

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
    const current = await this.requireOwnedEditable(user.id, id);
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
    const current = await this.requireOwnedEditable(user.id, id);
    const type = await this.requireType(current.achievementTypeId);
    this.validateAttributes(type.attributesSchema, current.attributes);
    const evidenceCount = await this.achievementFileModel.countDocuments({ achievementId: id });
    if (evidenceCount === 0) {
      throw new BadRequestException('Vui lòng tải lên ít nhất một tệp minh chứng trước khi nộp.');
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const result = await this.studentAchievementModel.updateOne(
          { _id: id, studentId: user.id, status: current.status },
          { $set: { status: 'PENDING', reviewerComment: null } },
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
      await this.requireOwnedEditable(user.id, achievementId);
      const mimeType = await this.detectMimeType(uploadedFile.path);
      const checksum = await this.calculateChecksum(uploadedFile.path);
      let file = await this.fileModel.findOne({ checksum, deletedAt: null }).lean().exec();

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
          if ((error as { code?: number }).code !== 11000) throw error;
          file = await this.fileModel.findOne({ checksum, deletedAt: null }).lean().exec();
          if (!file) throw error;
        }
      }

      const existingLink = await this.achievementFileModel
        .findOne({ achievementId, fileId: file._id })
        .lean()
        .exec();
      if (existingLink) {
        throw new ConflictException('Tệp minh chứng này đã được đính kèm vào thành tích.');
      }
      const link = await this.achievementFileModel.create({
        _id: uuidv7(),
        achievementId,
        fileId: file._id,
        documentType: documentType.trim(),
        verificationStatus: 'PENDING',
      });
      return this.mapEvidence(link.toObject(), file);
    } catch (error) {
      await this.safeUnlink(uploadedFile.path);
      throw error;
    }
  }

  private assertStudent(user: AuthUser): void {
    if (!user.roleCodes.includes('STUDENT')) {
      throw new ForbiddenException('Chức năng này chỉ dành cho sinh viên.');
    }
  }

  private assertReviewer(
    user: AuthUser,
  ): 'MAJOR_HEAD' | 'KSTN_PROGRAM_COORDINATOR' {
    if (user.roleCodes.includes('MAJOR_HEAD')) return 'MAJOR_HEAD';
    if (user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR')) {
      return 'KSTN_PROGRAM_COORDINATOR';
    }
    throw new ForbiddenException('Tài khoản không có quyền đánh giá hồ sơ.');
  }

  private buildReviewerScope(user: AuthUser): Record<string, unknown> {
    const role = this.assertReviewer(user);
    if (role === 'MAJOR_HEAD') {
      return {
        majorCode: { $in: user.majorCodes.length ? user.majorCodes : ['__NO_SCOPE__'] },
      };
    }
    return {
      programCode: {
        $in: user.programCodes.length ? user.programCodes : ['__NO_SCOPE__'],
      },
    };
  }

  private async requireScopedApplication(
    user: AuthUser,
    applicationId: string,
  ): Promise<ApplicationDocument> {
    this.assertReviewer(user);
    const application = await this.applicationModel.findById(applicationId).exec();
    if (!application) throw new NotFoundException('Không tìm thấy hồ sơ.');
    this.assertApplicationScope(user, application);
    return application;
  }

  private assertApplicationScope(user: AuthUser, application: ApplicationDocument): void {
    const role = this.assertReviewer(user);
    const isAllowed =
      role === 'MAJOR_HEAD'
        ? Boolean(application.majorCode && user.majorCodes.includes(application.majorCode))
        : Boolean(
            application.programCode &&
              user.programCodes.includes(application.programCode),
          );
    if (!isAllowed) {
      throw new ForbiddenException('Bạn không được truy cập hồ sơ ngoài phạm vi được phân công.');
    }
  }

  private assertReviewMutable(status: string): void {
    if (!['SUBMITTED', 'UNDER_REVIEW', 'RESUBMITTED'].includes(status)) {
      throw new UnprocessableEntityException(
        'Hồ sơ đã khóa hoặc không còn ở giai đoạn đánh giá.',
      );
    }
  }

  private applyReview(
    achievement: ApplicationAchievementDocument,
    reviewerId: string,
    reviewerRole: 'MAJOR_HEAD' | 'KSTN_PROGRAM_COORDINATOR',
    decision: ReviewDecision,
    comment = '',
  ): void {
    achievement.reviewStatus = decision;
    achievement.reviewHistory.push({
      reviewerId,
      reviewerRole,
      decision,
      comment: comment.trim(),
      reviewedAt: new Date(),
    });
  }

  private rethrowTransactionError(error: unknown): never {
    if (
      typeof error === 'object' &&
      error !== null &&
      (('code' in error && error.code === 112) ||
        ('errorLabels' in error &&
          Array.isArray(error.errorLabels) &&
          error.errorLabels.includes('TransientTransactionError')))
    ) {
      throw new ServiceUnavailableException(
        'Hệ thống đang xử lý một thay đổi đồng thời. Vui lòng thử lại.',
      );
    }
    throw error;
  }

  private escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  private async requireType(id: string): Promise<AchievementTypeDocument> {
    const type = await this.achievementTypeModel.findById(id).exec();
    if (!type) throw new BadRequestException('Loại thành tích không tồn tại.');
    return type;
  }

  private async requireOwnedEditable(
    studentId: string,
    id: string,
  ): Promise<StudentAchievementDocument> {
    const achievement = await this.studentAchievementModel.findOne({ _id: id, studentId }).exec();
    if (!achievement) throw new NotFoundException('Không tìm thấy thành tích.');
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
      if (value === undefined || value === null || value === '') continue;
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

  private async getOwnedResponse(studentId: string, id: string): Promise<StudentAchievementResponse> {
    const achievement = await this.studentAchievementModel.findOne({ _id: id, studentId }).lean().exec();
    if (!achievement) throw new NotFoundException('Không tìm thấy thành tích.');
    return (await this.hydrateAchievements([achievement]))[0];
  }

  private async hydrateAchievements(
    achievements: Array<Record<string, any>>,
  ): Promise<StudentAchievementResponse[]> {
    if (achievements.length === 0) return [];
    const typeIds = [...new Set(achievements.map((item) => item.achievementTypeId))];
    const achievementIds = achievements.map((item) => item._id);
    const [types, links, applicationLinks] = await Promise.all([
      this.achievementTypeModel.find({ _id: { $in: typeIds } }).lean().exec(),
      this.achievementFileModel.find({ achievementId: { $in: achievementIds } }).lean().exec(),
      this.applicationAchievementModel
        .find({ sourceAchievementId: { $in: achievementIds } })
        .select({ sourceAchievementId: 1 })
        .lean()
        .exec(),
    ]);
    const lockedIds = new Set(applicationLinks.map((link) => link.sourceAchievementId));
    const files = await this.fileModel
      .find({ _id: { $in: links.map((link) => link.fileId) }, deletedAt: null })
      .lean()
      .exec();
    const typeById = new Map(types.map((type) => [type._id, type]));
    const fileById = new Map(files.map((file) => [file._id, file]));
    const linksByAchievement = new Map<string, AchievementEvidenceResponse[]>();
    for (const link of links) {
      const file = fileById.get(link.fileId);
      if (!file) continue;
      const evidence = linksByAchievement.get(link.achievementId) ?? [];
      evidence.push(this.mapEvidence(link, file));
      linksByAchievement.set(link.achievementId, evidence);
    }

    return achievements.map((achievement) => {
      const type = typeById.get(achievement.achievementTypeId);
      if (!type) throw new ConflictException('Loại thành tích đã bị thiếu khỏi hệ thống.');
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
        status: achievement.status,
        reviewerComment: achievement.reviewerComment ?? null,
        evidence: linksByAchievement.get(achievement._id) ?? [],
        locked: lockedIds.has(achievement._id),
        createdAt: new Date(achievement.createdAt).toISOString(),
        updatedAt: new Date(achievement.updatedAt).toISOString(),
      };
    });
  }

  private async ensureActiveCycle(): Promise<EvaluationCycleDocument> {
    const existing = await this.evaluationCycleModel
      .findOne({ status: 'OPEN' })
      .sort({ applicationEndAt: 1 })
      .exec();
    if (existing) return existing;
    const profile = await this.criteriaProfileModel
      .findOne({ isActive: true, validationStatus: 'VALID' })
      .sort({ universityYear: 1, versionCode: -1 })
      .exec();
    if (!profile) {
      throw new NotFoundException('Hiện chưa có đợt xét tuyển đang mở.');
    }
    const now = new Date();
    return this.evaluationCycleModel.findOneAndUpdate(
      { name: `Đợt xét tuyển ${profile.code} ${profile.versionCode}` },
      {
        $setOnInsert: {
          _id: uuidv7(),
          type: 'ADMISSION',
          criteriaProfileId: profile._id,
          applicationStartAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
          applicationEndAt: new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000),
          status: 'OPEN',
        },
      },
      { new: true, upsert: true },
    ).exec();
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
    profile: CriteriaProfileDocument;
    selections: Array<{ criterionCode: string; achievementIds: string[] }>;
  }> {
    const profile = await this.criteriaProfileModel.findById(cycle.criteriaProfileId).exec();
    if (!profile) throw new ConflictException('Bộ tiêu chí của đợt xét tuyển không còn tồn tại.');
    const allowedCodes = new Set(profile.items.map((item) => item.code));
    const seenCodes = new Set<string>();
    const seenPairs = new Set<string>();
    const selections = dto.selections.map((selection) => ({
      criterionCode: selection.criterionCode.trim().toUpperCase(),
      achievementIds: [...new Set(selection.achievementIds)],
    }));
    for (const selection of selections) {
      if (!allowedCodes.has(selection.criterionCode)) {
        throw new BadRequestException(`Tiêu chí ${selection.criterionCode} không thuộc đợt xét tuyển.`);
      }
      if (seenCodes.has(selection.criterionCode)) {
        throw new BadRequestException(`Tiêu chí ${selection.criterionCode} bị khai báo lặp.`);
      }
      seenCodes.add(selection.criterionCode);
      for (const id of selection.achievementIds) {
        const pair = `${selection.criterionCode}:${id}`;
        if (seenPairs.has(pair)) throw new BadRequestException('Thành tích bị chọn trùng.');
        seenPairs.add(pair);
      }
    }
    const achievementIds = [...new Set(selections.flatMap((item) => item.achievementIds))];
    const ownedCount = await this.studentAchievementModel.countDocuments({
      _id: { $in: achievementIds },
      studentId,
      status: { $in: ['DRAFT', 'APPROVED', 'NEEDS_SUPPLEMENT'] },
    });
    if (ownedCount !== achievementIds.length) {
      throw new ForbiddenException('Có thành tích không thuộc sở hữu hoặc không còn khả dụng.');
    }
    return { profile, selections };
  }

  private async replaceApplicationSelections(
    applicationId: string,
    selections: Array<{ criterionCode: string; achievementIds: string[] }>,
    session: ClientSession,
  ): Promise<void> {
    await this.applicationAchievementModel.deleteMany({ applicationId }, { session });
    const rows: Array<Record<string, unknown>> = [];
    for (const selection of selections) {
      for (const achievementId of selection.achievementIds) {
        const achievement = await this.studentAchievementModel
          .findById(achievementId)
          .session(session)
          .lean()
          .exec();
        if (!achievement) throw new ConflictException('Thành tích vừa bị thay đổi.');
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
    if (rows.length) await this.applicationAchievementModel.insertMany(rows, { session });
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
      cycleId: application.evaluationCycleId,
      status: application.status,
      submittedAt: application.submittedAt
        ? new Date(application.submittedAt).toISOString()
        : null,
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
  ): ActiveCycleResponse {
    return {
      id: cycle._id,
      name: cycle.name,
      type: cycle.type,
      applicationStartAt: cycle.applicationStartAt.toISOString(),
      applicationEndAt: cycle.applicationEndAt.toISOString(),
      isExpired: Date.now() > cycle.applicationEndAt.getTime(),
      criteriaProfile: {
        id: String(profile._id),
        code: profile.code,
        versionCode: profile.versionCode,
        title: profile.title,
      },
      criteria: profile.items.map((item: Record<string, any>) => ({
        code: item.code,
        name: item.name,
        condition: item.condition,
        evidence: item.evidence,
        isMandatory: item.group === 'MANDATORY',
        requiresStudentSelection: this.requiresStudentSelection(item.evidence),
        pointsDescription: item.pointsDescription,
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
      if (header.subarray(0, 5).toString('ascii') === '%PDF-') return 'application/pdf';
      if (header.length >= 8 && header.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
      if (header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) return 'image/jpeg';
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
    if (mimeType === 'application/pdf') return '.pdf';
    if (mimeType === 'image/png') return '.png';
    return '.jpg';
  }

  private async moveFile(source: string, destination: string): Promise<void> {
    try {
      await rename(source, destination);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EXDEV') throw error;
      await copyFile(source, destination);
      await unlink(source);
    }
  }

  private async safeUnlink(path: string): Promise<void> {
    try {
      await unlink(path);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }

  private async removeUnreferencedFile(fileId: string): Promise<void> {
    if ((await this.achievementFileModel.countDocuments({ fileId })) > 0) return;
    const file = await this.fileModel.findById(fileId).select('+storageKey').exec();
    if (!file || file.deletedAt) return;
    file.deletedAt = new Date();
    await file.save();
    await this.safeUnlink(join(this.uploadDirectory, file.storageKey));
  }
}
